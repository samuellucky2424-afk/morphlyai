import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';
import { joinLive } from '../public/studio-live.js';

function liveFixture(t) {
  const calls = [];
  const document = new EventTarget();
  const output = new EventTarget();
  const preview = new EventTarget();
  let socket;
  class Socket extends EventTarget {
    static OPEN = 1;
    readyState = Socket.OPEN;
    constructor() { super(); socket = this; }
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
    onEnd: report => { outcome = report; },
  });
  t.after(() => live.end('test'));
  return { live, socket, document, output, engine, calls, outcome: () => outcome };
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
  live.end('user');
  assert.equal(outcome().played, true);
  assert.match(outcome().report, /camera published/);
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
