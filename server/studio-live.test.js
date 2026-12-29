import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';
import { joinLive, liveFullscreen } from '../public/studio-live.js';

function liveFixture(t) {
  const calls = [];
  const document = new EventTarget();
  const output = new EventTarget();
  const preview = new EventTarget();
  const sockets = [];
  class Socket extends EventTarget {
    static OPEN = 1;
    readyState = Socket.OPEN;
    constructor(url) { super(); sockets.push(this); this.url = url; }
    send(message) { calls.push(['message', JSON.parse(message).type]); }
    close() {}
    editorReady() {
      this.dispatchEvent(new MessageEvent('message', {
        data: JSON.stringify({ type: 2, payload: { conn_init_ack: { success: true } } }),
      }));
    }
  }
  const engine = new EventEmitter();
  engine.publisher = { url: 'artc://r5-rtcpub.example.test/private/path?auth_key=private-key' };
  for (const method of ['setChannelProfile', 'publishLocalAudioStream', 'publishLocalVideoStream',
    'setDefaultSubscribeAllRemoteAudioStreams', 'setLocalViewConfig', 'startPreview',
    'joinChannel', 'setRemoteViewConfig', 'stopPreview', 'leaveChannel', 'destroy']) {
    engine[method] = async (...args) => { calls.push([method, ...args]); };
  }
  t.mock.property(globalThis, 'WebSocket', Socket);
  Object.defineProperty(globalThis, 'document', { configurable: true, value: document });
  t.after(() => { delete globalThis.document; });
  let outcome;
  const live = joinLive({
    Engine: { getInstance: () => engine },
    session: { id: '123', secret: 'secret', renderUid: 'edited', rtc: { token: 'test-token', userId: 'camera' } },
    output, preview,
    onPicture: () => calls.push(['playing']),
    onPlaybackVerified: dimensions => calls.push(['playback verified', dimensions]),
    onEnd: report => { outcome = report; },
  });
  t.after(() => live.end('test'));
  return { live, socket: sockets[0], sockets, document, output, engine, calls, outcome: () => outcome };
}

test('starts the microphone-free publisher after Vidu is ready and the RTC room has joined', async t => {
  const { calls, engine, live, output, socket, outcome } = liveFixture(t);
  socket.dispatchEvent(new Event('open'));
  assert.deepEqual(calls, [['message', 1]]);
  socket.editorReady();
  socket.editorReady();
  await setImmediate();
  assert.ok(calls.some(([method, enabled]) => method === 'publishLocalAudioStream' && enabled === false));
  assert.deepEqual(calls.filter(([method]) => ['publishLocalVideoStream', 'joinChannel'].includes(method)), [
    ['publishLocalVideoStream', false], ['joinChannel', 'test-token', 'camera'], ['publishLocalVideoStream', true],
  ]);
  engine.emit('videoPublishStateChanged', 2, 3);
  engine.emit('videoSubscribeStateChanged', 'camera', 2, 3);
  engine.emit('videoSubscribeStateChanged', 'edited', 2, 3);
  assert.deepEqual(calls.filter(([method]) => method === 'setRemoteViewConfig'), [
    ['setRemoteViewConfig', output, 'edited', 1],
  ]);
  output.dispatchEvent(new Event('playing'));
  assert.ok(!calls.some(([name]) => name === 'playback verified'));
  Object.assign(output, { videoWidth: 1280, videoHeight: 720 });
  output.dispatchEvent(new Event('resize'));
  output.dispatchEvent(new Event('resize'));
  assert.deepEqual(calls.filter(([name]) => name === 'playback verified'), [
    ['playback verified', { width: 1280, height: 720 }],
  ]);
  live.end('user');
  assert.equal(outcome().played, true);
  assert.match(outcome().report, /camera published/);
});

test('an unopened control failure retries within the same session, up to three attempts', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { calls, sockets, outcome } = liveFixture(t);
  const disconnect = socket => socket.dispatchEvent(Object.assign(new Event('close'), { code: 1006 }));
  disconnect(sockets[0]);
  t.mock.timers.tick(750);
  disconnect(sockets[1]);
  t.mock.timers.tick(1500);
  assert.equal(sockets.length, 3);
  assert.equal(new Set(sockets.map(socket => new URL(socket.url).pathname)).size, 1);
  assert.equal(new Set(sockets.map(socket => new URL(socket.url).searchParams.get('conn_id'))).size, 3);
  disconnect(sockets[2]);
  t.mock.timers.tick(5000);
  assert.equal(sockets.length, 3);
  assert.equal(outcome().reason, 'disconnected');
  assert.ok(!calls.some(([name]) => name === 'joinChannel'));
});

test('fullscreen fallback expands the same playing stage and Escape restores it', t => {
  const document = new EventTarget();
  Object.defineProperty(globalThis, 'document', { configurable: true, value: document });
  t.after(() => { delete globalThis.document; });
  const classes = new Set();
  const stage = { classList: { add: value => classes.add(value), remove: value => classes.delete(value) } };
  const button = new EventTarget();
  const cleanup = liveFullscreen(stage, button);
  button.dispatchEvent(new Event('click'));
  assert.equal(classes.has('is-expanded'), true);
  assert.equal(button.textContent, 'Exit fullscreen');
  document.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Escape' }));
  assert.equal(classes.has('is-expanded'), false);
  assert.equal(button.textContent, 'Fullscreen');
  cleanup();
});

test('a failed run reports regional media origins without signed URLs or repeated blocks', async t => {
  const { calls, document, engine, live, socket, outcome } = liveFixture(t);
  socket.editorReady();
  await setImmediate();
  engine.emit('videoPublishStateChanged', 1, 2);
  for (const query of ['first-secret', 'second-secret']) {
    document.dispatchEvent(Object.assign(new Event('securitypolicyviolation'), {
      effectiveDirective: 'connect-src', disposition: 'enforce',
      blockedURI: 'https://r5-rtcpub.example.test/private/path?token=' + query,
    }));
  }
  live.end('failed');
  assert.equal(outcome().played, false);
  assert.match(outcome().report, /publishing to https:\/\/r5-rtcpub\.example\.test/);
  assert.equal((outcome().report.match(/blocked https:\/\/r5-rtcpub\.example\.test/g) ?? []).length, 1);
  assert.doesNotMatch(outcome().report, /private|secret|token/);
  assert.equal(calls.filter(([method, type]) => method === 'message' && type === 5).length, 1);
});
