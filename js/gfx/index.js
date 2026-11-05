/** Render-core entry. Importing this module does not mutate renderer or browser state. */
import { parseGfx2, parseGfxQA } from './flags.js';
import { qaAllowed } from '../qagate.js';
import { budgetFor } from './budget.js';
import { pickProfile, profileConfig, safeStorage } from './profile.js';
import { readBenchCache, writeBenchCache, runMicrobench } from './microbench.js';
import { createGovernor, readDemotion, saveDemotion } from './governor.js';
import { createDynres } from './dynres.js';
import { createRTPool } from './rtpool.js';
import { createFinalPass2 } from './finalpass.js';
import { createLutDriver } from './lut.js';
import { LUT_DATA } from './lut_data.js';
import { registerWarm, warmAll, createWarmupDiagnostics } from './warmup.js';
const noop = () => {};
const unchanged = value => value;
function inactive(flags) {
  return { core: false, grade: false, flags, profile: null, rendererOpts: unchanged,
    canvasPixelRatio: unchanged, sceneOpts: unchanged, createFinalPass: unchanged,
    frameCap: unchanged, install: noop, resize: noop, frameBegin: noop, frameEnd: noop, look: noop, warm: noop };
}
export function frameCap(graphics = {}, { isMobile = false, profile } = {}) {
  if (graphics.battery || graphics.fps === '30') return 30;
  const id = typeof profile === 'string' ? profile : profile?.id;
  if (graphics.fps === '120' && !isMobile && (id === 'T3' || id === 'T2')) return 120;
  return 60;
}
export function initGfx2({ params = new URLSearchParams(), device = {}, graphics = {}, bootLite = false } = {}) {
  const flags = parseGfx2(params);
  if (!flags.on) return inactive(flags);
  const qa = qaAllowed(), overrides = parseGfxQA(params, { qa }), storage = safeStorage();
  const recovered = typeof bootLite === 'function' ? !!bootLite() : !!bootLite;
  const screen = `${globalThis.screen?.width || 0}x${globalThis.screen?.height || 0}@${globalThis.devicePixelRatio || 1}`;
  const gpu = device.GPU_NAME || '', cachedBench = readBenchCache(storage, { gpu, screen }), demotion = readDemotion(storage, gpu);
  const choice = { tier: device.TIER, isMobile: device.IS_MOBILE, isIOS: device.IS_IOS, software: device.SOFTWARE_GL,
    quality: params.get('quality') === 'full' ? 'high' : params.get('quality') === 'lite' ? 'low' : graphics.quality,
    qaProfile: overrides.profile, bootLite: recovered, cached: { ...cachedBench, ...demotion } };
  const profile = pickProfile(choice);
  let config = profileConfig(profile.id), cap = frameCap(graphics, { isMobile: device.IS_MOBILE, profile });
  const fixed = globalThis.navigator?.webdriver === true || params.get('aq') === '0' || overrides.dynres === 'off';
  const controller = createDynres({ range: config.dynresRange || [1, 1], fixed, pinned: typeof overrides.dynres === 'number' ? overrides.dynres : null });
  const pool = createRTPool({ maxRenderMP: config.maxRenderMP }); pool.setScale(controller.scale);
  const governor = createGovernor(), grade = flags.has('grade');
  const lut = createLutDriver({ data: LUT_DATA, taps: grade && overrides.lut !== 'identity' ? config.lutTaps : 1, identity: !grade || overrides.lut === 'identity' });
  let context = null, finalPass = null, frameAt = 0, frameTs = null, lastTs = null, sampledAt = -Infinity, gpuMs = null, lastHours = null;
  let bench = cachedBench ? { cached: true, score: cachedBench.score } : null, warmed = false;
  const now = () => performance.now();
  const dpr = () => Math.min(globalThis.devicePixelRatio || 1, config.dprCap);
  const describe = () => ({ profile: profile.id, source: profile.source, aa: finalPass?.aa || config.aa, msaaSamples: config.msaaSamples,
    lutTaps: finalPass?.lutTaps ?? lut.taps, sharpen: finalPass?.strength || 0,
    internalW: pool.internalW, internalH: pool.internalH, outputW: pool.outputW, outputH: pool.outputH, scale: controller.scale, frameCap: cap });
  function applyScale() {
    pool.setScale(controller.scale);
    finalPass?.setSharpen(config.sharpen && controller.scale < .9 ? .2 : 0);
  }
  const dynres = {
    get scale() { return controller.scale; }, get floor() { return controller.floor; }, get range() { return controller.range; },
    get pinned() { return controller.pinned; }, get cpuBound() { return controller.cpuBound; }, get overBudget() { return controller.overBudget; },
    history: n => controller.history(n), pin(value) { if (!qaAllowed()) return controller.scale; controller.pin(value); applyScale(); return controller.scale; },
  };
  function resize(ctx = context) {
    if (!ctx) return;
    context = { ...context, ...ctx };
    const { renderer, composer, bloomPass = context.hp?.bloomPass } = context;
    const w = globalThis.innerWidth, h = globalThis.innerHeight, pr = dpr();
    if (renderer.getPixelRatio() !== pr) renderer.setPixelRatio(pr);
    if (composer._pixelRatio !== pr) composer.setPixelRatio(pr);
    composer.setSize(w, h);
    pool.resize(Math.floor(w * pr), Math.floor(h * pr), config.maxRenderMP);
    if (bloomPass && device.TIER < 3) bloomPass.setSize(Math.round(w * pr / 2), Math.round(h * pr / 2));
    applyScale();
  }
  function setProfile(next) {
    Object.keys(profile).forEach(key => delete profile[key]); Object.assign(profile, next); config = profileConfig(profile.id);
    // The only live transition is T2M -> T1; both share FXAA/one-tap shaders and floor.
    resize();
  }
  const pipeline = { describe, resize, get pool() { return pool; } };
  const api = {
    core: true, grade, flags, profile, get bloom() { return config.bloom; },
    rendererOpts(base = {}) { return { ...base, antialias: false }; }, canvasPixelRatio: dpr,
    sceneOpts(base = {}) { return { ...base, samples: config.msaaSamples, ao: config.bloom && !!base.ao, aoSamples: base.aoSamples ?? 8, dynres: pool }; },
    createFinalPass() { finalPass = createFinalPass2({ profile, lut, fxaa: overrides.fxaa }); return finalPass; },
    frameCap(value, refreshHz) { cap = frameCap(value, { isMobile: device.IS_MOBILE, profile, refreshHz }); return cap; },
    resize,
    install(ctx) {
      context = { ...context, ...ctx }; finalPass = ctx.finalPass;
      const gfx = ctx.hp.gfx || (ctx.hp.gfx = {});
      Object.assign(gfx, { flags, profile, dynres, pipeline, warmup: createWarmupDiagnostics(ctx.renderer), lut, governor });
      Object.defineProperty(governor, 'bench', { get: () => bench });
      const select = globalThis.document?.querySelector?.('select[data-graphics="fps"]');
      if (select && !device.IS_MOBILE && ['T3', 'T2'].includes(profile.id) && !select.querySelector('option[value="120"]')) {
        const option = document.createElement('option'); option.value = '120'; option.textContent = '120 FPS'; select.append(option);
        if (graphics.fps === '120') select.value = '120';
      }
      for (const [key, material] of finalPass.materials) registerWarm({ id: `x0d:final:${key}`, material, targets: ['screen', 'post'] });
      for (const name of ctx.scenePass.aoEnabled ? ['aoMat', 'blurMat', 'compMat', 'copyMat'] : ['copyMat']) registerWarm({ id: `x0d:${name}`, material: ctx.scenePass[name], targets: ['post'] });
      resize();
    },
    frameBegin(ts) { frameAt = now(); frameTs = ts; },
    frameEnd() {
      if (!context || frameTs === null) return;
      const ended = now(), cpuMs = ended - frameAt, frameMs = lastTs === null ? null : frameTs - lastTs;
      lastTs = frameTs; frameTs = null;
      if (ended - sampledAt >= 1000) {
        sampledAt = ended;
        // X0b exclusively owns TIME_ELAPSED queries. With stats stopped, use frame/CPU times.
        const stats = context.hp?.gfx?.stats; gpuMs = stats?.active ? stats.window(1000).gpuP95 : null;
        const next = governor.push({ profile, scale: controller.scale, floor: controller.floor,
          overBudget: !controller.pinned && controller.overBudget, cpuBound: controller.cpuBoundNow });
        if (next !== profile.id) { setProfile({ id: next, source: 'phone-demoted', reason: '10 seconds over budget at the floor' }); saveDemotion(storage, gpu); }
      }
      if (frameMs !== null) {
        // X0b has 60/120 rows, no battery-30 row: use the 60 row's CPU/GPU ceilings
        // with the player's explicit 33.333ms frame target in battery/30 mode.
        const budget = budgetFor(profile.id, { targetFps: cap === 120 ? 120 : 60 });
        controller.push({ frameMs, cpuMs, gpuMs, targetMs: 1000 / cap, cpuBudgetMs: budget.cpuFrameMs, gpuBudgetMs: budget.gpuMs }); applyScale();
      }
    },
    look(sky, weatherState) {
      let gameDtHours = lastHours === null ? 0 : (sky.hours - lastHours + 24) % 24; lastHours = sky.hours;
      if (gameDtHours > 12) gameDtHours = 0;
      lut.update({ hours: sky.hours, sunEl: sky.sunEl, weather: weatherState?.state || 'clear', weatherIntensity: weatherState?.intensity ?? 1, gameDtHours });
    },
    async warm(renderer, camera, rt) {
      if (warmed) return; warmed = true;
      if (device.IS_MOBILE && !device.SOFTWARE_GL && !recovered && !cachedBench && !demotion && !overrides.profile) {
        bench = await runMicrobench({ renderer });
        writeBenchCache(storage, { v: 1, gpu, screen, score: bench.score, at: Date.now() });
        setProfile(pickProfile({ ...choice, bench }));
      }
      lut.upload(renderer);
      await warmAll(renderer, camera, { sceneRT: rt, postRT: context.composer.writeBuffer, profile });
      // Upload any sliced phone LUT before the Start snapshot; no shader variants change.
      while (lut.pending) { lut.slice(); await new Promise(resolve => setTimeout(resolve, 0)); }
      lut.upload(renderer);
    },
  };
  return api;
}
