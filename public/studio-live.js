// A live camera edit in the browser. The camera goes to Vidu over WebRTC (Alibaba Cloud's network),
// the edited picture comes back the same way, and a WebSocket carries changes to the edit.
// See https://platform.vidu.com/vidu-stream/doc/s3-editing/realtime/introduction
const camera = 1; // AliRtcVideoTrack: the camera, not a shared screen.
const publishing = 2;
const published = 3;
const subscribed = 3;
const startTimeout = 100_000;
const controlOrigin = 'wss://api.vidu.com';
const controlAttempts = 3;

// Alibaba's room service picks the ingest URL. Its path and query contain session credentials.
function rtcOrigin(value) {
  if (typeof value !== 'string') return '';
  try {
    const { protocol, hostname, port } = new URL(value);
    if (!['artc:', 'https:', 'wss:'].includes(protocol) || !/^[a-z0-9.-]{1,253}$/.test(hostname)) return '';
    return (protocol === 'artc:' ? 'https:' : protocol) + '//' + hostname + (port ? ':' + port : '');
  } catch {
    return '';
  }
}

// The stage and its controls stay together. A viewport-sized stage works in browsers without native fullscreen.
export function liveFullscreen(stage, button) {
  const listeners = new AbortController();
  const { signal } = listeners;
  let expanded = false;
  const active = () => document.fullscreenElement === stage || expanded;
  const sync = () => {
    button.textContent = active() ? 'Exit fullscreen' : 'Fullscreen';
  };
  button.addEventListener('click', async () => {
    if (document.fullscreenElement === stage) await document.exitFullscreen().catch(() => {});
    else if (expanded) collapse();
    else {
      if (document.fullscreenEnabled && stage.requestFullscreen) {
        try {
          await stage.requestFullscreen();
          if (signal.aborted && document.fullscreenElement === stage) await document.exitFullscreen();
          return;
        } catch { /* Use the in-page expansion when native fullscreen is denied. */ }
      }
      if (signal.aborted) return;
      expanded = true;
      stage.classList.add('is-expanded');
    }
    sync();
  }, { signal });
  document.addEventListener('fullscreenchange', sync, { signal });
  document.addEventListener('keydown', event => {
    if (expanded && event.key === 'Escape') collapse();
  }, { signal });

  function collapse() {
    expanded = false;
    stage.classList.remove('is-expanded');
    sync();
  }

  return () => {
    if (signal.aborted) return;
    listeners.abort();
    if (document.fullscreenElement === stage) void document.exitFullscreen().catch(() => {});
    collapse();
  };
}

// Ask for the camera and load the streaming library before any credits are held.
export async function prepareLive() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser can’t use the camera. Try Chrome, Edge or Safari.');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    stream.getTracks().forEach(track => track.stop());
  } catch (error) {
    throw new Error(error.name === 'NotAllowedError' ? 'Allow camera access in your browser, then try again.'
      : error.name === 'NotFoundError' ? 'No camera was found.' : 'The camera couldn’t start. Close other apps that use it and try again.');
  }
  const { default: Engine } = await import('./vendor-aliyun-rtc.js').catch(() => {
    throw new Error('The live editor couldn’t load. Check your connection and try again.');
  });
  if (!(await Engine.isSupported()).support) throw new Error('This browser doesn’t support live editing. Try Chrome, Edge or Safari.');
  Engine.setLogLevel?.(4);
  return Engine;
}

// Join a session. onPicture fires when the edited picture starts and onEnd once, with a reason.
// onEnd's report lists the steps the connection reached, to explain a session that never showed a picture.
// Returns { apply(edit), end(reason), recording } where recording resolves to a video Blob or null.
export function joinLive({ Engine, session, output, preview, onPicture, onPlaybackVerified, onEnd }) {
  const changes = new Map();
  const chunks = [];
  let sequence = 1, ready = false, ended = false, recorder = null, retry, playing = false;
  let attempts = 0, socket, connection, reconnect, cameraPublished = false, playbackReported = false;
  let saved;
  const began = Date.now(), steps = [], blockedOrigins = new Set();
  const step = name => { if (steps.length < 30) steps.push(Math.round((Date.now() - began) / 1000) + 's ' + name); };
  const errorCode = value => /^[\w.-]{1,64}$/.test(String(value ?? '')) ? String(value) : 'unknown';
  const blocked = event => {
    if (event.effectiveDirective !== 'connect-src' || event.disposition !== 'enforce') return;
    const origin = rtcOrigin(event.blockedURI);
    if (!origin || blockedOrigins.has(origin) || blockedOrigins.size >= 5) return;
    blockedOrigins.add(origin);
    step('blocked ' + origin);
  };
  const recording = new Promise(resolve => { saved = resolve; });
  const engine = Engine.getInstance();
  document.addEventListener('securitypolicyviolation', blocked);
  const starting = setTimeout(() => end('timeout'), startTimeout);
  const send = (type, payload) => {
    if (socket?.readyState !== WebSocket.OPEN) return 0;
    socket.send(JSON.stringify({ type, live_id: session.id, conn_id: connection, seq_id: sequence, payload }));
    return sequence++;
  };

  function connectControl() {
    if (ended) return;
    connection = crypto.randomUUID();
    attempts++;
    let opened = false;
    const url = controlOrigin + '/live/s_editing/realtime/' + encodeURIComponent(session.id) + '/stream?' +
      new URLSearchParams({ conn_id: connection, client_secret: session.secret });
    const current = socket = new WebSocket(url);
    current.addEventListener('open', () => {
      if (ended || current !== socket) return;
      opened = true;
      step('control open');
      send(1, { conn_init: { version: 1 } });
    });
    current.addEventListener('close', event => {
      if (ended || current !== socket) return;
      step('control closed ' + event.code);
      // A closed handshake never sent conn_init, so retry the same session without a new credit hold.
      if (!opened && event.code === 1006 && attempts < controlAttempts && !blockedOrigins.has(controlOrigin)) {
        reconnect = setTimeout(connectControl, attempts * 750);
      } else end('disconnected');
    });
    current.addEventListener('message', event => {
      if (!ended && current === socket) controlMessage(event);
    });
  }

  function controlMessage(event) {
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    const started = message.payload?.conn_init_ack;
    if (message.type === 2 && started) {
      step('editor ' + (started.success === true ? 'ready' : errorCode(started.error_code)));
      clearTimeout(retry);
      if (started.success === true) {
        if (ended || ready) return;
        ready = true;
        join().catch(error => { step('stopped ' + errorCode(error?.code ?? error?.name)); end('failed'); });
      }
      // The editor takes a moment to be ready.
      else if (started.error_code === 'NOT_READY') retry = setTimeout(() => send(1, { conn_init: { version: 1 } }), 2500);
      else end('failed');
    } else if (message.type === 104 && message.payload?.msg?.source === 'editing') {
      changes.get(Number(message.seq_id))?.(message.payload.msg.success === true);
      changes.delete(Number(message.seq_id));
    } else if (message.type === 6) {
      step('hung up ' + errorCode(message.payload?.hangup?.hangup_reason));
      end(message.payload?.hangup?.hangup_reason === 'audit_violation' ? 'audit' : 'closed');
    }
  }

  engine.on('connectionStatusChange', (status, reason) => step('room ' + status + ' ' + reason));
  engine.on('videoPublishStateChanged', (before, now) => {
    if (ended) return;
    if (now === publishing) {
      // Read only the origin of the signed media URL from the pinned AliRTC SDK.
      const origin = rtcOrigin(engine.publisher?.url);
      step(origin ? 'publishing to ' + origin : 'publishing camera');
    } else if (now === published) {
      cameraPublished = true;
      step('camera published');
      verifyPlayback();
    } else step('camera state ' + errorCode(now));
  });
  engine.on('localDeviceException', (device, code) => step('camera problem ' + errorCode(code)));
  engine.on('occurError', code => step('room problem ' + errorCode(code)));
  engine.on('videoSubscribeStateChanged', (user, before, now) => {
    if (user === session.renderUid) step('receiving ' + now);
    // Everything in the room is visible here, including this camera. Show only the edited picture.
    if (!ended && user === session.renderUid && now === subscribed) {
      Promise.resolve(engine.setRemoteViewConfig(output, user, camera)).catch(() => {
        step('could not attach edited video'); end('failed');
      });
    }
  });
  engine.on('bye', code => { step('room ended ' + code); end('closed'); });
  output.addEventListener('playing', () => {
    if (playing || ended) return;
    playing = true;
    document.removeEventListener('securitypolicyviolation', blocked);
    clearTimeout(starting);
    record();
    onPicture();
    verifyPlayback();
  });
  output.addEventListener('resize', verifyPlayback);
  connectControl();

  function verifyPlayback() {
    const { videoWidth, videoHeight } = output;
    if (ended || playbackReported || !playing || !cameraPublished || !videoWidth || !videoHeight) return;
    playbackReported = true;
    step('edited video playing');
    onPlaybackVerified?.({ width: videoWidth, height: videoHeight });
  }

  async function join() {
    engine.setChannelProfile('communication');
    // Vidu edits only the picture, so the microphone stays off.
    await engine.publishLocalAudioStream(false);
    await engine.publishLocalVideoStream(false);
    engine.setDefaultSubscribeAllRemoteAudioStreams(false);
    await engine.setLocalViewConfig(preview, camera);
    await engine.startPreview();
    step('camera on');
    if (ended) return;
    await engine.joinChannel(session.rtc.token, session.rtc.userId);
    step('joined');
    if (!ended) await engine.publishLocalVideoStream(true);
  }

  function record() {
    const stream = output.srcObject;
    if (!stream || !window.MediaRecorder) return;
    const type = ['video/mp4', 'video/webm'].find(value => MediaRecorder.isTypeSupported(value));
    try {
      recorder = new MediaRecorder(stream, { ...(type && { mimeType: type }), videoBitsPerSecond: 3_000_000 });
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.start(1000);
    } catch { recorder = null; }
  }

  function finishRecording() {
    const done = () => saved(chunks.length ? new Blob(chunks, { type: chunks[0].type || 'video/webm' }) : null);
    if (!recorder || recorder.state === 'inactive') return done();
    recorder.onstop = done;
    recorder.stop();
  }

  // Replace the whole edit. Resolves to whether it took effect, or null if Vidu didn't say.
  function apply({ prompt, images }) {
    const number = ready && !ended ? send(19, { editing: { prompt, images, enhance: true } }) : 0;
    if (!number) return Promise.resolve(false);
    return new Promise(resolve => {
      changes.set(number, resolve);
      setTimeout(() => { if (changes.delete(number)) resolve(null); }, 30_000);
    });
  }

  function end(reason) {
    if (ended) return;
    ended = true;
    clearTimeout(starting);
    clearTimeout(retry);
    clearTimeout(reconnect);
    document.removeEventListener('securitypolicyviolation', blocked);
    const told = send(5, { hangup: { hangup_reason: 'user_hangup' } }) > 0;
    changes.forEach(resolve => resolve(false));
    finishRecording();
    recording.then(async () => {
      socket?.close();
      await engine.stopPreview().catch(() => {});
      await engine.leaveChannel().catch(() => {});
      await engine.destroy();
    });
    step('ended ' + reason);
    onEnd({ reason, told, played: playing, report: steps.join('; ') });
  }

  return { apply, end, recording };
}
