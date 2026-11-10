import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('SAF1: re-importing the landmark worker entry preserves its initialized handler', async () => {
  // Safari 27 evaluates the entry again when a rewritten landmark dependency
  // imports it. Exercise separate module scopes in the same worker global.
  const source = fs.readFileSync(new URL('../js/lm/idle_build.js', import.meta.url), 'utf8')
    .replace(/^export /gm, '')
    .replaceAll('import.meta.url', JSON.stringify('http://localhost/js/lm/idle_build.js'));
  const context = vm.createContext({
    URL, setTimeout,
    WorkerGlobalScope: class { static [Symbol.hasInstance]() { return true; } },
  });
  const evaluate = () => vm.runInContext('(async () => {\n' + source + '\n})()', context, { timeout: 1000 });
  await evaluate();
  assert.equal(context.__LM_WORKER, true);
  assert.equal(typeof context.onmessage, 'function');
  const handler = context.onmessage, document = context.document;
  await evaluate();
  assert.equal(context.onmessage, handler, 'self-import must not replace the handler with an uninitialized closure');
  assert.equal(context.document, document, 'self-import must not recreate worker state');
});

let serial = 0;
async function classify({renderer, ua = 'Desktop', touch = 0, search = '', graphics = null, cores = 8, memory = 8}) {
  const store = new Map(graphics ? [['hp3d.graphics.v1', JSON.stringify(graphics)]] : []);
  globalThis.window = globalThis;
  globalThis.location = {hostname: 'localhost', search};
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {
    userAgent: ua, maxTouchPoints: touch, hardwareConcurrency: cores, deviceMemory: memory,
  }});
  globalThis.localStorage = {getItem: key => store.get(key) ?? null};
  const gl = {
    RENDERER: 1,
    getExtension: name => name === 'WEBGL_debug_renderer_info' ? {UNMASKED_RENDERER_WEBGL: 1}
      : name === 'WEBGL_lose_context' ? {loseContext() {}} : null,
    getParameter: () => renderer,
  };
  globalThis.document = {createElement: () => ({getContext: () => gl})};
  const device = await import('../js/device.js?saf1=' + serial++);
  return {tier: device.TIER, lite: device.LITE};
}

const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/27.2 Safari/605.1.15';
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1';

test('SAF1: Apple desktop renderer classification is independent of touch and browser UA', async () => {
  for (const renderer of [
    'Apple M1', 'Apple M2 Pro', 'Apple M4 Max', 'Apple M5 Ultra', 'Apple GPU',
    'ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)',
  ]) {
    for (const [ua, touch] of [[mac, 0], ['Desktop with a touch display', 10]]) {
      assert.deepEqual(await classify({renderer, ua, touch, cores: 4, memory: 4}), {tier: 3, lite: false}, renderer);
    }
  }
});

test('SAF1: phone safety defaults and explicit quality choices retain priority', async () => {
  for (const options of [
    {renderer: 'Apple GPU', ua: iphone, touch: 5},
    {renderer: 'Apple M5', ua: iphone, touch: 5},
    {renderer: 'Apple GPU', ua: mac, touch: 5}, // iPad desktop mode
    {renderer: 'Adreno (TM) 750', ua: 'Android', touch: 5},
    {renderer: 'Mali-G715 Immortalis', ua: 'Android', touch: 5},
  ]) assert.deepEqual(await classify(options), {tier: 1, lite: true});
  for (const [options, tier] of [
    [{renderer: 'SwiftShader'}, 0],
    [{renderer: 'Intel(R) UHD Graphics 770'}, 2],
    [{renderer: 'Apple GPU', search: '?quality=lite'}, 1],
    [{renderer: 'Apple M5 Ultra', graphics: {quality: 'medium'}}, 2],
    [{renderer: 'Apple GPU', ua: iphone, touch: 5, search: '?quality=full'}, 3],
  ]) assert.equal((await classify(options)).tier, tier);
});
