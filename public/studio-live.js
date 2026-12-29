// A live camera edit in the browser. The camera goes to Vidu over WebRTC (Alibaba Cloud's network),
// the edited picture comes back the same way, and a WebSocket carries changes to the edit.
// See https://platform.vidu.com/vidu-stream/doc/s3-editing/realtime/introduction
const camera = 1; // AliRtcVideoTrack: the camera, not a shared screen.
const subscribed = 3;
const startTimeout = 100_000;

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
export function joinLive({ Engine, session, output, preview, onPicture, onEnd }) {
  const engine = Engine.getInstance();
  const connection = crypto.randomUUID();
  const changes = new Map();
  const chunks = [];
  let sequence = 1, ready = false, ended = false, recorder = null, retry, playing = false;
  let saved;
  const began = Date.now(), steps = [];
  const step = name => { if (steps.length < 30) steps.push(Math.round((Date.now() - began) / 1000) + 's ' + name); };
  const problem = error => [error?.code, error?.message || error?.reason || error?.name].filter(Boolean).join(' ') || 'unknown';
  const recording = new Promise(resolve => { saved = resolve; });
  const starting = setTimeout(() => end('timeout'), startTimeout);

  const url = 'wss://api.vidu.com/live/s_editing/realtime/' + encodeURIComponent(session.id) + '/stream?' +
    new URLSearchParams({ conn_id: connection, client_secret: session.secret });
  const socket = new WebSocket(url);
  const send = (type, payload) => {
    if (socket.readyState !== WebSocket.OPEN) return 0;
    socket.send(JSON.stringify({ type, live_id: session.id, conn_id: connection, seq_id: sequence, payload }));
    return sequence++;
  };
  socket.addEventListener('open', () => { step('control open'); send(1, { conn_init: { version: 1 } }); });
  socket.addEventListener('close', event => { step('control closed ' + event.code); end('disconnected'); });
  socket.addEventListener('message', event => {
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    const started = message.payload?.conn_init_ack;
    if (message.type === 2 && started) {
      step('editor ' + (started.success === true ? 'ready' : started.error_code));
      if (started.success === true) ready = true;
      // The editor takes a moment to be ready.
      else if (started.error_code === 'NOT_READY') retry = setTimeout(() => send(1, { conn_init: { version: 1 } }), 2500);
      else end('failed');
    } else if (message.type === 104 && message.payload?.msg?.source === 'editing') {
      changes.get(Number(message.seq_id))?.(message.payload.msg.success === true);
      changes.delete(Number(message.seq_id));
    } else if (message.type === 6) {
      step('hung up ' + message.payload?.hangup?.hangup_reason);
      end(message.payload?.hangup?.hangup_reason === 'audit_violation' ? 'audit' : 'closed');
    }
  });

  engine.on('connectionStatusChange', (status, reason) => step('room ' + status + ' ' + reason));
  engine.on('videoPublishStateChanged', (before, now) => step('sending ' + now));
  engine.on('localDeviceException', (device, code, message) => step('camera problem ' + code + ' ' + message));
  engine.on('occurError', (code, message) => step('room problem ' + code + ' ' + message));
  engine.on('videoSubscribeStateChanged', (user, before, now) => {
    if (user === session.renderUid) step('receiving ' + now);
    // Everything in the room is visible here, including this camera. Show only the edited picture.
    if (user === session.renderUid && now === subscribed) engine.setRemoteViewConfig(output, user, camera);
  });
  engine.on('bye', code => { step('room ended ' + code); end('closed'); });
  output.addEventListener('playing', () => {
    if (playing || ended) return;
    playing = true;
    clearTimeout(starting);
    record();
    onPicture();
  });

  join().catch(error => { step('stopped: ' + problem(error)); end('failed'); });
  async function join() {
    engine.setChannelProfile('communication');
    // Vidu edits only the picture, so the microphone stays off.
    await engine.publishLocalAudioStream(false);
    engine.setDefaultSubscribeAllRemoteAudioStreams(false);
    await engine.setLocalViewConfig(preview, camera);
    await engine.startPreview();
    step('camera on');
    if (ended) return;
    await engine.joinChannel(session.rtc.token, session.rtc.userId);
    step('joined');
    if (!ended) await engine.publishLocalVideoStream(true);
    step('camera shared');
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
    const told = send(5, { hangup: { hangup_reason: 'user_hangup' } }) > 0;
    changes.forEach(resolve => resolve(false));
    finishRecording();
    recording.then(async () => {
      socket.close();
      await engine.stopPreview().catch(() => {});
      await engine.leaveChannel().catch(() => {});
      await engine.destroy();
    });
    step('ended ' + reason);
    onEnd({ reason, told, played: playing, report: steps.join('; ') });
  }

  return { apply, end, recording };
}
