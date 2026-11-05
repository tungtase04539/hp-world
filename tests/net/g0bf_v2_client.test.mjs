import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDocument,makeStorage} from './dom_stub.mjs';
import {t,tf,onLangChange} from '../../js/i18n.js';
import {ACTION,ACTION_RESULT,EVENT,CAPS,WEATHER,CLOSE} from '../../js/shared/protocol.js';
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
async function waitFor(fn){for(let i=0;i<2000;i++){if(fn())return true;await tick();}return false;}
let workers = [];
globalThis.Worker = class {
  constructor() { this.onmessage = null; this.onerror = null; this.sent = []; workers.push(this); }
  postMessage(m) { this.sent.push(m); }
  terminate() { }
};
globalThis.document = makeDocument();
globalThis.window = { addEventListener() { }, removeEventListener() { }, innerWidth: 1280, innerHeight: 720 };
globalThis.location = { search: '', hostname: 'localhost', href: 'http://test.local/', hash: '', reload() { } };

const { createNet } = await import('../../js/net/net.js');

const ORIGIN = 'http://test.local';
const STORE = 'hp3d.mp.v1';
const account = () => ({ id: 'acc-1', kind: 'guest', nickname: 'be', discriminator: '0001', displayName: 'Bé Na', ageBand: '18+' });
const respond = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, headers: { get: () => null } });

function setupNet(v2, hash = '') {
  globalThis.document = makeDocument();
  globalThis.localStorage = makeStorage(new Map());
  globalThis.localStorage.setItem(STORE, JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account: account() } }));
  globalThis.location = { search: '', hostname: 'localhost', href: 'http://test.local/', hash, reload() { } };
  workers = [];
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const path = String(url).replace(ORIGIN, '');
    const body = init && init.body ? JSON.parse(init.body) : null;
    calls.push({ path, body });
    if (path === '/v1/auth/refresh') return respond(200, { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account: account() });
    if (path === '/v1/join') return respond(200, { ticket: 'tk-1', serverTime: Date.now(), spawnHint: { id: 'meet' } });
    return respond(404, { error: 'not_found' });
  };
  const ui = { banners: [], toasts: [], banner(msg, ms) { this.banners.push({ msg, ms }); }, toast(msg, ms) { this.toasts.push({ msg, ms }); }, registerModal() { }, isAnyModalOpen() { return false; } };
  const net = createNet({
    cfg: { label: 'test.local', http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', untrusted: false },
    ui, tier: 0, i18n: { t, tf, onLangChange },
    input: { input: { isTouch: false, run: false, forward: 0, right: 0 }, releaseKeys() { }, onChatKey() { } },
    audioGesture() { }, v2, quest3:true,
  });
  return { net, ui, calls };
}
function clickStart(doc) {
  const title = doc.getElementById('titleScreen');
  const btn = doc.getElementById('startBtn');
  const ev = { target: btn, currentTarget: btn, stopPropagation() { }, preventDefault() { } };
  for (const fn of title._listeners.get('click') || []) fn(ev);
}
const feed = (msg) => workers[workers.length - 1].onmessage({ data: msg });
// Chờ join xong + worker đã gửi 'connect' (WELCOME chỉ tới SAU đó ở đời thật; feed sớm sẽ đua với doJoin).
async function waitConnect() {
  assert.ok(await waitFor(() => workers.length > 0 && workers[workers.length - 1].sent.some((m) => m.t === 'connect')), 'worker phải gửi connect');
}
// Đóng mọi net của bài test: hết hạn WELCOME 15 s tự hẹn lại mãi → tiến trình test không thoát nếu không đóng.
function closeNets() {
  for (const w of workers) {
    try { w.onmessage({ data: { t: 'status', s: 'closed', code: CLOSE.KICKED } }); } catch (e) { }
    try { w.terminate(); } catch (e) { }
  }
}
const lastAction = (type) => {
  const w = workers[workers.length - 1];
  for (let i = w.sent.length - 1; i >= 0; i--) { const m = w.sent[i]; if (m.t === 'action' && (type === undefined || m.type === type)) return m; }
  return null;
};
const welcome = (resumed) => ({
  t: 'welcome', netId: 7, serverTime: Date.now(), dayEpoch: 0, dayLength: 1440,
  weather: { kind: WEATHER.RAIN }, spawn: { x: 0, z: 0, yaw: 0 }, resumed: !!resumed,
});


for(const enabled of [false,true])test(`G0b client CAPS and v2 push enabled=${enabled}`,async()=>{
 const {net}=setupNet(enabled),seen=[];
 try {
  net.social.on('v2push',event=>seen.push(event));
  clickStart(document);await waitConnect();net.onStart();feed(welcome(false));
  const caps=lastAction(ACTION.CAPS),legacy=CAPS.SOCIAL1|CAPS.SNAP2|CAPS.CHANNELS|CAPS.RIDE|CAPS.QUEST3;
  assert.equal(caps.arg,legacy|(enabled?32:0));
  feed({t:'event',type:EVENT.ACTION_RESULT,args:[caps.reqId,ACTION_RESULT.OK]});
  feed({t:'event',type:66,args:[2147483647,1]});
  assert.deepEqual(seen,enabled?[{type:66,args:[2147483647,1]}]:[]);
  feed(welcome(true));assert.equal(lastAction(ACTION.CAPS).arg,legacy|(enabled?32:0));
 } finally {closeNets();}
});
