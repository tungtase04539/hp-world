import {branchDefinitions as talentBranchDefinitions,roleTitles as talentRoleTitles} from './shared/talent/text.js';
import { setTrafficClock } from './traffic_rules.js';
import { initEconomy } from './economy.js';
import { initLife } from './life.js';
import * as THREE from 'three';
import { LM as AUDIO_LM } from './mapdata.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { installToneMapping, SceneAOPass, FinalPass, AO as AO_CFG, GRADE, timePass, toneMapDisplay } from './post.js';
import { buildWorld, groundHeight, groundHeightNoDeck, landAt, WORLD_BOUNDS, EXTRAS, BUILD_RADIUS, BUILD_RADIUS_REDUCED, texCacheStats, surfaceY, footSurfaceY, spawnY } from './world.js';
import { IS_MOBILE, IS_IOS, HAS_TOUCH, TIER, GPU_NAME, QUALITY_PREF, GRAPHICS, setQualityPref, IGPU_ON_BIG_MACHINE, GFX, SOFTWARE_GL } from './device.js';
import { frameDue } from './frame_cap.js';
import { createTraffic } from './traffic.js';
import { makeN1Player, preloadN1, waitForN1 } from './n1_character.js'; import { seatFromPose } from './ui/bench.js';
import { outfitById } from './shared/roleplay.js'; import { readSavedNqLook, nqCostumeKey } from './shared/nq_looks.js'; import { nqEnabled } from './nq/flag.js';
import { initAppearance } from './ui/appearance.js';
import { createWeather } from './weatherfx.js';
import { createVehicles, requestDismount } from './vehicles.js'; import { HP_DRIVE2, drivingFrameCap } from './drive2/flag.js'; import { driveDrag } from './ui/touchmath.js'; import { createChase } from './drive2/chase.js';
import { addRideSpawns } from './vehspots.js';   // XE V2: xe đạp/xe máy ở điểm gửi xe, ô tô ở dải đỗ ven đường lớn
import { buildNPCs, questNpcEntries, announceNPCHit } from './npcs.js';
import { createNpc4 } from './npc4.js';
import { setNpcTalkContext } from './npc_talk_runtime.js';
import { buildLandmarkSigns, updateLandmarkLabels } from './landmarks.js'; import { installPlaceSigns } from './lm/place_signs.js'; // LMSIGN1
import { createDayNight, attachSkyRenderer } from './daynight.js';
import { createPetals } from './petals.js';
import { initInput, input, mountedSteer, consumeInteract, consumeJump, consumeEscape, onChatKey, releaseKeys } from './input.js';
import { createBoot } from './boot.js';
import { footprintIndex } from './footprints.js';
import { t, tx, tf, setLang, onLangChange } from './i18n.js';
import * as ui from './ui.js';
import * as audio from './audio.js';
import './audio_ui.js';
import './audio_game.js';
audio.configureFiles(TIER);
import * as quests from './quests.js';
import { initMinimap, drawMinimap, drawGuidance, hudMapStatus } from './map2/index.js';
import { initDiscover } from './discover.js';
import { initGameHUD } from './ui/game-hud.js';
import { initPhone } from './phone/registry.js';
import { installTourStamps } from './tour/stamps.js';
import { initHome } from './home.js';
import { initInteriors } from './interior/index.js';
import { installPhoneApps } from './phone/apps.js';
import { registerWallet } from './phone/wallet.js';
import { registerQuanPhone,initQuanWorld } from './phone/quan.js';
import { registerMessages } from './phone/messages.js';
import { initMinigame, openMinigame, isMinigameOpen } from './minigame.js';
import { initAssets, updateAssets, attachRenderer, pumpAssetUploads, queueWarmTextures, assetsBusy, assetFetchLog, workerReady } from './assets.js';
import { warmupScene } from './warmup.js';
import { initCinematic } from './cinematic.js';
import { initTourCamera } from './tour-camera.js';
import { autoRegisterInstances, updateInstanceCull, instanceCullStats } from './instcull.js';
import { installSpatialCells } from './spatial_cull.js';
import { installOcclusionProbe } from './occlusion_cull.js';
import { D13_HORIZON, updateHorizon } from './horizon.js';
import { createHorizonCity } from './horizon_city.js';
import { cityxEnabled, cityxInBounds, CITYX_BOUNDS } from './cityx_policy.js';
const CITYX_ON = cityxEnabled(location.search);
let cityx = null;
// Đợt 1 (D1-2/§2.9): móc trò chơi dùng chung + bộ nạp module UI + cổng QA. main.js là tệp DUY NHẤT được sửa
// trong main.js của Đợt 1 (các WP sau gắn qua gamehooks/dot1).
import * as gamehooks from './gamehooks.js';
import { initDot1Early, initDot1 } from './dot1.js';
import { initDemoFeedback } from './demo_feedback.js';
import { initDevicePhone } from './ui/device_phone.js';
import { initClubs, registerClubPhone } from './club_app.js';
import { registerPhoneApp } from './phone/registry.js';
import {registerTalentPhone} from './talent/ui/index.js';
import {mountGroupView} from './talent/group/view.js';
import {nodesA} from './shared/talent/branches-a.js';
import {nodesB} from './shared/talent/branches-b.js';
import {BRANCHES as TALENT_BRANCHES} from './shared/talent/core.js';
import { initLife2 } from './life2.js';
import { installDemoDiagnostics } from './demo_diagnostics.js';
// Đợt 2 (D2-2/§2.11): bộ nạp khung client — phần solo nạp tĩnh, phần online do dot2.js import động khi có net.
import { initDot2Early, initDot2 } from './dot2.js';
import { questNpcPublicPoints } from './quest_mapbridge.js';
import { qaAllowed } from './qagate.js';
import { installGfxPerf, gfxPerfFrameBegin } from './gfx/perf_entry.js';
import { PUBLIC_SOLO_SITE } from './site_mode.js';
import { bootSession } from './boot_session.js'; import { installMemdiag } from './memdiag.js';   // hotfix phone-A: chẩn đoán bộ nhớ
import { initGfx2 } from './gfx/index.js'; import { createSharp } from './sharp.js'; import { createBlobShadows, blobItems, blobShadowsWanted } from './gfx/blob_shadows.js'; import { kitShadowMaterial } from './models_kit.js'; import { treeSystem } from './trees.js'; import { ROAD_TOP } from './xsection.js';   // GFX-P2 độ nét điện thoại (cùng dòng: số dòng main.js bị ghim)
import { v2Requested } from './v2/flag.js'; import { createGpuEvictor } from './gfx/gpu_evict.js';   // 1 dòng: tests/gfx_patch_audit ghim số dòng main.js
// QA measurement only: opt in from startup; public hosts cannot freeze gameplay.
const params = new URLSearchParams(location.search);
const _parityWarmup = qaAllowed() && params.get('qa') === '1' && window.__xb10NativeClock?.parityActive === true;
const _gfx = initGfx2({ params, device: { TIER, IS_MOBILE, IS_IOS, GPU_NAME, SOFTWARE_GL, GFX }, graphics: GRAPHICS, bootLite: () => bootSession().recover().lite });
const perfStatic = qaAllowed() && params.get('qa') === '1' && params.get('perfstatic') === '1';

// ============ Khởi tạo đồ họa ============
// CẢM ỨNG chỉ quyết định UI (joystick/✦). Chất lượng render quyết định bằng TIER (device.js) — laptop RTX
// màn cảm ứng từng bị coi là điện thoại: tắt bóng/AA/bloom, khoá 30 fps (kiểm toán 2026-09-05).
const isTouchDevice = HAS_TOUCH;
const WEAK_GPU = TIER <= 1, _sharp = createSharp({ tier: _gfx.core ? 3 : TIER, isMobile: IS_MOBILE, isIOS: IS_IOS, iosOptIn: true, dpr: window.devicePixelRatio || 1, cssW: window.innerWidth, cssH: window.innerHeight, params, battery: GRAPHICS.battery, recovery: TIER <= 1 ? bootSession().recover() : null, adaptive: !(navigator.webdriver === true || params.get('aq') === '0') });   // GFX-P2 (js/sharp.js): pixel ratio + MSAA cho điện thoại TIER 1, có lưới an toàn bộ nhớ
const canvas = document.getElementById('scene');
// Máy/trình duyệt không có WebGL2 (máy văn phòng cũ, driver lỗi, chế độ tiết kiệm) — trước đây
// người chơi chỉ thấy MÀN ĐEN không lời giải thích. Kiểm trên canvas TẠM: gọi getContext trên canvas game
// là WebGLRenderer nhận lại context cũ và MẤT HẾT attribute (powerPreference/antialias — đo được).
const _probe = document.createElement('canvas');
const _probeGL = _probe.getContext('webgl2');
if (!_probeGL) {
  document.body.innerHTML = '<div style="font:16px/1.6 system-ui;padding:32px;max-width:640px;margin:auto;color:#eee;background:#1a1a1f;height:100vh">'
    + '<h2>Trình duyệt không hỗ trợ WebGL2</h2>'
    + '<p>Phố Cảng cần WebGL2 để dựng hình. Thử: cập nhật trình duyệt, bật “tăng tốc phần cứng” '
    + '(Cài đặt → Hệ thống), hoặc mở bằng Chrome/Edge/Safari bản mới.</p>'
    + '<p style="opacity:.7">Browser does not support WebGL2. Please update your browser or enable hardware acceleration.</p></div>';
  throw new Error('WebGL2 không khả dụng');
}
_probeGL.getExtension('WEBGL_lose_context')?.loseContext();
// Đợt 3 WP5: hậu kỳ (TIER ≥ 2) có MSAA RIÊNG ở RT cảnh (SceneAOPass) → canvas KHÔNG antialias (trước: MSAA canvas
// + 2 RT composer ×4 = phí 3 lần, kiểm toán §3 #39). TIER ≤ 1 vẫn không MSAA như cũ.
const usePost = _gfx.core || GFX.post;
const renderer = new THREE.WebGLRenderer({
  canvas, antialias: _sharp.antialias,           // GFX-P2: MSAA framebuffer mặc định CHỈ cho điện thoại TIER 1 đường nét (js/sharp.js); mọi trường hợp khác false như cũ
  powerPreference: 'high-performance',            // LƯU Ý: Windows KHÔNG đổi được card bằng cờ này — xem device.js IGPU_ON_BIG_MACHINE
});
if (_parityWarmup) window.__xb10ObserveRenderer?.(renderer);
// KHỞI ĐỘNG theo tier: TIER 3 (GPU rời) 1.5 rồi autoQuality nâng dần tới 2; TIER 2 (iGPU) bắt đầu 1.0 và
// autoQuality nâng tới 1.5 nếu giữ được nhịp (đo 2026-09-05: Radeon 890M + bóng + bloom ở 1.25 = p50 52 ms).
// Máy yếu ghim 1.0.
renderer.setPixelRatio(_gfx.core ? _gfx.canvasPixelRatio() : TIER >= 3 ? Math.min(window.devicePixelRatio || 1, 1.5) : _sharp.pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
// TONE MAPPING + GRADE DÙNG CHUNG mọi đường vẽ: CustomToneMapping = ACES của three r160 + grade nhẹ (post.js GRADE).
// PHẢI cài trước khi bất kỳ shader nào biên dịch. Phơi sáng do daynight.js ghi mỗi khung (thích nghi ngày/đêm).
installToneMapping(renderer);
renderer.toneMappingExposure = 0.92;
attachSkyRenderer(renderer, usePost ? null : toneMapDisplay);   // daynight.js: nướng PMREM bầu trời; vẽ thẳng (TIER ≤ 1): màu sương đã tone map (GFX-N1)
// bóng đổ thời gian thực (chỉ tắt trên máy yếu — KHÔNG theo cảm ứng)
renderer.shadowMap.enabled = !WEAK_GPU && GRAPHICS.shadows;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene(); const _memdiag = installMemdiag({ renderer, scene, tier: TIER, quality: ['tier 0', 'LITE', 'iGPU', 'FULL'][TIER] });   // hotfix phone-A: vụn bộ nhớ LUÔN ở TIER <= 1, khung ?memdiag=1; TIER >= 2 không ?memdiag → null (không bọc GL/DOM/ghi). Ngay sau renderer: đếm mọi texture/buffer
// far 3200 (TIER 2/3): sương exp2 (daynight.js) ở 2600 m đã 99% — xa hơn chỉ tốn cull/vẽ thừa; LITE giữ 6000 rồi tự
// hạ 2600/1650 lúc khởi động (bên dưới). near 0.3 (cũ 0.1): độ phân giải depth ở 1-2 km tốt gấp 3 (bớt z-fight các lớp
// mặt đất +0.012/+0.03 ở xa, kiểm toán §3.3) — camera bám người chơi gần nhất 5 m, pano đặt camera cách 0.1 m nhưng
// nhân vật đã ẩn, không có gì trong 0.3 m.
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.3, TIER >= 2 ? 3200 : 6000);
// assets.js: compileAsync + upload texture rải khung cho model GLB; getter = RT cảnh của composer (biến thể program
// đúng đường vẽ thật; null khi vẽ thẳng ra màn hình). scenePass gán ngay bên dưới, getter chỉ gọi lúc GLB lộ diện.
attachRenderer(renderer, camera, scene, () => (scenePass ? scenePass.sceneRT : null));

// Hậu kỳ (chỉ tắt trên máy yếu — KHÔNG theo cảm ứng):
//   SceneAOPass (cảnh → RT MSAA + depth → AO nửa phân giải → ghép) → Bloom (CHỈ bật về đêm) → FinalPass (tone+grade+dither)
let composer = null, bloomPass = null, scenePass = null, finalPass = null, _bloomOK = true;
const cine = initCinematic({ renderer, camera });   // chế độ đạo diễn (trailer/cutscene) — off mặc định
if (usePost) {
  composer = new EffectComposer(renderer);          // RT composer KHÔNG MSAA (MSAA nằm ở RT cảnh)
  scenePass = new SceneAOPass(scene, camera, _gfx.core ? _gfx.sceneOpts() : { samples: GFX.msaa, ao: GFX.ao, aoSamples: GFX.aoSamples });
  composer.addPass(scenePass);
  if (!_gfx.core || ['T3','T2'].includes(_gfx.profile.id)) {
  bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.15, 0.5, 0.9);   // threshold 0.9: chỉ đèn/emissive
  bloomPass.enabled = false;                        // ban ngày tắt hẳn (trước: chạy cả ngày ở cường độ 0.025)
  composer.addPass(bloomPass);
  }
  finalPass = _gfx.core ? _gfx.createFinalPass() : new FinalPass();
  composer.addPass(finalPass);
}
// composer.setSize/setPixelRatio đưa MỌI pass về full-res — TIER 2 phải đặt lại bloom nửa độ phân giải SAU đó
// (bug cũ: setPR của autoQuality làm mất bloom nửa phân giải, kiểm toán §3 #39).
function resizePost() {
  if (_gfx.core) return _gfx.resize({ renderer, composer, scenePass, finalPass, bloomPass });
  if (!composer) return;
  composer.setSize(window.innerWidth, window.innerHeight);
  if (bloomPass && TIER < 3) {
    const pr = renderer.getPixelRatio();
    bloomPass.setSize(Math.round(window.innerWidth * pr / 2), Math.round(window.innerHeight * pr / 2));
  }
}
resizePost();
// Parity QA must start on the scene target before any async GLB/intro compile.
// Later exhaustive warming cannot remove an earlier screen-colour program.
const _parityWarmupState = _parityWarmup ? { stage: 'startup', firstGlbCompile: null, glbCompiles: [] } : null;
if (_parityWarmup) {
  renderer.setRenderTarget(scenePass?.sceneRT ?? null);
  _parityWarmupState.targetBoundAtMs = window.__xb10NativeClock.now();
  window.__xb10ProgramAudit?.traceGlbCompiles(_parityWarmupState, scenePass?.sceneRT ?? null);
}

// MẤT NGỮ CẢNH WebGL: điện thoại thu hồi GPU khi thiếu RAM / chuyển app / khoá màn hình.
// Không chặn mặc định → context KHÔNG BAO GIỜ phục hồi, người chơi thấy màn đen vĩnh viễn.
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();                 // BẮT BUỘC: cho phép trình duyệt phục hồi
  _ctxLost = true; _sharp.contextLost(document.hidden);
  ui.toast(tx({ vi: '⚠️ Card đồ hoạ tạm gián đoạn — đang khôi phục…', en: '⚠️ Graphics interrupted — restoring…' }));
}, false);
canvas.addEventListener('webglcontextrestored', () => {
  _ctxLost = false;
  renderer.resetState();              // dựng lại trạng thái GL
  resizePost();
  ui.toast(tx({ vi: '✓ Đã khôi phục đồ hoạ', en: '✓ Graphics restored' }));
}, false);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  resizePost(); _sharp.resize(window.innerWidth, window.innerHeight);
});

// ============ Màn chờ + dựng thế giới (Đợt 3 WP8) ============
// Vùng chơi giai đoạn trung tâm: đĩa BUILD_RADIUS − 12 quanh Nhà hát lớn. Khai báo SỚM: NPC, xe, biển địa danh,
// giao thông và nhiệm vụ đều lọc theo nó (trước đây 4 địa danh + 2 NPC + 2 thuyền nằm ngoài, không tới được).
const PLAY_RADIUS = BUILD_RADIUS - 12;
const inPlayArea = (x, z) => x * x + z * z <= (PLAY_RADIUS - 2) * (PLAY_RADIUS - 2);
let _qPinned = false;   // __hp.pinQuality(): khoá autoQuality cho QA (xem __hp bên dưới)
// Service Worker (cache GLB): ĐĂNG KÝ NGAY. Bản cũ gắn listener 'load' SAU khi dựng thế giới — lúc đó 'load' đã
// bắn từ lâu nên SW KHÔNG BAO GIỜ được đăng ký (kiểm toán 2026-10-04 mục 39).
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  const regSW = () => navigator.serviceWorker.register('./sw.js').catch(() => {});
  if (document.readyState === 'complete') regSW(); else window.addEventListener('load', regSW, { once: true });
}
// UI màn chờ gắn TRƯỚC khi dựng (trước: chỉ gắn sau 17-35 s → nút ngôn ngữ/chất lượng chết, không có tiến trình).
initInput();
ui.initUI();
const gameHUD = initGameHUD({isModalOpen:ui.isAnyModalOpen,readTalent:()=>net?.online?net.talents?.state():null,readWallet:()=>net?.online?net.economy?.():null});
const appearance = initAppearance({ ui, releaseKeys, deferRig: () => TIER <= 1 && document.documentElement.dataset.entryOwner === 'card' });
setLang(document.documentElement.dataset.brandLang === 'en' ? 'en' : 'vi');
initMinigame(audio);
quests.bindQuestUI(ui, audio);
const _hadProgress = quests.loadProgress();
// Begin the selected Meshy body (and any saved N2 wardrobe template) while the
// title screen is still covering the scene.  makeN1Player shares this parsed
// template cache, so entering the city does not reveal a procedural body first.
let _preloadWardrobe = null, _nqOverride = null; try { const s = readSavedNqLook(localStorage); _nqOverride = nqEnabled(location.search) && s.on ? nqCostumeKey(s.look, appearance.gender) : null; } catch (e) { }
try {
  const saved = JSON.parse(localStorage.getItem('hp3d.rp') || 'null');
  _preloadWardrobe = outfitById(Number(saved?.outfit))?.n2 || null;
} catch (e) { }
const _n1Preload = preloadN1({ gender: appearance.gender, lite: TIER <= 1, costume: _preloadWardrobe, override: _nqOverride }).catch((error) => {
  console.warn('[n1] preload failed; actor will use the session fallback', error);
  return false;
});
// ============ Multiplayer GĐ1 (MP-2 C1) ============
const _entryPreloaded = new Set([appearance.gender]); // CHỈ nạp js/net/* khi có cấu hình máy chủ (?server=… — được nhớ — hoặc DEFAULT_SERVER của js/net/config.js). Không cấu
gamehooks.on('appearance', a => { if (document.documentElement.dataset.entryOwner !== 'card' || !['male', 'female'].includes(a?.gender)) return; if ((TIER <= 1 && !a.commit) || _entryPreloaded.has(a.gender)) return; _entryPreloaded.add(a.gender); preloadN1({ gender: a.gender, lite: TIER <= 1 }).catch(() => {}); }); /* hotfix phone-D: TIER <= 1 preloads only the committed body (no 800 ms speculative second body) */ // hình → không import, không socket, KHÔNG có request mạng mới nào (MP2 SPEC §1.3). Mọi lời gọi `net.*` không ném lỗi.
// NET_DEFAULT_ON PHẢI = (DEFAULT_SERVER trong js/net/config.js khác rỗng) — tools/qa/mp2_c1_unit.mjs báo đỏ khi lệch.
const NET_DEFAULT_ON = false;
let net = null;
let trafficClockMs = Date.now();
setTrafficClock(() => trafficClockMs);
{
  let want = NET_DEFAULT_ON && !PUBLIC_SOLO_SITE;
  if (!PUBLIC_SOLO_SITE) try { want = want || params.has('server') || !!localStorage.getItem('hp3d.server'); } catch (e) { }
  if (want) {
    try {
      const [{ resolveServer }, { createNet }] = await Promise.all([import('./net/config.js'), import('./net/net.js')]);
      const cfg = resolveServer();
      if (cfg) {
        net = createNet({ cfg, ui, tier: TIER, i18n: { t, tf, onLangChange }, input: { input, releaseKeys, onChatKey },
          audioGesture: () => audio.initAudio(), quest3: true, entryOwnsIdentity: document.documentElement.dataset.entryOwner === 'card' });
      }
    } catch (e) { console.warn('[net] không nạp được multiplayer — chơi một mình:', e); net = null; }
  }
}
// Đợt 1 (D1-2/§2.9): móc sớm lúc màn tiêu đề (trước khi dựng thế giới). ctxEarly = { ui, net, input, isTouch };
// js/dot1.js bọc try/catch RIÊNG từng module nên lỗi một module không chặn module khác, không làm hỏng game.
installDemoDiagnostics(body => net?.demo?.('errors','POST',body));
initDot1Early({ ui, net, input, isTouch: () => input.isTouch });
// Đợt 2 (D2-2/§2.11): khung client — phần solo (tĩnh) + phần online (dot2.js import động khi net khác null).
initDot2Early({ ui, net, input, isTouch: () => input.isTouch });
// Đợt 2 (D2-2/§2.11): net báo EVENT CHANNEL (16) qua sự kiện 'channel' của net.social (D2-8 nối) → móc dùng chung.
if (net && net.social && typeof net.social.on === 'function') {
  net.social.on('channel', (c) => {
    if (c && typeof c === 'object') gamehooks.emit('channel', { id: c.id, open: c.open, reason: c.reason });
  });
}
{ // D7b: raw renderer details live under Settings > Diagnostics.
  const settings = document.getElementById('settingsDialog');
  if (settings) ui.registerModal({ isOpen: () => settings.open, close: () => settings.close(), blocking: true });
  const gpuEl = document.getElementById('gpuName');
  if (gpuEl) gpuEl.textContent = `${GPU_NAME || 'GPU ?'} · ${['tier 0', 'LITE', 'iGPU', 'FULL'][TIER]}`;
  // WebGL chạy bằng CPU (SwiftShader/Basic Render…): người chơi thấy NGAY lý do giật + cách bật tăng tốc phần cứng.
  if (gpuEl && SOFTWARE_GL) {
    const w = document.createElement('div');
    w.className = 'gpu-warn'; w.setAttribute('role', 'alert'); w.setAttribute('data-i18n', 'gpuSoftWarn');
    w.innerHTML = t('gpuSoftWarn');
    // Đặt NGAY TRÊN nút Bắt đầu (22/10/2026: sau Đợt 0 màn tiêu đề cao hơn — để cạnh dòng GPU ở cuối thì hộp rơi dưới mép
    // màn 1280×720, có ?server= thì khuất hẳn).
    const startBtn = document.getElementById('startBtn');
    if (startBtn) startBtn.insertAdjacentElement('beforebegin', w); else gpuEl.insertAdjacentElement('afterend', w);
  }
  // Bản đang chạy (vòng sửa 1 MP-2b, DEPLOY-VERSION-GAP): version.json chỉ có trên GitHub Pages (deploy-pages.yml ghi) —
  // bạn bè đọc được "bản xxxxxxx" cho chủ máy chủ so với mo-may-chu.ps1. Máy dev không có tệp → không hỏi (không 404).
  if (gpuEl && /\.(github\.io|workers\.dev|pages\.dev)$/.test(location.hostname)) {
    fetch('version.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((v) => {
      if (v && /^[0-9a-f]{7,40}$/.test(v.sha || '')) gpuEl.textContent += ` · bản ${v.sha.slice(0, 7)}`;
    }).catch(() => {});
  }
  document.querySelectorAll('.qualityPick').forEach((b) => {
    b.classList.toggle('active', b.dataset.q === QUALITY_PREF);
    b.addEventListener('click', () => {
      if (b.dataset.q === QUALITY_PREF) return;
      setQualityPref(b.dataset.q);
      const u = new URL(location.href); u.searchParams.delete('quality');   // URL không được đè lựa chọn mới
      location.href = u.toString();
    });
  });
}
const boot = createBoot(); if (_memdiag) { const _bootStep = boot.step; boot.step = (key, force) => { _memdiag.step(key); return _bootStep(key, force); }; }

boot.armStart(() => startGame(), () => audio.initAudio());   // AudioContext tạo trong CỬ CHỈ bấm (kể cả bấm sớm)
// Nhường 1 nhịp cho worker tải GLB khởi động TRƯỚC buildWorld: worker chỉ chạy khi luồng chính tạm nhả — không
// chờ thì mọi fetch chỉ bắt đầu SAU khi dựng xong thế giới (đo 2026-09-05). Rồi vẽ màn chờ 1 khung trước khối
// đồng bộ đầu tiên (V8 biên dịch hàm buildWorld 1,5 MB mất vài giây trước dòng lệnh đầu tiên).
await workerReady();
await boot.step('code', true);
const world = await buildWorld(scene, boot.step);
// đóng băng ma trận local của thế giới tĩnh (NPC/xe/traffic tạo SAU nên không bị ảnh hưởng).
// Nhịp nhường để vẽ chữ "Gộp hình khối tĩnh" có thể cho callback GLB bất đồng bộ (cây phượng hero / luống hoa —
// world.js gọi loader.load ở cuối buildWorld) chen vào scene TRƯỚC freeze → bị gán bóng/đóng băng khác hẳn bản cũ
// (vốn luôn đến SAU freeze) và khác nhau giữa các lần chạy. Gỡ tạm mọi gốc mới xuất hiện trong nhịp đó, freeze,
// rồi gắn lại → đúng ngữ nghĩa cũ, xác định.
const _preFreeze = new Set(scene.children);
await boot.step('freeze');
const _lateRoots = scene.children.filter((o) => !_preFreeze.has(o));
for (const o of _lateRoots) scene.remove(o);
// Keep caster/receiver flags through a saved shadows=false boot, so the menu can restore shadows in this session.
world.freezeStatic(!WEAK_GPU);
const d13 = installSpatialCells(scene, TIER);
const d13Occlusion = installOcclusionProbe(scene, renderer, groundHeightNoDeck);
for (const o of _lateRoots) scene.add(o);
_preFreeze.clear();
// Fetch/decode while actors, quest content and the selected player are loading.
// Start after freeze so late horizon meshes never inherit static-world flags.
const horizonCity = createHorizonCity(scene, world);
void horizonCity.start();
await boot.step('actors');
const dayNight = createDayNight(scene, world);   // bóng: cỡ map/hộp theo TIER ở device.js GFX (TIER 2 = 1024 / ±70 m)
window.hp3dTheme?.setGameClock(dayNight.hours, TIER);
window.addEventListener('hp-time-mode-change', e => dayNight.setMode(e.detail));
const petals = createPetals(scene);
// Biển địa danh: chỉ những biển trong vùng chơi được tương tác/khám phá (Đồ Sơn/Hòn Dấu/Cát Bà/cầu Bính nằm
// ngoài PLAY_RADIUS — trước đây làm nhiệm vụ "Nhà thám hiểm" không bao giờ hoàn thành).
const signs = buildLandmarkSigns(scene, world).filter((s) => inPlayArea(s.lm.x, s.lm.z));
// The adapter is still idle on the title screen; online mode is selected later.
// Production jobs need their content before world NPCs are built.
const QUEST3_ON = !!net || (qaAllowed() && params.get('quest3') === '1');
// Public solo and online share the production crowd; QA may disable it.
const NPC4_ON = params.get('npc4') !== '0';

let quest3Content = null;
try {
  const names = ['tutorial', 'npcs', 'main'];
  const entries = await Promise.all(names.map(async name => {
    const response = await fetch(`./content/dot3q/${name}.json`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('quest_content_unavailable');
    return [name, await response.json()];
  }));
  quest3Content = Object.fromEntries(entries);
} catch (_) { /* Quest content failure must never prevent free play. */ }
const publicQuestSpots = Object.fromEntries(signs.map(s => [s.lm.id, { x: s.lm.x, z: s.lm.z }]));
const questEntries = quest3Content ? questNpcEntries(quest3Content.npcs.npcs, publicQuestSpots, dayNight.hours) : [];
const npcQuestPoints = questNpcPublicPoints(quest3Content?.npcs.npcs, publicQuestSpots);
for (const entry of questEntries) Object.assign(entry, npcQuestPoints[entry.id]);
const { npcs, update: updateNPCs, pushOut: pushOutNPCs } = buildNPCs(scene, world, PLAY_RADIUS, questEntries);
// Va chạm chung cho người & xe: collider thế giới + NPC (collider NPC trước đây push vào world.colliders SAU khi
// chỉ mục lưới đã dựng → không bao giờ có hiệu lực, npcs.js:99 cũ).
let _trafficRef = null;   // xe đang chạy cũng là vật cản (gán sau khi tạo giao thông)
// W3-F r4: đang ĐỨNG/CHẠY trên mặt cầu nâng (mặt cầu dưới chân cao hơn đất > 2,5 m — nhịp HVT, nút xoắn) → collider 2D của
// thế giới/NPC (cây, cột đèn, nhà… ở MẶT ĐẤT dưới gầm) không áp (từng chặn xe/người trên vòng xoắn); xe giao thông lọc theo y.
const onHighDeck = (p) => p.y != null && world.decks && world.decks.yAt(p.x, p.z, p.y + 0.3) > groundHeight(p.x, p.z) + 2.5;
const resolveAll = (p, r = 0.45, vehicle) => {
  if (!onHighDeck(p)) { world.resolveCollisions(p, r); pushOutNPCs(p, r, vehicle); }
  if (_trafficRef) _trafficRef.pushOut(p, r, vehicle); world.decks?.pushOutBelow(p, r); world.landmarkCollision?.pushOut(p, r); // NQCOLLIDE3
};
let _vehRefY = () => 2;   // W3-F: gán lại sau khi có pState
let _vehRefOverride = null;   // W3-F r4: cao độ tham chiếu khi GỌI xe máy (xe mọc trên mặt cầu người đang đứng, không dưới gầm)
addRideSpawns(world);
const { vehicles, update: updateVehicle, spawn: spawnVehicle, cosmetic: cosmeticVehicle, remove: removeVehicle } = createVehicles(
  // W3-F: xe đang lái theo mặt cầu nâng (tham chiếu = cao độ xe); xe đỗ/không lái ở mặt đất (gọi ngay lúc tạo → _vehRefY)
  scene, (x, z) => surfaceY(x, z, _vehRefY()), groundHeightNoDeck, world.vehicleSpawns, resolveAll, { playRadius: PLAY_RADIUS, onImpact: v => { if (v.hitNPC) announceNPCHit(v.hitNPC); else if (!v.trafficContact) audio.event('collision.vehicle', v.pos); },
    moveBlock: (x0, z0, x1, z1, y) => !!(world.decks && world.decks.crossesParapet(x0, z0, x1, z1, y)) });   // W3-F r5: gờ giữa 2 nhịp
const fp = footprintIndex(world);   // footprint nhà ĐANG VẼ (world.rbData của WP2; chưa có → chỉ địa danh) → camera, người đi bộ, chỗ xuống xe
const weather = createWeather(scene, world, dayNight, net, fp);   // footprint nhà ĐANG VẼ (world.rbData của WP2; chưa có → chỉ địa danh) → camera, người đi bộ, chỗ xuống xe
setNpcTalkContext(() => {
  const active = quest3UI?.phoneSnapshot?.().progress?.find(p => p.status === 'active');
  return { weather:weather.current, newPlayer:!_hadProgress, riding:!!pState.mounted,
    quest:active?.questId ?? active?.id ?? (quests.quests.flowers > 0 && quests.quests.flowers < quests.quests.FLOWER_GOAL ? 'flowers'
      : quests.discoveredCount() > 0 && !quests.quests.allDone ? 'explore' : undefined) };
});
let npc4 = null;
if (NPC4_ON) {
  try { npc4 = await createNpc4({ scene, world, footprints: fp, points: publicQuestSpots, named: npcs, tier: TIER, radius: PLAY_RADIUS,
    greet: line => ui.toast(line, 2300), onEnabled: value => { traffic.setWalkCap(value ? npc4.walkerReserve : undefined); traffic.setRiderSkin(value); } }); }
  catch (error) { console.warn('[npc4] legacy crowd restored after startup failure', error); }
}
void npc4?.prefetchWarmup();
const traffic = createTraffic(scene, world, { playRadius: PLAY_RADIUS, footprints: fp, frozen: perfStatic, walkCap: npc4?.walkerReserve, riderSkin: !!npc4 });
_trafficRef = traffic;
quests.attachFlowers(world.flowerPickups);
initMinimap({ world, scene, provider: () => ({ x: pState.pos.x, z: pState.pos.z,
  yaw: pState.mounted ? pState.mounted.heading : pState.yaw,
  speed: pState.mounted ? Math.abs(pState.mounted.vel || 0) : 0,
  type: pState.mounted?.type || null, passenger: !!pState.ride }), social: () => net?.social?.http });

// (gán castShadow/_noCast đã chuyển vào world.freezeStatic — PHẢI chạy TRƯỚC merge-pass,
//  vì merge nuốt tên roads_*/sidewalk_* vào mesh gộp mrg*)

// ============ Người chơi ============
const player = makeN1Player({ hat: 'cap', gender: appearance.gender }); player.markLocalN1();
async function waitForPlayerMeshy(maxMs = 8000) {
  await waitForN1(player, maxMs);
}
// KHÔNG frustum-cull nhân vật: chi tiết tay/chân xoay theo animation làm bounding sphere
// lệch → bị cull nhầm khi camera bám sát lúc lái xe ("người lúc hiện lúc không")
player.group.traverse((o) => { o.frustumCulled = false; });
scene.add(player.group);
const SPAWN = (await import('./shared/spawns.js')).soloSpawn(await net?.spawnPolicy?.()); gamehooks.on('worldReady', g => { if (SPAWN.id === 'nqyard' && (!net || net.mode === 'solo')) { g.pState.yaw = SPAWN.yaw; cam.yaw = SPAWN.yaw - Math.PI; } }); // SPAWN1
const pState = {
  pos: new THREE.Vector3(SPAWN.x, groundHeight(SPAWN.x, SPAWN.z), SPAWN.z),
  yaw: Math.PI, // nhìn về Nhà hát lớn (hướng bắc)
  vy: 0,
  onGround: true,
  mounted: null,
  sit: false,   // D1-2/§2.9: tư thế ngồi do provider pose() đặt (ghế đá…) — net.js gửi MODE.SIT khi true
  gender: appearance.gender,
  phoneOpen: false,
};
appearance.bind({ player, pState, getNet: () => net });
_vehRefY = () => (_vehRefOverride ?? (pState.mounted ? pState.mounted.pos.y : 2));
player.group.position.copy(pState.pos);
function syncPlayerFeet() {
  if (pState.mounted || (_poseActive && _poseOwnY)) return;
  player.group.position.y = pState.pos.y + footSurfaceY(pState.pos.x, pState.pos.z, pState.pos.y)
    - surfaceY(pState.pos.x, pState.pos.z, pState.pos.y);
}
if (!WEAK_GPU) {
  player.group.traverse((o) => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; } });
}
// ============ Bóng nhân vật ============
// Shadow map chỉ làm mới 4,5-10 Hz (vòng lặp chính: trần 0,22 s TIER 3 / 0,5 s TIER 2) → bóng THẬT của người/xe đang
// chạy trễ ~1,5 m (chạy 7 m/s) … 3,5 m (xe máy 16 m/s) rồi giật theo từng lần làm mới. Cùng lý do traffic.js chỉ dùng
// bóng tiếp đất. Nên: ĐANG DI CHUYỂN (hoặc vừa dừng < 0,35 s) → tắt castShadow của người + xe đang cưỡi, bóng tròn tiếp
// đất đậm (luôn dính chân); ĐỨNG YÊN → bật lại bóng thật (lần làm mới kế tiếp ≤ 0,22-0,5 s đã khớp vị trí) và bóng tròn
// nhạt đi thành bóng tiếp xúc (không thành 2 bóng đậm chồng nhau). Đang cưỡi: bóng tròn của XE lo (blob người treo
// theo yên, nghiêng theo xe → ẩn).
const _pCasters = [];
player.group.traverse((o) => { if (o.isMesh && o.castShadow) _pCasters.push(o); });
const BLOB_OP = player.blob.material.opacity;
const _shLast = new THREE.Vector3().copy(pState.pos);
let _shCast = _pCasters.length > 0, _shStill = 1, _shVeh = null;
function vehCast(v, on) {
  if (!v._casters) { v._casters = []; v.mesh.traverse((o) => { if (o.isMesh && o.castShadow) v._casters.push(o); }); }
  if (v._castOn === on) return;
  v._castOn = on;
  for (const m of v._casters) m.castShadow = on;
}
function updatePlayerShadow(dt) {
  const sp = dt > 0 ? Math.hypot(pState.pos.x - _shLast.x, pState.pos.z - _shLast.z) / dt : 0;
  _shLast.copy(pState.pos);
  _shStill = sp > 0.6 ? 0 : _shStill + dt;
  const real = renderer.shadowMap.enabled && dayNight.sun.castShadow;
  const cast = real && _shStill > 0.35;
  player.setN1Shadow(cast);
  if (cast !== _shCast) { _shCast = cast; for (const m of _pCasters) m.castShadow = cast; }
  const v = pState.mounted;
  if (_shVeh && _shVeh !== v) { vehCast(_shVeh, true); _shVeh = null; }   // xuống xe → xe đứng yên lại đổ bóng thật
  if (v && v.land) { _shVeh = v; vehCast(v, cast); }
  player.blob.visible = !v;
  player.blob.material.opacity = cast ? BLOB_OP * 0.45 : BLOB_OP;
}

// ============ Camera bám theo nhân vật ============
// Chuột/1 ngón: kéo xoay · lăn chuột/2 ngón (pinch): zoom. Theo dõi TỪNG pointerId (trước: 1 cờ chung → ngón giữ
// joystick + ngón xoay làm camera giật, 2 ngón nhảy loạn, không có pinch — kiểm toán 2026-10-04 mục 29).
// Đang lái xe/thuyền: camera tự vòng ra SAU phương tiện khi không kéo trong 1,5 s.
// CẦN BOOM CHỐNG XUYÊN TƯỜNG: tia từ tâm nhìn tới camera đi qua footprint nhà THẬT (RB01) / địa danh có chiều
// cao → rút ngắn ngay (không trễ, không lọt vào trong nhà), nhả ra từ từ khi thoáng. Chỉ áp ở tầm chơi (≤ 40 m) —
// góc "drone" của __hp.teleport (dist 120-160) giữ nguyên để ảnh QA so sánh được.
const cam = { yaw: 0, pitch: 0.34, dist: 13, cur: 13, lastDrag: -1e9, occlude: true, snap: true, head: Infinity };
const CAM_MIN = 3, CAM_MAX = TIER <= 1 ? 90 : 640;   // 18/11 chủ dự án: điện thoại có trần zoom out (90 m); PC giữ 640
const zoomMax = () => HP_DRIVE2 && pState.mounted ? (IS_MOBILE ? 25 : 640) : CAM_MAX; const _ptrs = new Map();   // pointerId → {x, y}
let _pinch0 = 0;
const _pinchDist = () => { const [a, b] = [..._ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
canvas.addEventListener('pointerdown', (e) => {
  _ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (_ptrs.size === 2) _pinch0 = _pinchDist();
});
window.addEventListener('pointermove', (e) => {
  const p = _ptrs.get(e.pointerId);
  if (!p) return;                                   // ngón trên joystick/nút: không phải của camera
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  if (HP_DRIVE2 && pState.mounted && _ptrs.size === 1 && !driveDrag(p, dx, dy)) return; p.x = e.clientX; p.y = e.clientY;
  if (_ptrs.size >= 2) {                            // 2 ngón: chỉ zoom
    const d = _pinchDist();
    if (_pinch0 > 20 && d > 20) cam.dist = Math.min(zoomMax(), Math.max(CAM_MIN, cam.dist * _pinch0 / d));
    _pinch0 = d;
    return;
  }
  cam.yaw -= dx * 0.0052 * (cam.sensitivity || 1);
  cam.pitch = Math.min(1.25, Math.max(-0.15, cam.pitch + dy * 0.004 * (cam.sensitivity || 1) * (cam.invert ? -1 : 1)));
  cam.lastDrag = performance.now();
});
const _ptrUp = (e) => { _ptrs.delete(e.pointerId); if (_ptrs.size < 2) _pinch0 = 0; };
window.addEventListener('pointerup', _ptrUp);
window.addEventListener('pointercancel', _ptrUp);
canvas.addEventListener('wheel', (e) => {
  cam.dist = Math.min(zoomMax(), Math.max(CAM_MIN, cam.dist + e.deltaY * 0.012 * Math.max(1, cam.dist / 24)));
}, { passive: true });

// vector tạm dùng lại mỗi khung hình (tránh cấp phát → GC giật)
const UP = new THREE.Vector3(0, 1, 0);
const _tgt = new THREE.Vector3(), _tgtS = new THREE.Vector3(), _des = new THREE.Vector3();
const _fwd = new THREE.Vector3(), _rgt = new THREE.Vector3(), _seat = new THREE.Vector3();
const wrapPI = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
function updateCamera(dt) {
  const v = pState.mounted; if (!cam.refresh) Object.defineProperty(cam, 'refresh', { value: updateCamera }); // NQCAM3: synchronous valid pose before a room-exit fade reveals the world
  // HFF 18/11: dưới trần/mái (khuôn viên NQ nhiều tầng — js/cam_volumes.js) hạ điểm nhìn và giữ camera DƯỚI trần.
  // Ngoài trời ceilingAt = Infinity ⇒ điểm nhìn 2,2 m, pitch tự do như cũ.
  const ci = !v && cam.occlude && fp && (cam.dist <= 40 || (fp.ceilingAt && Number.isFinite(fp.ceilingAt(pState.pos.x, pState.pos.z, pState.pos.y + 0.5, true)))) ? fp.indoor : null;   // NQCAM2: dưới trần NHÀ của khuôn viên thì zoom xa (> 40 m) vẫn chống che — camera không vọt lên trên mái (mái che ngoài trời: bay tự do như cũ)
  const ceil = ci ? fp.ceilingAt(pState.pos.x, pState.pos.z, pState.pos.y + 0.5) : Infinity;
  if (v) _tgt.copy(v.pos).setY(v.pos.y + 3);
  else _tgt.copy(pState.pos).setY(pState.pos.y + (ci ? ci.look ? ci.look(cam, ceil - pState.pos.y, dt) : ci.targetHeight(ceil - pState.pos.y) : 2.2));
  // tự vòng ra sau xe đang chạy (không giành quyền khi người chơi vừa kéo camera)
  if (v && Math.abs(v.vel) > 1.5 && performance.now() - cam.lastDrag > 1500) {
    cam.yaw += wrapPI(v.heading + Math.PI - cam.yaw) * (1 - Math.exp(-2.2 * dt));
  }
  // bám mục tiêu có trễ nhẹ (thay cho lerp vị trí camera cũ: lerp vị trí làm camera "cắt góc" xuyên tường khi xoay)
  const snapped = cam.snap;
  if (cam.snap) { _tgtS.copy(_tgt); cam.cur = cam.dist; cam.snap = false; }
  else { const y0 = _tgtS.y; _tgtS.lerp(_tgt, 1 - Math.exp(-12 * dt)); if (ci && ci.lookY && cam.pier) _tgtS.y = ci.lookY(y0, _tgtS.y, dt); }   // NQCAM2: bậc thang/bước hụt không giật điểm nhìn
  let cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  // Trần: camera ở cam.dist không cao quá (trần − 0,4 m); hạ nhanh khi vào, nâng chậm khi ra (không giật).
  if (ci) {
    cam.head = ci.headroomStep(cam.head, ci.head ? ci.head(cam, ceil, _tgtS.x, _tgtS.y, _tgtS.z) : Number.isFinite(ceil) ? Math.max(0.2, ceil - ci.CEIL_GAP - _tgtS.y) : Infinity, sp * cam.dist, dt, snapped);
    const spc = ci.cappedSin(sp, cam.head, cam.dist);
    if (spc !== sp) { sp = spc; cp = Math.sqrt(1 - sp * sp); }
  } else cam.head = Infinity;
  const ux = Math.sin(cam.yaw) * cp, uz = Math.cos(cam.yaw) * cp;
  let allow = cam.dist;
  if (cam.occlude && (cam.dist <= 40 || ci) && fp) allow = Math.min(ci ? ci.boom(cam, dt, snapped, _tgtS.x, _tgtS.y, _tgtS.z, ux, sp, uz, cam.dist) : fp.boom(_tgtS.x, _tgtS.y, _tgtS.z, ux, sp, uz, cam.dist), !v && fp.slabBoom ? Math.max(Math.min(8, cam.dist), fp.slabBoom(_tgtS.x, _tgtS.y, _tgtS.z, ux, sp, uz, cam.dist, camera.near, camera.fov, camera.aspect)) : cam.dist);
  if (allow < cam.cur) cam.cur = allow;                               // co NGAY: không bao giờ lọt vào trong nhà
  else cam.cur += (allow - cam.cur) * (1 - Math.exp(-2.5 * dt));      // nhả ra từ từ
  _des.set(_tgtS.x + ux * cam.cur, _tgtS.y + sp * cam.cur, _tgtS.z + uz * cam.cur);
  const gy = surfaceY(_des.x, _des.z, _tgtS.y - 1.5);   // W3-F: mặt cầu nâng (tham chiếu = chân người chơi)
  if (!v && cam.occlude && cam.dist <= 40 && fp && fp.slabCap) _des.y = Math.min(_des.y, fp.slabCap(_des.x, _des.z, _tgtS.y, _tgtS.x, _tgtS.z, _des.y, camera.near, camera.fov, camera.aspect));
  _des.y = Math.max(_des.y, gy + 1.2, 1.2);
  if (typeof scene !== 'undefined') cam.stairScene = scene; if (ci && !v) ci.stair?.(cam,dt,snapped,pState.pos,_tgtS,_des,camera); camera.position.copy(_des); if (typeof scene !== 'undefined' && fp?.indoor?.fade) fp.indoor.fade(scene, camera, !v && cam.occlude ? pState.pos : null); // CAMKEYS2: read published mesh faces when worker metadata has none.
  camera.lookAt(_tgtS); if (cam.hid ? !ci || cam.cur > 0.72 : ci && cam.cur < 0.6) { cam.hid = !cam.hid; if (typeof player !== 'undefined') player.group.visible = !cam.hid; }   // NQCAM2: camera sát đầu (lưng dựa tường) ⇒ ẩn nhân vật
  // D1-2/§2.9: cuối updateCamera — D1-23 (vehfx) nới FOV theo tốc độ xe; không listener nào = không đổi gì.
  gamehooks.emit('camera', camera, pState.mounted, dt);
}
camera.position.set(SPAWN.x, 10, SPAWN.z + 14);
updateCamera(1); const driveChase = HP_DRIVE2 && createChase(cam, camera, _tgtS, fp, surfaceY, gamehooks, player, scene);

// ============ Di chuyển nhân vật ============
// TỐC ĐỘ "THẬT MÀ CHƠI ĐƯỢC" (Đợt 3; trước: đi 5, chạy 11 = nước rút Olympic, xe máy 23 m/s = 83 km/h nội đô):
//  - đi 3,0 m/s (~11 km/h — đi nhanh; đi bộ thật 1,4 m/s thì băng vùng chơi Ø3,2 km mất 38 phút)
//  - chạy 7,0 m/s (~25 km/h — chạy nước rút người thường; giữ Shift/đẩy cần quá 85%)
//  - xe máy tối đa 16 m/s (~58 km/h, tăng tốc ~3,5 m/s²) — vehicles.js; giao thông 8-12 m/s — traffic.js
// Nhảy 6,5 m/s với g 26 → đỉnh 0,8 m (vượt ghế đá/bồn hoa, không bay qua mái hiên).
const WALK = 3.0, RUN = 7.0, GRAV = 26, JUMP = 6.5;

function tryMove(nx, nz) {
  if (nx < WORLD_BOUNDS.minX + 30 || nx > WORLD_BOUNDS.maxX - 30
    || nz < WORLD_BOUNDS.minZ + 30 || nz > WORLD_BOUNDS.maxZ - 30) return false;
  const s = surfaceY(nx, nz, pState.pos.y);
  if (s <= 0.32 || world.landmarkCollision && !world.landmarkCollision.canStep(pState.pos, nx, nz, s)) return false; // NQCOLLIDE3: both foot heights
  // W3-F r4 (phản biện): không BƯỚC HỤT khỏi mép mặt cầu nâng / dốc xoắn trên đất (rơi tự do 5-15 m) — bề mặt mới thấp hơn
  // bề mặt đang đứng > 1,2 m = mép cầu (thành phố phẳng LAND_H: không có bậc thật nào cao thế) → như có lan can
  if (s < surfaceY(pState.pos.x, pState.pos.z, pState.pos.y) - (typeof cam === 'undefined' ? 1.2 : cam.stairMove?.drop?.() ?? 1.2)) return false; // CAMKEYS2: keep a held stair walk on adjacent treads.
  // W3-F r5: gờ lan can giữa 2 mặt cầu nằm sát nhau (2 nhịp HVT) — collider 2D tắt trên cầu cao (onHighDeck)
  return !(world.decks && world.decks.crossesParapet(pState.pos.x, pState.pos.z, nx, nz, pState.pos.y));
}

function updatePlayerOnFoot(dt, time) {
  const f = input.forward, r = input.right; if (world.landmarkCollision?.rescue(pState.pos)) { pState.vy = 0; pState.onGround = true; } // NQCOLLIDE3: atomic, before x0/cap
  const mag = Math.min(1, Math.hypot(f, r)), moveYaw = cam.stairMove ? cam.stairMove(f, r, pState.pos, dt) : cam.yaw, moveInput = cam.stairInput || (cam.stairInput = {}); moveInput.forward = f; moveInput.right = r; moveInput.yaw = moveYaw; // CAMKEYS2: project the held input through the visible camera and local support.
  const speed = (input.run ? RUN : WALK) * mag;
  const x0 = pState.pos.x, z0 = pState.pos.z;

  if (mag > 0.05) {
    _fwd.set(-Math.sin(moveYaw), 0, -Math.cos(moveYaw)); // CAMKEYS1
    _rgt.set(-_fwd.z, 0, _fwd.x);
    const dir = _fwd.multiplyScalar(f).add(_rgt.multiplyScalar(r)).normalize();
    // bước con ≤ 0,35 m: chạy 7 m/s ở khung 50 ms = 0,35 m — không xuyên tường mỏng (collider/footprint)
    const n = Math.max(1, Math.ceil((speed * dt) / 0.35)), sdt = dt / n;
    for (let k = 0; k < n; k++) {
      const nx = pState.pos.x + dir.x * speed * sdt;
      const nz = pState.pos.z + dir.z * speed * sdt;
      if (tryMove(nx, nz)) { pState.pos.x = nx; pState.pos.z = nz; }
      else if (nx !== pState.pos.x && (!cam.stairMove?.slide || cam.stairMove.slide(dir, nx-pState.pos.x, 0)) && tryMove(nx, pState.pos.z)) pState.pos.x = nx; // CAMKEYS2
      else if (nz !== pState.pos.z && (!cam.stairMove?.slide || cam.stairMove.slide(dir, 0, nz-pState.pos.z)) && tryMove(pState.pos.x, nz)) pState.pos.z = nz; else if (!cam.stair) world.campusEdgeSlide?.(pState.pos, nx, nz, tryMove, surfaceY); // CAMKEYS2: preserve ordinary edge sliding outside volumes.
      resolveAll(pState.pos, 0.45);
    }
    pState.yaw += wrapPI(Math.atan2(dir.x, dir.z) - pState.yaw) * (1 - Math.exp(-10 * dt));
  } else resolveAll(pState.pos, 0.45);
  // XE GIAO THÔNG ĐANG CHẠY đẩy người (traffic.pushOut) — trước đây không giới hạn: xe lách/đi sát xô người đi bộ theo tốc độ
  // xe (10–15 m/s) → máy chủ thấy ĐI/CHẠY nhanh gấp đôi → CORRECT oan (riders fixer 15/10/2026: mặt cầu HVT, chạy 7 m/s bị
  // xô thành 9,6 m/1 s). Quãng dời của người đi bộ mỗi khung ≤ tốc độ chế độ (đi 3 / chạy 7 m/s, đúng như STATE báo) × 1,1:
  // bị xe đè thì chồng lên xe một chút (xe tự lách/phanh — traffic.js avoidPlayer) thay vì bị bắn đi.
  {
    const cap = (input.run && mag > 0.05 ? RUN : WALK) * dt * 1.1, dx = pState.pos.x - x0, dz = pState.pos.z - z0, d = Math.hypot(dx, dz);
    if (d > cap) { pState.pos.x = x0 + dx * cap / d; pState.pos.z = z0 + dz * cap / d; }
  }

  const rawFloor = surfaceY(pState.pos.x, pState.pos.z, pState.pos.y), gy = cam.stairMove?.floor?.(pState.pos.x, pState.pos.z, pState.pos.y, rawFloor) ?? rawFloor; // CAMKEYS2: continuous support from the existing treads.
  if (consumeJump() && pState.onGround) { pState.vy = JUMP; pState.onGround = false; }
  pState.vy -= GRAV * dt;
  let y = pState.pos.y + pState.vy * dt;
  if (y <= gy || cam.stairMove?.grounded?.(pState, gy)) { if (!pState.onGround) audio.event('player.land', pState.pos); y = gy; pState.vy = 0; pState.onGround = true; } // CAMKEYS2
  pState.pos.y = y; cam.stairMove?.finish?.(pState); // CAMKEYS2: a wall stops input instead of deflecting it across the screen.

  player.group.position.copy(pState.pos);
  player.group.rotation.y = pState.yaw;
  player.group.rotation.x = 0;
  player.group.rotation.z = 0;
  const movedSpeed = dt > 0 ? Math.hypot(pState.pos.x - x0, pState.pos.z - z0) / dt : 0;
  player.animate(dt, mag * (input.run ? 1 : 0.6), time, movedSpeed);
}

// ============ Lên / xuống phương tiện ============
// Chỗ đặt người/xe phải: trên cạn, trong vùng chơi, không trong nhà thật/địa danh, không dính collider.
// W3-F r4 (phản biện): CÓ THAM CHIẾU CAO ĐỘ ref — chỗ phải cùng tầng (mặt cầu nâng HVT/Lạc Long: groundHeight dưới nhịp chính là
// đáy sông −3 → bản cũ không xuống xe/gọi xe được trên cầu; trên dốc xoắn trên đất xuống xe = rơi xuống đất dưới gầm).
function spotY(x, z, ref) { return surfaceY(x, z, ref); }
function sameLevel(x, z, ref) { const h = spotY(x, z, ref); return h > 0.32 && Math.abs(h - ref) <= 1.2; }
function freeSpot(x, z, r = 0.45, ref = pState.pos.y) {
  if (!sameLevel(x, z, ref) || !(inPlayArea(x, z) || (cityx && cityxInBounds(x,z)))) return false;
  if (fp && fp.blocked(x, z)) return false;
  if (world.isFree && !world.isFree(x, z, r)) return false;   // WP2: va chạm đa giác fabric (nếu có)
  const p = { x, z, y: spotY(x, z, ref) };
  resolveAll(p, r);
  return Math.hypot(p.x - x, p.z - z) < 0.05;
}
function mount(v) {
  pState.mounted = v;
  v.mounted = true; if (HP_DRIVE2) { v.keySteer = v.brakeHold = 0; v.stopToLeave = false; }
  player.ride?.(v.type === 'motorbike' || v.type === 'bike', { type: v.type === 'bike' ? 'bike' : 'scooter' });
  v.mesh.traverse((o) => { o.frustumCulled = false; });   // xe đang cưỡi không được cull (nhấp nháy khi lái)
  player.sit(true);
  consumeJump();
  audio.sfx('mount');
  pState.sit = false;        // D1-2: lên xe thì bỏ tư thế ngồi ghế đá (nếu đang có)
  if (net) net.onMount(v);   // MP-2: xe dùng chung → giữ chỗ trên máy chủ (xe có người → xuống lại)
  gamehooks.emit('mount', v);   // D1-2/§2.9: module Đợt 1 (dừng cử chỉ, đổi UI…) biết đã lên xe
}
// Đường từ (x0,z0) tới (x1,z1) không cắt nhà thật/địa danh/tường fabric (chỗ tìm xa không được nằm SAU một bức tường).
function clearPath(x0, z0, x1, z1) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 0.5);
  for (let i = 1; i < n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    if (fp && fp.blocked(x, z)) return false;
    if (world.isFree && !world.isFree(x, z, 0.15)) return false;
  }
  return true;
}
// Ứng viên quanh tâm (x,z) hướng h: vòng gần cho sẵn (rings × angles), rồi xoắn ốc 16 hướng ra tới maxR.
function* spotsAround(x, z, h, rings, angles, maxR) {
  for (const d of rings) for (const a of angles) yield [x + Math.sin(h + a) * d, z + Math.cos(h + a) * d, d];
  for (let d = rings[rings.length - 1] + 0.7; d <= maxR + 1e-6; d += 0.7) {
    for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8; yield [x + Math.sin(h + a) * d, z + Math.cos(h + a) * d, d]; }
  }
}
function dismount() {
  audio.event('vehicle.dismount:stop', pState.pos);
  const v = pState.mounted;
  // 1) 2 bên hông trước (như người thật bước xuống), rồi sau/trước 1,3 → 2,6 m; 2) xoắn ốc tới 8 m (thuyền 3,2 m) —
  // chỗ trống thật (freeSpot) và đường tới đó không xuyên tường; 3) luật cũ dot3: chỉ cần trên cạn + trong vùng chơi;
  // 4) xe trên cạn: xuống ngay tại chỗ xe. KHÔNG BAO GIỜ từ chối xuống xe trên cạn (trước: kẹt trên xe kẹt = soft-lock).
  const maxR = v.land ? 8 : 3.2;
  const SIDE = [Math.PI / 2, -Math.PI / 2, Math.PI, 0];
  let spot = null;
  const ref = v.land ? v.pos.y : 2;   // thuyền: mặt đất/bến (không lên mặt cầu cao)
  for (const [nx, nz, d] of spotsAround(v.pos.x, v.pos.z, v.heading, [1.3, 1.9, 2.6], SIDE, maxR)) {
    if (freeSpot(nx, nz, 0.45, ref) && (d <= 2.6 || clearPath(v.pos.x, v.pos.z, nx, nz))) { spot = [nx, nz]; break; }
  }
  if (!spot) {
    for (const [nx, nz] of spotsAround(v.pos.x, v.pos.z, v.heading, [1.3, 1.9, 2.6], SIDE, maxR)) {
      if (sameLevel(nx, nz, ref) && (inPlayArea(nx, nz) || (cityx && cityxInBounds(nx,nz)))) { spot = [nx, nz]; break; }
    }
  }
  if (!spot && v.land && spotY(v.pos.x, v.pos.z, ref) > 0.32) spot = [v.pos.x, v.pos.z];
  if (!spot) {
    ui.toast(tx({ vi: '⚓ Hãy cập bến hoặc vào gần bờ rồi mới rời thuyền!', en: '⚓ Reach a pier or shallow shore before leaving the boat!' }));
    return false;
  }
  const [nx, nz] = spot;
  pState.mounted = null;
  v.mounted = false;
  player.ride?.(false);
  v.vel = 0;
  pState.pos.set(nx, spotY(nx, nz, ref), nz);
  pState.vy = 0;
  pState.sit = false;
  player.sit(false);
  consumeJump();                                   // Space đã bấm lúc đang lái không được thành cú nhảy
  audio.sfx('mount');
  if (net) net.onDismount(v);
  gamehooks.emit('mount', null);                   // D1-2/§2.9: đã xuống xe
  return true;
}
// MP-2: xuống xe NGAY tại chỗ (máy chủ từ chối giữ chỗ / máy chủ đặt lại vị trí) — không tìm chỗ, không bao giờ thất bại
function forceDismount() {
  const v = pState.mounted;
  if (!v) return;
  v.mounted = false; v.vel = 0;
  pState.mounted = null;
  pState.sit = false;
  player.ride?.(false);
  player.sit(false);
  if (net) net.onDismount(v);
  // D1-2/§2.9. `typeof` vì tests/net/mounted_rejoin_spawn + takeover_rejoin_snap CẮT NGUYÊN VĂN hàm này khỏi
  // main.js rồi chạy bằng new Function (không có biến module gamehooks) — hành vi cũ của hàm phải giữ nguyên.
  if (typeof gamehooks !== 'undefined') gamehooks.emit('mount', null);
}
// MP-2: đặt người chơi ở điểm máy chủ trả (WELCOME) — camera vòng ra SAU lưng (cam.yaw = yaw + π, xem updateCamera)
function placePlayer(x, z, yaw) {
  // Đặt vị trí TRƯỚC khi xuống xe: forceDismount → net.onDismount có thể gửi STATE ngay; STATE đó phải mang vị trí
  // máy chủ vừa đặt, không phải chỗ người lái cũ (NET-REJOIN-MOUNTED-FALSE-TELEPORT — phòng thủ thêm cho net.js).
  pState.pos.set(x, Math.max(spawnY(x, z), 0), z);
  pState.vy = 0; pState.onGround = true;
  if (pState.mounted) forceDismount();
  if (Number.isFinite(yaw)) { pState.yaw = yaw; cam.yaw = yaw + Math.PI; }
  cam.snap = true;
  player.group.position.copy(pState.pos);
  player.group.rotation.set(0, pState.yaw, 0);
}

// ============ Nút "Gọi xe máy" ============
let personalMoto = null;
function callMoto(fromPhone=false) {
  if (pState.mounted) { if(!fromPhone){requestDismount(pState.mounted, dismount);return {ok:false,reason:pState.mounted?.stopToLeave?'Đang phanh để xuống xe.':'Đã xuống xe.'};} return {ok:false,reason:'Bạn đang ở trên xe. Xuống xe trước khi gọi xe mới.'}; }
  if (spotY(pState.pos.x, pState.pos.z, pState.pos.y) < 0.35) {   // đang trên nước/thuyền (mặt cầu nâng = trên cạn)
    ui.toast(tx({ vi: '🏍️ Cần đứng trên bờ mới gọi được xe máy!', en: '🏍️ Stand on land to call a motorbike!' }));
    return {ok:false,reason:'Cần đứng trên bờ mới gọi được xe máy.'};
  }
  // đặt xe ngay trước mặt (rồi hai bên, sau lưng, rồi xoắn ốc tới 6 m) ở chỗ trống — không cắm xe vào tường/cột/nhà.
  // Không còn chỗ nào trống → KHÔNG gọi xe (trước: xe mọc ngay chỗ người đứng, kẹt trong collider = soft-lock).
  let spot = null;
  const px = pState.pos.x, pz = pState.pos.z;
  for (const [x, z, d] of spotsAround(px, pz, pState.yaw, [2.4, 1.6], [0, Math.PI / 2, -Math.PI / 2, Math.PI], 6)) {
    if (freeSpot(x, z, 0.8, pState.pos.y) && (d <= 2.4 || clearPath(px, pz, x, z))) { spot = [x, z]; break; }
  }
  if (!spot && freeSpot(px, pz, 0.8, pState.pos.y)) spot = [px, pz];   // chỗ đứng đủ rộng cho xe → xe hiện ngay dưới chân
  if (!spot) {
    ui.toast(tx({ vi: '🏍️ Chỗ này chật quá — ra chỗ thoáng hơn rồi gọi xe nhé!', en: '🏍️ No room for a motorbike here — step into the open and call again!' }));
    return {ok:false,reason:'Chỗ này chật quá. Ra chỗ thoáng hơn rồi gọi xe.'};
  }
  const [bx, bz] = spot;
  if (!personalMoto) {
    _vehRefOverride = pState.pos.y;   // vehicles.spawn tra cao độ qua _vehRefY → mặt cầu người đang đứng
    try { personalMoto = spawnVehicle('motorbike', bx, bz, pState.yaw); } finally { _vehRefOverride = null; }
  } else {
    personalMoto.pos.set(bx, spotY(bx, bz, pState.pos.y), bz);
    personalMoto.mesh.position.copy(personalMoto.pos);
    personalMoto.heading = pState.yaw;
    personalMoto.vel = 0;
    personalMoto.mesh.rotation.set(0, pState.yaw, 0);
  }
  if (personalMoto) {
    if (fromPhone || !input.isTouch) {
      mount(personalMoto);
      ui.toast(tx({ vi: '🏍️ Lên xe! WASD để chạy, Space bấm còi, bấm lại để xuống.', en: '🏍️ Hop on! WASD to ride, Space to honk, tap again to get off.' }));
    } else ui.toast(tx({vi:'Xe đã tới. Chạm Lên xe để đi.',en:'Your vehicle is here. Tap Mount to ride.'}));
    return {ok:true};
  }
  return {ok:false,reason:'Không tạo được xe máy ở vị trí này.'};
}
document.getElementById('btnMoto').addEventListener('click', (e) => { e.currentTarget.blur(); callMoto(); });

function updateMounted(dt, time) {
  const v = pState.mounted;
  player.sit(true);   // áp lại MỖI khung: mọi animate() lỡ chạy trước đó không làm "đứng trên yên" nữa
  if (consumeJump() && v.land) {
    audio.sfx('horn');
    const near = npcs.find(n => Math.hypot(n.data.x-pState.pos.x,n.data.z-pState.pos.z) < 14);
    if (near) audio.say({ideaId:'traffic_horn',role:near.data.voiceRole}, {x:near.data.x,z:near.data.z}, near.data.id, 1);
  }   // Space khi lái = bấm còi (không để dồn thành cú nhảy lúc xuống)
  updateVehicle(v, dt, input.forward, HP_DRIVE2 ? mountedSteer(v, dt) : input.right, time, input.touchBrake); if (v.stopToLeave && v.vel === 0) { v.stopToLeave = false; if (dismount()) return; }
  // xe cũng bị giữ trong vùng chơi (trước: chỉ kẹp pState.pos SAU khi xe đã chạy ra ngoài → xe đi tiếp, người trôi theo)
  if (clampToPlayArea(v.pos)) { v.vel *= 0.6; v.mesh.position.copy(v.pos); }
  _seat.set(v.seatX || 0, v.seatY, v.seatZ).applyAxisAngle(UP, v.heading);
  // XE V2: xe đạp — đạp chân theo giò đạp (đùi/cẳng hai bên lệch nửa vòng)
  if (v.crank) {
    const a = v.crankA || 0;
    player.legL.rotation.x = -1.05 + 0.42 * Math.sin(a); player.legR.rotation.x = -1.05 - 0.42 * Math.sin(a);
    if (player.shinL) { player.shinL.rotation.x = 1.15 + 0.4 * Math.cos(a); player.shinR.rotation.x = 1.15 - 0.4 * Math.cos(a); }
  }
  pState.pos.copy(v.pos).add(_seat);
  // D1-2/§2.9: D1-22 đã cộng `heave` vào v.pos.y → người và xe cùng nhún; KHÔNG cộng heave riêng vào mesh.
  pState.pos.y -= 0.86;   // hạ nhân vật xuống: HÔNG ngồi trên yên (gốc nhân vật ở CHÂN, hip ~0.9 local)
  player.group.position.copy(pState.pos);
  pState.yaw = v.heading;
  // D1-2/§2.9: tư thế người lái — Euler YXZ (heading Y → pitch X → lean Z). Đọc v.pitch/v.lean mà D1-22 đặt;
  // KHÔNG đọc v.mesh.rotation.x nữa (sau khi xe dùng Euler YXZ, giá trị đó không còn là pitch).
  // Xe cũ thiếu v.pitch/v.lean → 0: tư thế như hôm nay trên đường phẳng.
  player.group.rotation.order = 'YXZ';
  player.group.rotation.y = v.heading;
  // KẸP độ nghiêng: trên dốc/taluy, pitch xe có thể rất lớn → nhân vật xoay quanh gốc CHÂN
  // thành "nằm bẹp ra đất cạnh xe" (user báo). Người thật chỉ ngả theo xe một phần.
  player.group.rotation.x = Math.max(-0.3, Math.min(0.3, v.pitch ?? 0));
  player.group.rotation.z = Math.max(-0.62, Math.min(0.62, v.lean ?? 0));   // trước kẹp 0,45 → lệch khỏi xe ~10° khi xe nghiêng 0,62
  // Rotate around the seat, rather than the avatar's ground origin.
  _seat.set(v.seatX || 0, v.seatY, v.seatZ).applyQuaternion(v.mesh.quaternion).add(v.pos);
  player.group.position.copy(_seat);
  player.group.position.sub(_seat.set(0, .86, 0).applyQuaternion(player.group.quaternion));
  pState.pos.copy(player.group.position);
  if (v.type === 'motorbike' || v.type === 'bike') player.ride?.(true, {
    type: v.type === 'bike' ? 'bike' : 'scooter', steer: v.steerAngle || 0, crank: v.crankA, stopped: Math.abs(v.vel) < .12 });
}

// ============ Tư thế do module Đợt 1 đặt (D1-2/§2.9) ============
// Provider (D1-21 ghế đá…) trả { x, z, yaw, sit } — khác null thì main BỎ cập nhật đi bộ, đặt nhân vật đúng chỗ,
// player.sit(sit) và pState.sit = sit (net.js gửi MODE.SIT). Trả null lại → đi bộ như cũ. `y` là tuỳ chọn
// (không có → mặt đất dưới chân, giữ tầng cầu nâng đang đứng).
let _poseActive = false, _poseOwnY = false;
function applyPose(p) {
  _poseOwnY = Number.isFinite(p.y); const ground = footSurfaceY(p.x, p.z, Number.isFinite(p.y) ? p.y + .86 : pState.pos.y);
  const y = Number.isFinite(p.y) ? p.y : surfaceY(p.x, p.z, pState.pos.y);
  pState.pos.set(p.x, y, p.z);
  pState.vy = 0;
  pState.onGround = true;
  if (Number.isFinite(p.yaw)) { pState.yaw = p.yaw; player.group.rotation.y = p.yaw; }
  player.group.rotation.x = p.pitch || 0;
  player.group.rotation.z = p.lean || 0;
  player.group.position.copy(pState.pos);
  player.sit(!!p.sit, seatFromPose(p, ground));
  player.ride?.(!!p.riding, { passenger: true });
  pState.sit = !!p.sit;
  _poseActive = true;
}
function clearPose() {
  if (!_poseActive) return;
  _poseActive = false;
  pState.sit = false;
  player.sit(false);
  player.ride?.(false);
}

// ============ Tương tác ============
function nearestInteraction() {
  let best = null; const nearby = gameCtx ? gamehooks.interactions(pState.pos, gameCtx) : [], facing = nearby.some(it => it.kind === 'place-sign'), prefer = it => facing ? gamehooks.preferFacingInteraction(best, it, pState.pos, gameCtx) : !best || it.d < best.d; // NQTAIL1
  if (pState.mounted) {
    best = { kind: 'dismount', label: `<b>E</b> — ${t('dismount')} ${t('v' + cap(pState.mounted.type))}` };
  } else {
    for (const n of npcs) {
      if (!n.rig.group.visible || n.data.active === false) continue;
      const d = Math.hypot(pState.pos.x - n.data.x, pState.pos.z - n.data.z);
      if (d < 4 && prefer({npc:n,d})) best = { kind: 'npc', npc: n, d, label: `<b>E</b> — ${t('talkTo')} ${tx(n.data.name).split('—')[0].trim()}` };
    }
    for (const s of signs.filter(s => !s.placeSign)) { // LMSIGN1: the registry owns entrance signs
      const d = Math.hypot(pState.pos.x - s.lm.x, pState.pos.z - s.lm.z);
      if (d < 9 && prefer({lm:s.lm,d})) best = { kind: 'info', lm: s.lm, d, label: `<b>E</b> — ${t('read')}: ${tx(s.lm.name)}` };
    }
    for (const v of vehicles) {
      const d = Math.hypot(pState.pos.x - v.pos.x, pState.pos.z - v.pos.z);
      if (d < (input.isTouch ? 12 : 5) && prefer({v,d})) best = { kind: 'mount', v, d, label: `<b>E</b> — ${t('mount')} ${t('v' + cap(v.type))}` };
    }
  }
  // D1-2/§2.9: gộp mục từ provider Đợt 1 (ghế đá, …). d nhỏ nhất thắng; HOÀ thì mục sẵn có của main thắng
  // (so bằng `<`, không `<=`). Mục đang cưỡi xe không có `d` → provider không thể "cướp" nút Xuống.
  if (gameCtx) {
    for (const it of nearby) { // NQTAIL1: use the same candidates for prompt and activation.
      if (prefer(it)) best = it;
    }
  }
  return best;
}
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// Separate touch slot: a closer NPC keeps the hero while this selects the nearest
// actual vehicle. Desktop continues using nearestInteraction's original priority.
function touchVehicleAction() {
  if (pState.mounted) return {kind:'dismount'};
  let best = null, distance = 12;
  for (const v of vehicles) {
    const d = Math.hypot(pState.pos.x-v.pos.x,pState.pos.z-v.pos.z);
    if (d < distance) { distance = d; best = v; }
  }
  return best ? {kind:'mount',v:best} : null;
}
function handleInteract(vehicleOnly = false) {
  if (gameCtx.interior?.active || gameCtx.home?.active) return;
  if (isMinigameOpen()) return;
  if (ui.isDialogueOpen()) { ui.advanceDialogue(); return; }
  if (ui.isInfoOpen() || ui.isHelpOpen()) { ui.closeTopModal(); return; }   // E cũng đóng bảng Hướng dẫn
  const act = vehicleOnly && input.isTouch ? touchVehicleAction() : nearestInteraction();
  if (!act) return;
  // D1-2/§2.9: mục đến từ provider Đợt 1 thì chạy run(ctx); lỗi của nó không làm hỏng vòng lặp chính.
  if (typeof act.run === 'function') {
    try { act.run(gameCtx); } catch (err) { console.warn('[interact] mục tương tác Đợt 1 lỗi:', err); }
    return;
  }
  if (act.kind === 'dismount') requestDismount(pState.mounted, dismount);
  else if (act.kind === 'mount') mount(act.v);
  else if (act.kind === 'info') { ui.showInfo(act.lm); quests.discoverLandmark(act.lm); gamehooks.emit('questBoard', act.lm); }
  else if (act.kind === 'npc') {
    try { const key='hp3d.phone.met.v1',seen=JSON.parse(localStorage.getItem(key)||'[]');if(!seen.includes(act.npc.data.id)){seen.push(act.npc.data.id);localStorage.setItem(key,JSON.stringify(seen.slice(-80)));} } catch {}
    gamehooks.emit('questTalk', act.npc.data);
    ui.startDialogue(act.npc, (npc) => {
      if (npc.data.action === 'minigame' && !quests.quests.food) openMinigame(() => {});
    });
  }
}

// MP-2: nối mạng vào game (người chơi khác, CORRECT, STATE, ngày/đêm chung). vehicles lúc này = xe DÙNG CHUNG của thế
// giới (vehicleRef = chỉ số + 1, giống nhau mọi máy); xe máy gọi riêng thêm sau → vehicleRef 0.
if (net) net.attach({ scene, world, camera, pState, player, vehicles, dayNight, surfaceY, place: placePlayer,
  dismountNow: () => { if (!dismount()) forceDismount(); } });

// ============ Đợt 1: móc trò chơi (D1-2/§2.9) ============
// MỘT ctx tạo một lần, truyền cho mọi lần gọi. `place` = placePlayer (dịch chuyển người chơi chính thức của main).
const gameCtx = {
  scene, camera, renderer, pState, player, vehicles, world, surfaceY, input, ui, net, weather, dayNight, cam, npc4,
  openFoodMinigame:openMinigame, completeFood:quests.completeFood,
  dismountNow: () => { if (!dismount()) forceDismount(); },
  vehicleApi: {
    cosmetic: cosmeticVehicle, remove: removeVehicle,
    spawnApproved(type) {
      const p=pState.pos,r=type==='car'?2:.8;
      for(const [x,z] of spotsAround(p.x,p.z,pState.yaw,[3.5,2.5],[0,Math.PI/2,-Math.PI/2,Math.PI],7)) {
        if(!freeSpot(x,z,r,p.y)||!clearPath(p.x,p.z,x,z))continue;
        _vehRefOverride=p.y;
        try{return spawnVehicle(type,x,z,pState.yaw);}finally{_vehRefOverride=null;}
      }
      ui.toast(tx({vi:'Ra chỗ thoáng trên bờ để lấy xe nhé.',en:'Step onto open land to get your vehicle.'}));
      return null;
    },
  },
  signs, npcs, questEntries, returning: _hadProgress, quest3Content, releaseKeys, story30: true,
  place: placePlayer, audio, tier: TIER, isTouch: () => input.isTouch, callMoto: () => callMoto(true), touchVehicleAction,
};
initPhone({ game: gameCtx, keys: releaseKeys }); installPlaceSigns(gameCtx, { radius: PLAY_RADIUS, onDiscover: quests.discoverLandmark, ground: footSurfaceY }); // LMSIGN1
initTourCamera({ cine, camera, renderer, scene, tier: TIER, releaseKeys, account: () => net?.hudIdentity().playerId || 'device' });
installTourStamps(gameCtx);
installPhoneApps();
registerWallet(registerPhoneApp);
registerQuanPhone(registerPhoneApp);
if (v2Requested(location.search)) import('./v2/registry.js').then(async m => {
  m.init(gameCtx); gameCtx.v2=m; await installPhoneApps(m); const [{ACTION,CAPS},{v2Online}]=await Promise.all([import('./shared/protocol.js'),import('./v2/net_binding.js')]); const advertise=()=>m.getV2Enabled()&&net?.social.action(ACTION.CAPS,0,CAPS.SOCIAL1|CAPS.SNAP2|CAPS.CHANNELS|CAPS.RIDE|(QUEST3_ON?CAPS.QUEST3:0)|(v2Online(gameCtx)?CAPS.V2:0)); net?.social.on('enabled',advertise); if(net?.social.enabled())advertise();
}).catch(e => console.warn('[v2] init failed', e));
registerTalentPhone(registerPhoneApp,{chapterTitles:Object.fromEntries((quest3Content?.main?.quests||[]).filter(q=>/^story\.[1-6]\.3$/.test(q.id)).map(q=>[Number(q.id.split('.')[1]),q.title])),soloCatalog:{apiVersion:1,catalogVersion:'talent-1',nodes:[...nodesA,...nodesB],branches:talentBranchDefinitions,roles:TALENT_BRANCHES.map(id=>({id,title:talentRoleTitles[id]}))}});
registerPhoneApp({id:'groups',title:{vi:'Nhóm chuyến đi',en:'Journey groups'},icon:'group-route',order:9,solo:false,mount(host,ctx){
  host.replaceChildren();
  mountGroupView(host,{lang:ctx.lang,solo:ctx.solo,sendIntent:(kind,payload)=>ctx.net?.group?.send?.(kind,payload) ?? Promise.resolve({ok:false,code:'service_unavailable'})});
}});
initQuanWorld(gameCtx);
registerMessages(registerPhoneApp, gameCtx);
registerClubPhone(registerPhoneApp);
initLife2(gameCtx);
initInteriors(gameCtx);
import('./nq/flag.js').then(f => f.nqEnabled(location.search) ? import('./nq/index.js') : null).then(m => m?.installNq(gameCtx)).catch(e => console.warn('[nq2011]', e));
initHome(gameCtx);
gameCtx.clubVoice={join:result=>net?.voice?.joinClub(result)};
// Thế giới đã dựng xong: cho module Đợt 1 khởi tạo, RỒI phát 'worldReady' (một lần). js/dot1.js bọc try/catch
// riêng từng module nên một module lỗi không chặn module khác.
initDot1(gameCtx);
initDot2(gameCtx);   // Đợt 2 (D2-2/§2.11): module khung Đợt 2 nhận ctx đầy đủ khi thế giới xong
if (net?.online) initDemoFeedback(gameCtx);
else if (net) {
  // Registration/join completes after the world loads. Keep online feedback available then.
  const off = gamehooks.on('frame', () => {
    if (net.online) { off(); initDemoFeedback(gameCtx); }
  });
}
initDevicePhone({ pState, releaseKeys });
initLife(gameCtx);
initDiscover(gameCtx);
initEconomy(gameCtx);
initClubs(gameCtx);
// Keep the title screen up until the first actor template (including the saved
// N2 outfit) has settled.  The rig is hidden while this promise is pending, so
// a slow/cache-miss start can only show the Meshy actor or its locked fallback.
await waitForPlayerMeshy();
gamehooks.emit('worldReady', gameCtx);
let quest3UI = null;
let quest3Go;
const quest3Ready = new Promise(resolve => { quest3Go = resolve; }).then(() => import('./dot3q.js')).then(m => m.init(gameCtx)).then(controller => {
  quest3UI = controller;
  gameCtx.questPhoneData = () => controller.phoneSnapshot?.();
  if (started) controller.start();
}).catch(error => { console.warn('[quest3 init]', error); ui.toast(tx({ vi: 'Nhiệm vụ tạm nghỉ', en: 'Quests temporarily unavailable' })); });

// ============ Vòng lặp chính ============
const clock = new THREE.Timer(); let clockStarted = false;
let time = 0, clockUITimer = 0, minimapTimer = 1, interactTimer = 1, shadowTimer = 0;
// bóng đổ render theo nhịp riêng (xem cuối animate) — tắt autoUpdate mỗi khung
if (renderer.shadowMap.enabled) renderer.shadowMap.autoUpdate = false;
let started = false, starting = false;
// ============ Đợt 2 (D2-2/§2.11): vị trí cuối của CHÍNH người chơi trên MÁY NÀY ============
// hp3d.lastPos = {x, z, t}: làm tròn 1 m, CHỈ nằm trong localStorage của máy họ — KHÔNG gửi đi đâu (D2-13 đọc để
// nạp trước quanh điểm vào). Chỉ ghi SAU khi đã vào thế giới: toạ độ điểm chờ trên màn tiêu đề không bao giờ được ghi.
// localStorage hỏng/bị chặn/hết chỗ → bỏ qua im lặng (không làm hỏng vòng lặp chính).
let lastPosAt = 0;
function saveLastPos() {
  if (!started) return;
  try {
    const p = pState.mounted ? pState.mounted.pos : pState.pos;
    const x = Math.round(p.x), z = Math.round(p.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    localStorage.setItem('hp3d.lastPos', JSON.stringify({ x, z, t: Date.now() }));
  } catch (e) { /* localStorage hỏng/đầy: bỏ qua im lặng */ }
}
window.addEventListener('pagehide', saveLastPos); window.addEventListener('pagehide', () => _sharp.visible(false)); document.addEventListener('visibilitychange', () => _sharp.visible(!document.hidden));
// AUTO-QUALITY ĐA-BƯỚC + LIÊN TỤC (sửa 2026-09-05 theo kiểm toán):
//  - đo bằng ĐỒNG HỒ THẬT (giờ-game bị kẹp dt 0.05 → khung 300 ms từng chỉ đếm là 50 ms, fps ảo cao);
//  - ngưỡng so với NHỊP GIỚI HẠN thay vì 24/50 cố định — dưới trần 30 fps
//    của điện thoại, ngưỡng "≥50 mới nâng" khiến việc nâng độ phân giải KHÔNG BAO GIỜ xảy ra;
//  - bước hạ 1 KHÔNG được TĂNG pixelRatio (bug cũ: máy LITE đang 1.0 bị "hạ" lên 1.2 = +44% pixel);
//  - bỏ qua cửa sổ đo khi còn đang tải/hiện model (khựng streaming từng làm máy mạnh bị hạ cấp oan).
// FIX cũ vẫn giữ: đổi pixelRatio phải đổi CẢ composer (EffectComposer giữ _pixelRatio riêng).
let _fpsN = 0, _fpsT0 = 0, _qStep = 0, _qChecks = 0;
const _DPR = Math.min(window.devicePixelRatio || 1, TIER >= 3 ? 2 : 1.5);
let REFRESH_HZ = 60;
{ // ước lượng tần số màn hình: khoảng cách RAF NHỎ NHẤT trong 90 tick đầu ≈ 1 chu kỳ vsync
  let n = 0, minGap = 1e9, last = 0;
  const probe = (ts) => {
    if (last) minGap = Math.min(minGap, ts - last);
    last = ts;
    if (++n < 90) requestAnimationFrame(probe);
    else { REFRESH_HZ = minGap < 7.5 ? 144 : minGap < 9.5 ? 120 : minGap < 12 ? 90 : 60; updateFrameCap(); }
  };
  requestAnimationFrame(probe);
}
function setPR(v) {
  if (_gfx.core) return _gfx.resize();
  renderer.setPixelRatio(v);
  if (composer) { composer.setPixelRatio(v); resizePost(); }
}
// Bóng: hệ số giãn nhịp làm mới (autoQuality nấc 2) — thay cho tắt castShadow (đổi program key = biên dịch lại MỌI
// shader, khựng vài giây, kiểm toán §3 #39). Không bao giờ bật/tắt castShadow lúc chạy.
let _shadowSlow = 1;
// QA tất định: trình duyệt tự động hoá (navigator.webdriver — playwright/puppeteer) hoặc ?aq=0 → KHÔNG hạ cấp giữa chừng
// (máy chạy nhiều agent song song làm fps dao động → AO/bloom/bóng bị tắt ngẫu nhiên giữa các ảnh so sánh).
const AQ_OFF = navigator.webdriver === true || params.get('aq') === '0';
function autoQuality() {
  if (AQ_OFF) return;
  const now = performance.now();
  if (assetsBusy()) { _fpsT0 = 0; return; }   // đang tải/hiện model: không đo
  if (!_fpsT0) { _fpsT0 = now; _fpsN = 0; return; }
  _fpsN++;
  const win = (_qChecks < 3 && !_qPending) ? 2000 : 4000;   // cửa sổ so sánh sau một bước hạ: 4 s (bớt nhiễu)
  if (now - _fpsT0 < win) return;
  const fps = _fpsN * 1000 / (now - _fpsT0);
  _fpsT0 = now; _fpsN = 0; _qChecks++;
  // Mục tiêu TUYỆT ĐỐI tối đa 60 fps: màn 120/144 Hz từng bị coi là "chậm" ở 80 fps rồi hạ cấp oan (§3 #39).
  const target = Math.min(REFRESH_HZ, currentFrameCap());
  // MÁY NGHẼN CPU (đo 2026-09-05 trên Radeon 890M: tắt bóng + bloom + hạ PR đều không đổi fps): hạ cấp chỉ
  // mất đẹp mà không mượt hơn → mỗi bước hạ phải CHỨNG MINH tăng ≥20% fps ở cửa sổ 4 s sau (nhiễu fps khi
  // di chuyển ±10%), không thì HOÀN TÁC và khoá không hạ tiếp (trừ khi fps tụt dưới 30% nhịp màn = quá tải thật).
  if (_qPending && !_qLocked) {
    if (fps < _qPending.fps * 1.2) { _qPending.undo(); _qStep--; _qLocked = true; }
    _qPending = null;
  }
  if (fps < target * 0.7 && _qStep < 3 && (!_qLocked || fps < target * 0.3)) {
    _qStep++;
    const prevPR = renderer.getPixelRatio();
    const sm = dayNight.sun.shadow;
    // đổi cỡ map → map = null tới lần vẽ bóng kế tiếp; khung nào vẽ với map null thì shader đọc texture rỗng = TOÀN BỘ
    // hộp bóng chìm trong bóng (bug cũ, thấy rõ khi autoQuality hạ cấp lúc máy bận) → ép vẽ bóng ngay khung sau.
    const setMap = (n) => { if (sm.mapSize.x !== n) { sm.mapSize.set(n, n); if (sm.map) { sm.map.dispose(); sm.map = null; } renderer.shadowMap.needsUpdate = true; } };
    if (_qStep === 1) {
      // NẤC 1 (GPU): AO + bloom tắt, PR ≤ 1.2, bóng 2048→1024 (shadow pass nhẹ 4 lần)
      const aoWas = scenePass ? scenePass.aoEnabled : false, smWas = sm.mapSize.x;
      if (scenePass) scenePass.aoEnabled = false;
      _bloomOK = false;
      setPR(Math.max(1, Math.min(prevPR, 1.2)));   // chỉ HẠ, không bao giờ tăng
      setMap(Math.min(smWas, 1024));
      _qPending = { fps, undo: () => { if (scenePass) scenePass.aoEnabled = aoWas; _bloomOK = true; setPR(prevPR); setMap(smWas); } };
    }
    else if (_qStep === 2) {
      // NẤC 2: bóng 512 + làm mới thưa ×2.5, PR 1 — KHÔNG tắt castShadow (biên dịch lại mọi shader)
      const smWas = sm.mapSize.x;
      setMap(512); _shadowSlow = 2.5; setPR(1);
      _qPending = { fps, undo: () => { setMap(smWas); _shadowSlow = 1; setPR(prevPR); renderer.shadowMap.needsUpdate = true; } };
    }
    else if (GRAPHICS.view === 'auto') enableNearView(); // NẤC 3 chỉ áp dụng khi người chơi để tự động
  } else if (fps >= target * 0.9 && _qStep === 0 && renderer.getPixelRatio() < _DPR) {
    setPR(Math.min(_DPR, renderer.getPixelRatio() + 0.25));   // máy mạnh: nâng từng nấc tới full độ phân giải
  }
}
let _qPending = null, _qLocked = false;

// NẤC CHẤT LƯỢNG 3 (máy rất yếu): sương mù co về 1300m + ẨN các tile thế giới ngoài 1450m
// quanh người chơi (tile 450m đã tách sẵn — chỉ bật/tắt visible, không đổi nội dung).
let _ctxLost = false;
// Lịch theo timestamp RAF: trên màn 90/144 Hz, mức 60 fps phải đạt trung bình 60, không bị chia nguyên còn 45/48.
let FRAME_CAP = 60; const currentFrameCap = () => drivingFrameCap(FRAME_CAP, IS_MOBILE, pState.mounted, GRAPHICS);
const _frameState = { lastTs: null, credit: 0 };
function updateFrameCap() {
  FRAME_CAP = _gfx.core ? _gfx.frameCap(GRAPHICS, REFRESH_HZ) : GRAPHICS.battery || GRAPHICS.fps === '30' || (GRAPHICS.fps === 'auto' && IS_MOBILE) ? 30 : 60;
  _frameState.lastTs = null;
  _frameState.credit = 0;
}
updateFrameCap();
// A11Y: người bật "giảm chuyển động" của hệ điều hành (say chuyển động/tiền đình) → tắt lắc camera,
// cánh hoa bay chậm lại.
const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let _nearTiles = null, _nearCullLast = 0, _nearOverview = false;
let _instScanAt = -9999;
function enableNearView() {
  dayNight.setNearView(true);                 // sương exp2 dày ×1.6 (1300 m ≈ 91%) — CÙNG kiểu sương, không biên dịch lại
  camera.far = 1650; camera.updateProjectionMatrix();
  _nearTiles = [];
  scene.traverse((o) => {
    if (!o.isMesh || !/_-?\d+,-?\d+$/.test(o.name)) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const c = o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
    // BÁN KÍNH THẬT của ô: dùng khoảng cách tới MÉP ô, không tới tâm — ô 450m mà đo tới tâm thì
    // đứng ngay rìa ô cũng bị coi là "xa 225m" → ẩn nhầm phần ngay trước mặt.
    _nearTiles.push([o, c.x, c.z, o.geometry.boundingSphere.radius]);
  });
}
function updateNearCull() {
  if (!_nearTiles) return;
  // nhịp theo ĐỒNG HỒ THẬT (không dùng dt game — dt bị clamp 0.05 nên máy càng yếu giờ-game càng
  // trôi chậm, mà máy yếu chính là nơi cần cull chạy đều)
  const _now = performance.now();
  const viewCamera = (window.__hp && window.__hp._aerialCam) || camera;
  const overview = (D13_HORIZON || horizonCity.ready) && (viewCamera.isOrthographicCamera
    || viewCamera.position.y - groundHeightNoDeck(viewCamera.position.x, viewCamera.position.z) > 80);
  if (overview === _nearOverview && _now - _nearCullLast < 500) return;
  _nearOverview = overview;
  _nearCullLast = _now;
  const px = pState.pos.x, pz = pState.pos.z, R = overview ? Infinity : 1450;
  for (let i = 0; i < _nearTiles.length; i++) {
    const t3 = _nearTiles[i];
    const d = Math.hypot(t3[1] - px, t3[2] - pz) - (t3[3] || 0);   // khoảng cách tới MÉP ô
    t3[0].visible = d < R;
  }
}

// GIAI ĐOẠN TRUNG TÂM: không cho đi quá mép thế giới (ngoài BUILD_RADIUS không có gì —
// tile/mesh đã bị cắt lúc build). Trượt dọc "tường tròn" + nhắc nhẹ (chống spam 5s).
// (PLAY_RADIUS/inPlayArea khai báo ở đầu phần khởi động — NPC/xe/nhiệm vụ lọc theo nó.) Trả true nếu đã kẹp.
let _edgeToastAt = -9;
function clampToPlayArea(pos) {
  const r = Math.hypot(pos.x, pos.z);
  if (BUILD_RADIUS_REDUCED) return clampReducedPlayArea(pos, r);   // chỉ iOS (js/build_radius.js) — PC/Android không qua đây
  if (r <= PLAY_RADIUS) return false;
  if (cityx && cityxInBounds(pos.x,pos.z)) return false;
  if (cityx) {
    const b=CITYX_BOUNDS,x=Math.max(b.minX+2,Math.min(b.maxX-2,pos.x)),z=Math.max(b.minZ+2,Math.min(b.maxZ-2,pos.z));
    if(Math.hypot(x-pos.x,z-pos.z)<r-PLAY_RADIUS){pos.x=x;pos.z=z;return true;}
  }
  const s = PLAY_RADIUS / r;
  pos.x *= s; pos.z *= s;
  if (time - _edgeToastAt > 5) {
    _edgeToastAt = time;
    ui.toast(tx({ vi: '🚧 Hết ranh giới bản đồ giai đoạn này — quay lại trung tâm nhé!', en: '🚧 Edge of the map for this stage — head back downtown!' }));
  }
  return true;
}
// iOS (BUILD_RADIUS_REDUCED): thế giới chỉ dựng trong BUILD_RADIUS nhỏ hơn, nhưng MÁY CHỦ vẫn dùng đĩa 1588 m chung
// (js/shared/constants.js) nên có thể ĐẶT người chơi ngoài vùng đã dựng (vị trí lưu từ PC, điểm xuất phát xa, #khu,
// CORRECT). Kéo tức thì về mép = nhảy hàng trăm mét ⇒ máy chủ cờ TELEPORT ⇒ CORRECT ngược ra ⇒ vòng lặp mãi.
// Nên khi ONLINE: chỗ máy chủ vừa đặt (nhảy > 8 m) ngoài mép thành giới hạn tạm — cho đứng đó và đi VÀO, cấm đi xa
// thêm; giới hạn co dần theo bước vào trong tới mép thật. Solo: kẹp thẳng về mép như PC (vị trí do chính máy chọn).
let _iosAllowR = 0, _iosPrevR = 0;
function clampReducedPlayArea(pos, r) {
  let limit = PLAY_RADIUS;
  if (net && net.online) {
    if (r > PLAY_RADIUS && Math.abs(r - _iosPrevR) > 8) _iosAllowR = r;
    _iosAllowR = Math.min(_iosAllowR, Math.max(r, PLAY_RADIUS));
    limit = Math.max(PLAY_RADIUS, _iosAllowR);
  }
  let clamped = false;
  if (r > limit) { const s = limit / r; pos.x *= s; pos.z *= s; clamped = true; }
  _iosPrevR = Math.min(r, limit);
  if (r > PLAY_RADIUS && time - _edgeToastAt > 5) {
    _edgeToastAt = time;
    ui.toast(tx({ vi: '🚧 Khu này chưa mở trên máy iOS — quay về phía trung tâm nhé!', en: '🚧 This area is not open on iOS yet — head back downtown!' }));
  }
  return clamped;
}

// MÁY YẾU (TIER ≤ 1): vào chế độ tiết kiệm ngay, không đợi đo FPS. Sương gần (nấc 3) chỉ cho TIER 0 và
// điện thoại; desktop yếu (TIER 1) dùng mức trung gian để không thành "hộp sương 1,3 km".
if (TIER <= 1) {
  _qStep = 1;
  _bloomOK = false;
  _sharp.bind(setPR, performance.now());   // GFX-P2: 1,0 như cũ khi đường nét tắt; điện thoại TIER 1: pixel ratio theo js/sharp.js
  if (TIER === 0 || IS_MOBILE) enableNearView();
  else { camera.far = 2600; camera.updateProjectionMatrix(); }   // sương exp2 chung: 2600 m đã 99%
} const _blob = blobShadowsWanted({ tier: TIER, params }) ? createBlobShadows({ THREE, material: kitShadowMaterial(), scene, items: blobItems({ trees: treeSystem()?.recs, kits: treeSystem()?.kits, cars: world.props?.parkedCars, stalls: world.props?.stalls, roadY: 2 + ROAD_TOP, surfaceY: footSurfaceY }) }) : null;   // GFX-P2: bóng tiếp đất tĩnh (cây, ô tô đỗ, sạp) cho TIER 1 không shadow map — 1 lượt vẽ; roadY = LAND_H + ROAD_TOP như props.js
// HOTFIX ĐIỆN THOẠI 18/11: TIER ≤ 1 trả VRAM của geometry/texture ở xa > 600 m và không vẽ ≥ 30 s (js/gfx/gpu_evict.js;
// three tự upload lại khi quay lại). TIER 2/3: createGpuEvictor trả null — PC không đổi.
const _gpuEvict = createGpuEvictor({ scene, camera, tier: TIER, paused: () => !!(window.__hp && window.__hp._aerialCam) });
function applyGraphicsSettings() {
  renderer.shadowMap.enabled = !WEAK_GPU && GRAPHICS.shadows;
  const wantNear = GRAPHICS.view === 'near' || (GRAPHICS.view === 'auto' && (GRAPHICS.battery || (TIER <= 1 && (TIER === 0 || IS_MOBILE))));
  if (wantNear) enableNearView();
  else {
    dayNight.setNearView(false);
    camera.far = GRAPHICS.view === 'far' ? 6000 : GRAPHICS.view === 'auto' && TIER <= 1 ? 2600 : 3200;
    camera.updateProjectionMatrix();
    if (_nearTiles) { for (const tile of _nearTiles) tile[0].visible = true; _nearTiles = null; }
  }
  traffic.setWalkDensity?.((GRAPHICS.npc === 'low' ? 0.5 : GRAPHICS.npc === 'high' ? 1.5 : 1) * (TIER <= 1 ? 0.5 : 1));   // 18/11 chủ dự án: điện thoại bớt một nửa người đi đường (NPC nền), giữ đủ người chơi thật
  weather.setVisualEffects?.(GRAPHICS.weather && !GRAPHICS.battery);
  updateFrameCap(); _sharp.setBattery(GRAPHICS.battery);
}
applyGraphicsSettings();
window.addEventListener('hp-graphics-change', (event) => { Object.assign(GRAPHICS, event.detail); applyGraphicsSettings(); });

function animate(ts) {
  requestAnimationFrame(animate);
  if (_ctxLost) return;                       // GPU đang mất ngữ cảnh: vẽ lúc này chỉ gây lỗi tràn console
  if (!frameDue(_frameState, ts ?? performance.now(), currentFrameCap(), REFRESH_HZ)) return;
  _gfx.frameBegin(ts);
  gfxPerfFrameBegin(ts);
  pumpAssetUploads(started ? 0 : 32);         // hiện model GLB đã tải: 1 texture/khung (chưa Bắt đầu: ngân sách 32 ms/khung — W2-F)
  if (!clockStarted) { clock.reset(); clockStarted = true; }
  clock.update();
  const rawDt = Math.min(clock.getDelta(), 0.25);
  const dt = Math.min(rawDt, 0.05);
  if (gameCtx.interior?.active || gameCtx.home?.active) {
    net?.preFrame(dt, true);
    net?.frame(dt, camera.position);
    cityx?.hideLabel?.();
    audio.updateAudio(dt, { position:pState.pos });
    if (consumeEscape()) gameCtx.interior?.active ? gameCtx.interior.leave() : gameCtx.home.leave();
    gameCtx.interior?.active ? gameCtx.interior.render(renderer) : gameCtx.home.render(renderer);
    return;
  }
  trafficClockMs = net?.weatherClock?.()?.now ?? Date.now();
  if (!perfStatic) time += dt;

  if (started) {
    const modal = ui.isAnyModalOpen() || !!gameCtx.photoMode;

    if (consumeEscape()) { if (!ui.closeTopModal() && cine.active) cine.stop(); }   // Esc: đóng bảng trên cùng
    const interact = consumeInteract(true);
    if (interact && !cine.active && !gameCtx.photoMode) handleInteract(interact === 'vehicle');   // free-cam đạo diễn dùng E để bay lên — không tương tác
    if (modal || cine.active) consumeJump();   // Space bấm lúc mở bảng/đạo diễn không được "để dành" thành cú nhảy

    if (cine.active) {
      // CHẾ ĐỘ ĐẠO DIỄN: không điều khiển nhân vật, camera do cinematic lo
    } else {
      // D1-2/§2.9: provider tư thế (ghế đá…) khác null → BỎ cập nhật đi bộ, đặt nhân vật đúng chỗ, giữ tư thế.
      const pv = pState.mounted ? null : gamehooks.pose(gameCtx);
      if (pv) {
        applyPose(pv);
      } else {
        clearPose();
        // Scripted ride keeps the validated pickup stationary. Hidden traffic still
        // has colliders; running on-foot physics here would push the hidden player
        // outside the server's protected heartbeat radius and stale the receipt.
        if (!modal && !gameCtx.tutorialRide) {
          if (pState.mounted) updateMounted(dt, time);
          else updatePlayerOnFoot(dt, time);
        } else if (!pState.mounted) {
          player.animate(dt, 0, time);   // mở modal khi đang cưỡi → GIỮ tư thế ngồi (không animate lại)
        }
      }
    }
    clampToPlayArea(pState.pos);     // GIAI ĐOẠN TRUNG TÂM: tường vô hình tại mép thế giới
    if (net) {                       // MP-2: CORRECT của máy chủ (kéo mượt / nhảy) + STATE 15 Hz đi / 2 Hz đứng
      net.preFrame(dt);
      if (!pState.mounted) player.group.position.copy(pState.pos);
    }
    syncPlayerFeet();
    player.setPhone(!!pState.phoneOpen);
    player.tickN1(dt);
    updatePlayerShadow(dt);

    if (!modal && !cine.active) {
      // 10Hz là đủ cho prompt tương tác (trước: quét mọi ứng viên + dựng chuỗi label 60 lần/s)
      interactTimer += dt;
      if (interactTimer > 0.1) {
        interactTimer = 0;
        const act = nearestInteraction();
        gamehooks.emit('prompt', act);   // D1-2/§2.9: nút ngữ cảnh cảm ứng (D1-14) đổi nhãn theo mục này
        // Mục của provider phải có label; thiếu (provider lỗi) thì hiện chuỗi rỗng — không làm hỏng khung hình.
        const label = act && typeof act.label === 'string' ? act.label : '';
        const showPrompt=act&&(act.kind!=='dismount'||Math.abs(pState.mounted?.vel||0)*3.6<3);
        ui.setPrompt(showPrompt ? (input.isTouch ? label.replace('<b>E</b>', '✦') : label) : null);
      }
    } else {
      gamehooks.emit('prompt', null);   // D1-2/§2.9: không có mục nào (bảng mở / đạo diễn)
      ui.setPrompt(null);
    }

    // nhặt hoa phượng (lưu theo CHỈ SỐ bông — tải lại không nhặt lại được, đếm không vượt mục tiêu)
    for (let i = 0; i < world.flowerPickups.length; i++) {
      const p = world.flowerPickups[i];
      if (!p.visible) continue;
      if (Math.hypot(pState.pos.x - p.position.x, pState.pos.z - p.position.z) < 2.4
          && Math.abs(pState.pos.y - p.position.y) < 3.5) {
        p.visible = false;
        quests.pickFlower(i);
      }
    }
    // khám phá địa danh khi tới gần
    for (const s of signs) {
      if (Math.hypot(pState.pos.x - s.lm.x, pState.pos.z - s.lm.z) < 18) {
        quests.discoverLandmark(s.lm);
      }
    }

    const sceneDt = perfStatic ? 0 : dt;
    updateNPCs(sceneDt, time, pState.pos, dayNight.hours, !npc4?.isEnabled());
    if (npc4?.isEnabled()) {
      try { npc4.update(sceneDt, time, pState.pos, dayNight.hours, camera, ui.isDialogueOpen()); }
      catch (error) { console.warn('[npc4] visual update failed; retaining the active NPC4 session', error); npc4.reportFault?.(error); }
    }
    for (const fn of world.updaters) fn(sceneDt, time);
    for (const v of vehicles) {
      if (!v.mounted && !v.land) updateVehicle(v, sceneDt, 0, 0, time);
    }

    const trafficView = gameCtx.photoMode?.camera || window.__hp?._aerialCam || camera;
    if (npc4?.isEnabled()) {
      try { npc4.prepareRiders(traffic.agents, trafficView); }
      catch (error) { console.warn('[npc4] rider preparation failed; retaining the active NPC4 session', error); npc4.reportFault?.(error); }
    }
    const tStat = traffic.update(sceneDt, time, pState.pos, trafficView.position, trafficView, rawDt, HP_DRIVE2 ? pState.mounted : null);   // LOD/recovery follow the camera actually rendered.
    if (npc4?.isEnabled()) {
      try { npc4.updateTrafficWalkers(traffic.agents, trafficView, sceneDt, time, pState.pos); }
      catch (error) { console.warn('[npc4] walker rendering failed; retaining the active NPC4 session', error); npc4.reportFault?.(error); }
    }
    if (npc4?.isEnabled()) {
      try { npc4.updateRiders(traffic.agents, trafficView, sceneDt, pState.pos); }
      catch (error) { console.warn('[npc4] rider rendering failed; retaining the active NPC4 session', error); npc4.reportFault?.(error); }
    }
    if (window.__hp && window.__hp._aerialCam) { /* chế độ vệ tinh: giữ camera top-down, không cập nhật */ }
    else if (cine.active) cine.update(dt); else if (driveChase && pState.mounted) driveChase.update(pState.mounted, dt, performance.now()); else updateCamera(dt);   // đạo diễn lo camera khi bật
    if (net) net.frame(dt, camera.position);   // MP-2: người chơi khác (nội suy) + ngày/đêm chung + trạng thái HUD
    const weatherState = weather.update();
    weather.visuals(camera);
    const sky = dayNight.update(sceneDt, pState.pos, camera);   // camera: hộp bóng bám hướng nhìn
    _gfx.look(sky, weatherState);
    world.lechanLighting?.update(sky.night, weatherState?.precipitation || 0);
    traffic.setNight(sky.night);   // đèn xe máy/ô tô tự sáng về đêm
    npc4?.setNight?.(sky.night);   // xa cùng tông ngày/đêm với xe và cảnh
    // bloom CHỈ chạy khi trời tối (đèn phố/cửa sổ) — ban ngày tắt hẳn pass (tiết kiệm GPU; vùng sáng ban ngày đã do
    // tone mapping ACES xử lý, bloom ngày làm mặt tường nắng loé "mơ màng").
    // Ngưỡng bloom tính trên giá trị TRƯỚC phơi sáng (FinalPass nhân sau) → chia theo phơi sáng để "chỉ đèn mới loé"
    // đúng cả khi mắt thích nghi đêm (phơi sáng tới ×4, daynight LIGHT.maxGain). GFX-N1: ngưỡng 1,06 → 0,87, cường độ 0,6 → 0,81 (0,76: chân dung Nhà hát loá mất mặt)
    if (bloomPass) {
      bloomPass.enabled = _bloomOK && sky.night > 0.04;
      bloomPass.strength = sky.night * 0.81;
      bloomPass.threshold = 0.87 / renderer.toneMappingExposure;
    }

    // cánh phượng rơi dưới tán cây phượng ĐANG NỞ gần nhất (js/trees.js qua world.treeBloomNear — Đợt 3 WP4;
    // trước: tâm cố định lệch từ thời bản đồ 1:10 nên lúc spawn không có). A11Y: "giảm chuyển động" → dịu lại
    petals.update(sceneDt, time, pState.pos, REDUCED_MOTION || cam.reduceMotion ? 0.35 : 1, groundHeight, world.treeBloomNear);

    // âm thanh môi trường: sóng biển gần mép nước (theo lưới đất/biển thật), còi tàu gần cảng
    const onWater = pState.mounted && !pState.mounted.land;
    const gy = groundHeightNoDeck(pState.pos.x, pState.pos.z);
    const lv = landAt(pState.pos.x, pState.pos.z);
    const seaFactor = onWater || gy < 0.5 ? 1 : 1 - Math.min(1, Math.max(0, (lv - 0.72) / 0.26));
    // phố: tiếng xe theo mật độ xe quanh người chơi (traffic.js), chim ban ngày / dế đêm, máy xe mình đang lái
    const mv = pState.mounted;
    audio.updateAudio(dt, {
      position: pState.pos, forward: {x:-Math.sin(cam.yaw),y:0,z:-Math.cos(cam.yaw)}, grounded: pState.onGround && !pState.mounted, wetness: weatherState.wetness, hour: sky.hours, fog: weatherState.fog,
      region: Math.hypot(pState.pos.x-world.portAnchor[0],pState.pos.z-world.portAnchor[1]) < 180 ? 'harbour' : Math.hypot(pState.pos.x-AUDIO_LM.station[0],pState.pos.z-AUDIO_LM.station[1]) < 100 ? 'station' : Math.hypot(pState.pos.x-AUDIO_LM.market[0],pState.pos.z-AUDIO_LM.market[1]) < 150 ? 'market' : 'street',
      precipitation: weatherState.precipitation, weatherWind: weatherState.wind,
      vehicleType: mv?.type,
      shelter: fp.topAt(pState.pos.x, pState.pos.z) > pState.pos.y + 1.5 ? 1 : 0,
      seaFactor, night: sky.night, traffic: tStat ? tStat.near : 0, honk: tStat ? tStat.honk : 0,
      engine: mv && mv.land && mv.type === 'motorbike' ? Math.abs(mv.vel) / mv.speed : -1,
      green: world.inPark ? (world.inPark(pState.pos.x, pState.pos.z) ? 1 : 0) : 0,
    });
    const dPort = Math.hypot(pState.pos.x - world.portAnchor[0], pState.pos.z - world.portAnchor[1]);
    audio.tryHorn(time, 1 - Math.min(1, Math.max(0, (dPort - 70) / 180)));

    if (!_gfx.core && !_qPinned && !_sharp.on) autoQuality();   // __hp.pinQuality(): QA/đo A/B giữ nguyên nấc chất lượng (máy bận ≠ GPU yếu)
    // tâm culling: người chơi — hoặc TÂM KHUNG ẢNH ở chế độ vệ tinh (trước: prop/cây quanh ảnh vệ tinh biến mất vì
    // cull bám người chơi, kiểm toán §3 #22)
    const _ae = window.__hp && window.__hp._aerialArea;
    const cullX = _ae ? _ae.cx : pState.pos.x, cullZ = _ae ? _ae.cz : pState.pos.z;
    updateNearCull(); _blob?.update(cullX, cullZ);
    _gpuEvict?.tick();
    world.updateFarHide(cullX, cullZ);   // biển hiệu/đèn lẻ >350 m: ẩn (nhịp 0,5 s bên trong)
    // CULLING TỪNG INSTANCE: quét lại định kỳ (cây/model GLB nạp async sau khi world dựng),
    // rồi nén danh sách theo khoảng cách (nhịp riêng bên trong, 0.4s).
    // BẪY (KNOWLEDGE da, dính lần 2): nhịp phải theo ĐỒNG HỒ THẬT — `time` là giờ-GAME, dt bị clamp
    // 0.05 nên máy 2fps thì giờ-game trôi chậm 10× → quét đăng ký mãi không chạy đúng lúc cần nhất.
    { const _n = performance.now(); if (_n - _instScanAt > 2000) { _instScanAt = _n; autoRegisterInstances(scene); } }
    updateInstanceCull(cullX, cullZ);
    updateAssets(dt, pState.pos); // streaming mô hình xa theo khoảng cách
    // D2-2/§2.11: ghi vị trí cuối mỗi 30 s (đồng hồ THẬT — dt bị kẹp 0.05 nên không dùng giờ-game).
    const _posMs = performance.now();
    if (_posMs - lastPosAt >= 30000) { lastPosAt = _posMs; saveLastPos(); }
    clockUITimer += dt;
    if (clockUITimer > 0.5) {
      clockUITimer = 0; ui.setClock(dayNight.clockString);
      window.hp3dTheme?.setGameClock(dayNight.hours, TIER);
      gameHUD.update({weather:weatherState.state,clock:dayNight.clockString,yaw:cam.yaw,
        mounted:pState.mounted,place:tx(signs.reduce((best,s)=>Math.hypot(s.lm.x-pState.pos.x,s.lm.z-pState.pos.z)<Math.hypot(best.lm.x-pState.pos.x,best.lm.z-pState.pos.z)?s:best,signs[0])?.lm.name||{vi:'Hải Phòng',en:'Hải Phòng'}),
        moving:Math.hypot(input.forward || 0,input.right || 0)>0 || Math.abs(pState.mounted?.vel || 0)>.2,
        progress:quests.quests.discovered.size / quests.quests.LANDMARK_GOAL,avatarGender:pState.gender,
        ...net?.hudIdentity?.(),...hudMapStatus()});
    }

    // minimap canvas 2D: 10Hz là đủ mượt (trước vẽ lại 60Hz)
    minimapTimer += dt;
    if (minimapTimer > 0.1) {
      minimapTimer = 0;
      gameHUD.heading(cam.yaw);
      drawMinimap(pState.pos.x, pState.pos.z, pState.mounted ? pState.mounted.heading : pState.yaw, net ? net.markers() : undefined);
      drawGuidance(camera, pState.pos);
      updateLandmarkLabels(signs, camera, pState.pos, innerHeight, gameHUD.occluders);
    }

    // shadow map: mặt trời trôi rất chậm — render bóng 8Hz thay vì mỗi khung
    // (PCFSoft 2048² từng tốn ~745 draw call + ~2M tam giác PHỤ mỗi khung)
    // Covered sun/fog: retain the shader variant and cached map, but do not spend
    // shadow draws on direct light that is almost extinguished. Reopening skies
    // request a fresh map in daynight before it becomes visible again.
    if (!dayNight.shadowsVisible) renderer.shadowMap.needsUpdate = false;
    if (renderer.shadowMap.enabled && dayNight.sun.castShadow && dayNight.shadowsVisible) {
      shadowTimer += dt;
      // Trần theo đồng hồ (4.5 Hz FULL / 2 Hz TIER 2 — mỗi lần làm mới bóng là 1 khung +20 ms trên 890M) + làm mới
      // SỚM khi đã đi >6 m hoặc quay >0.3 rad (W2-F; trước 2 m/0.15 rad = 6,6 lần/s khi chạy xe — hộp bóng bám hướng
      // nhìn, đứng yên thì không tốn gì); sàn 0.1/0.25 s để kéo chuột xoay camera không bắn shadow pass mỗi khung.
      const cap = (TIER === 2 ? 0.5 : 0.22) * _shadowSlow, floor = (TIER === 2 ? 0.25 : 0.1) * _shadowSlow;
      // Static measurement refreshes shadows once after camera/player moves, then reuses them.
      if (perfStatic ? dayNight.shadowMoved() : shadowTimer > cap || (shadowTimer > floor && dayNight.shadowMoved())) {
        shadowTimer = 0; dayNight.markShadow(); renderer.shadowMap.needsUpdate = true;
      }
    }

    // D1-2/§2.9: móc khung hình — sau MỌI cập nhật người chơi/xe, TRƯỚC render (D1-23 đọc xe đang lái,
    // độ ướt, đặt lại môi trường; D1-17a chạy cử chỉ trên SkinnedMesh…).
    gamehooks.emit('frame', dt, time, gameCtx);
  }

  // scene.matrixWorldAutoUpdate=false từ freezeStatic: renderer không duyệt cây tĩnh, chỉ cập nhật gốc ĐỘNG
  // (NPC/xe/GLB/đèn/vật userData.dyn) — PHẢI chạy sau mọi update gameplay, ngay trước render.
  world.updateDynMatrices();
  // Trước Start: chưa vẽ cho tới khi compileAsync xong (driver biên dịch song song, khung đầu không khựng giây) —
  // title screen che kín cảnh. Sau Start luôn vẽ. Ảnh vệ tinh giờ CŨNG qua composer (cùng tone/grade/AO).
  if (!_warm && !started) return;
  if (gameCtx.home?.active) { gameCtx.home.render(renderer); if(started)bootSession().frame(!document.hidden); return; }
  const rcam = gameCtx.photoMode?.camera || (window.__hp && window.__hp._aerialCam) || camera;
  horizonCity.update(rcam, dayNight.night, dt);
  cityx?.update(pState.pos, rcam, dayNight.night, dt, gameHUD.occluders);
  updateHorizon(rcam, scene, groundHeightNoDeck, WORLD_BOUNDS, D13_HORIZON || horizonCity.ready, dayNight.clearAirFogDensity);
  const _f0 = _firstFrameAt ? 0 : performance.now();
  if (composer) { scenePass.camera = rcam; composer.render(); }
  else renderer.render(scene, rcam);
  _gfx.frameEnd();
  gamehooks.emit('rendered');
  if (started) { bootSession().frame(!document.hidden); _sharp.frame(ts ?? performance.now(), assetsBusy(), document.hidden); }
  if (!_firstFrameAt) { _firstFrameAt = performance.now(); _T.firstRenderMs = Math.round(_firstFrameAt - _f0); }
}
let _warm = false, _firstFrameAt = 0;
const _T = { compileSyncMs: null, compileDoneAt: null, warmBy: null, firstRenderMs: null };   // __hp.timing (QA khởi động)

// ============ Bắt đầu ============
// (initInput/initUI/setLang/nhiệm vụ/nút chất lượng đã gắn ở đầu phần khởi động — TRƯỚC khi dựng thế giới.)
// Preload cụm GLB trung tâm: chỉ bắt đầu SAU freezeStatic (place() thêm gốc GLB vào scene — trước freeze sẽ bị gộp/
// làm phẳng); thanh % hiện dưới nút Bắt đầu khi thanh dựng thế giới đã xong.
(() => {
  const btn = document.getElementById('startBtn');
  const bar = document.createElement('div');
  bar.id = 'preloadBar';
  bar.className = 'hidden';
  bar.innerHTML = '<div id="preloadFill"></div><span id="preloadTxt"></span>';
  btn.parentNode.insertBefore(bar, btn.nextSibling);
  const fill = bar.querySelector('#preloadFill');
  const txt = bar.querySelector('#preloadTxt');
  initAssets(ui.toast, (done, total) => {
    if (!total) return;
    const pct = Math.round((done / total) * 100);
    fill.style.width = pct + '%';
    txt.textContent = pct < 100
      ? tx({ vi: `Đang tải công trình trung tâm… ${pct}%`, en: `Loading downtown landmarks… ${pct}%` })
      : tx({ vi: '✓ Đã tải đủ công trình trung tâm', en: '✓ Downtown landmarks loaded' });
    bar.classList.toggle('done', pct >= 100);
  });
})();
// Nạp tiến trình lần chơi trước (hoa/món ăn/địa danh đã khám phá) — báo sau khi vào game
function _progressToast() {
  if (!_hadProgress) return;
  setTimeout(() => ui.toast(tx({
    vi: `📖 Đã khôi phục tiến trình: ${quests.discoveredCount()} địa danh, ${quests.quests.flowers} hoa`,
    en: `📖 Progress restored: ${quests.discoveredCount()} landmarks, ${quests.quests.flowers} flowers`,
  })), 2500);
}
// Chế độ đạo diễn (trailer/giới thiệu/cutscene) — dùng qua console: __cine.free(), __cine.demo(), __cine.recordDemo()...
window.__cine = cine;

// Hook gỡ lỗi / chụp ảnh tour (không ảnh hưởng gameplay)
window.__hp = {
  ...(_parityWarmup ? { parityWarmup: _parityWarmupState } : {}),
  life: qaAllowed() ? gameCtx.life : null,
  get resident() { return qaAllowed() ? gameCtx.resident : null; },
  home: gameCtx.home,
  interior: gameCtx.interior,
  d13,
  d13Occlusion,
  weather,
  renderer, scene, camera, THREE,   // chẩn đoán hiệu năng (draw calls / triangles / frustum)
  perfStatic,
  tier: TIER, gpu: GPU_NAME,        // tier chất lượng đang chạy + adapter WebGL (ghi vào mọi phép đo!)
  assetFetchLog, setPR, sharp: _sharp,             // chẩn đoán: mốc tải GLB trong worker; đổi pixelRatio (cả composer)
  get bloomPass() { return bloomPass; }, get dayNight() { return dayNight; },   // A/B bóng/bloom lúc đo perf
  enableNearView,    // bật tay chế độ tầm-nhìn-gần (nấc chất lượng 3) — test/máy rất yếu
  instanceCullStats, // chẩn đoán: bao nhiêu instance đang thực sự vẽ
  texCacheStats,     // chẩn đoán: texture tạo mới vs dùng lại
  cine,
  vehicles, mount, player,   // chẩn đoán/thử nghiệm cưỡi xe
  get net() { return net ? net.qa : null; },   // MP-2 QA: status()/say()/players()/drop()… (null khi chơi một mình)
  world, pState, traffic, npc4, footprints: fp, PLAY_RADIUS, blob: _blob,   // Đợt 3 WP8: tool/harness đọc trực tiếp
  ...(_gpuEvict ? { gpuEvict: _gpuEvict } : {}),   // chỉ TIER ≤ 1 (hotfix điện thoại 18/11): stats()/scan()
  bootProfile: boot.durs,    // ms từng bước khởi động (code/ground/…/freeze/actors/shaders)
  camOcclusion(on) { if (on !== undefined) cam.occlude = !!on; return cam.occlude; },   // A/B cần boom chống xuyên tường
  // Khoá autoQuality ở nấc hiện tại (tools/qa/shoot.mjs, perf.mjs gọi ngay sau Bắt đầu). Lý do: headless trên máy
  // đang chạy nhiều agent → fps tụt dưới 30% nhịp màn → autoQuality nhảy NẤC 3 (sương 220/1300 m, không hoàn tác)
  // → ảnh vệ tinh chỉ còn màu sương (đo 2026-10-04: mọi game_* của lượt after1/after2 trắng xoá). Trả trạng thái.
  pinQuality(on = true) { _qPinned = !!on; return { pinned: _qPinned, step: _qStep, pr: renderer.getPixelRatio() }; },
  // Chẩn đoán: mọi thực thể tương tác có đứng đúng chỗ & tiếp cận được không (+ nằm trong vùng chơi)
  diag() {
    const items = [];
    for (const s of signs) items.push({ kind: 'landmark', id: s.lm.id, x: s.lm.x, z: s.lm.z, reach: 9 });
    for (const n of npcs) items.push({ kind: 'npc', id: n.data.id, x: n.data.x, z: n.data.z, reach: 4 });
    vehicles.forEach((v, i) => items.push({ kind: 'vehicle', id: v.type + i, x: v.pos.x, z: v.pos.z, reach: 5, water: !v.land }));
    world.flowerPickups.forEach((p, i) => items.push({ kind: 'flower', id: 'f' + i, x: p.position.x, z: p.position.z, reach: 2.4 }));
    const out = [];
    for (const it of items) {
      const h = groundHeightNoDeck(it.x, it.z);
      const hd = groundHeight(it.x, it.z);
      let reachable = false;
      for (let a = 0; a < 16 && !reachable; a++) {
        const ang = (a / 16) * Math.PI * 2;
        for (const rr of [it.reach * 0.5, it.reach * 0.85, 4, 6, 8].filter((r) => r <= Math.max(8, it.reach))) {
          const p = { x: it.x + Math.cos(ang) * rr, z: it.z + Math.sin(ang) * rr };
          resolveAll(p, 0.45);
          const ph = groundHeight(p.x, p.z);
          if (Math.hypot(p.x - it.x, p.z - it.z) <= it.reach && ph > 1.2 && ph < 12 && inPlayArea(p.x, p.z)) { reachable = true; break; }
        }
      }
      const problems = [];
      if (it.water) {
        if (h > -0.6) problems.push(`thuyền mắc cạn h=${h.toFixed(1)}`);
      } else if (hd < 1.2 || hd > 14) problems.push(`cao độ lạ h=${hd.toFixed(1)}`);
      if (!inPlayArea(it.x, it.z)) problems.push(`NGOÀI VÙNG CHƠI r=${Math.hypot(it.x, it.z) | 0}`);
      if (!reachable && !it.water) problems.push('KHÔNG TIẾP CẬN ĐƯỢC');
      if (problems.length) out.push(`${it.kind}/${it.id} (${it.x | 0},${it.z | 0}): ${problems.join(', ')}`);
    }
    return out;
  },
  teleport(x, z, camYaw = 0, pitch = 0.3, dist = 14) {
    // MULTIPLAYER: người chơi thật không dùng được nút dịch chuyển gỡ lỗi khi đang online (chỉ localhost / ?qa=1 —
    // js/qagate.js; máy chủ vẫn kéo về nếu ai đó tự sửa vị trí). Chơi một mình: giữ nguyên như cũ.
    if (net && net.online && !net.qaOn) { console.warn('[hp] __hp.teleport tắt khi chơi online (cần ?qa=1)'); return false; }
    if (pState.mounted) { if (driveChase) driveChase.mount(null); pState.mounted.mounted = false; pState.mounted = null; player.ride?.(false); player.sit(false); }
    x = Math.max(WORLD_BOUNDS.minX + 31, Math.min(WORLD_BOUNDS.maxX - 31, x));   // clamp vào biên đi-được (tránh kẹt ngoài map — tryMove chặn mọi bước khi ở ngoài)
    z = Math.max(WORLD_BOUNDS.minZ + 31, Math.min(WORLD_BOUNDS.maxZ - 31, z));
    pState.pos.set(x, Math.max(spawnY(x, z), 0), z);   // W3-F: pano trên mặt cầu (285) đứng TRÊN cầu
    pState.vy = 0;
    cam.yaw = camYaw; cam.pitch = pitch; cam.dist = dist; cam.snap = true; cam.lastDrag = performance.now();
    const cp = Math.cos(pitch);
    // ĐẶT THẲNG vào điểm hội tụ của updateCamera (đích = chân + 2.2): bản cũ đặt +2 → camera pano (dist 0.1) bắt đầu
    // thấp hơn đích 0,2 m ⇒ ngửa ~60° rồi lerp dần ~1,5 s; máy bận (dt kẹp 0.05) chưa kịp hội tụ khi harness chụp →
    // khung pano lệch giữa các lần chụp (đo WP5: hướng nhìn y 0.74→−0.02 trong 1,5 s).
    camera.position.set(
      x + Math.sin(camYaw) * cp * dist,
      pState.pos.y + Math.sin(pitch) * dist + 2.2,
      z + Math.cos(camYaw) * cp * dist
    );
    camera.lookAt(x, pState.pos.y + 2.2, z);
  },
  setTime(v) { weather.releaseSoloClock(); dayNight.t = v; },   // 0..1 (0 = nửa đêm); URL ?time=14.5 | 14:30 | 0.6 (&timefreeze=1)
  // HẬU KỲ (QA/tinh chỉnh): AO_CFG/GRADE sửa trực tiếp; finalPass.setGrade({...}); timeAO() = ms GPU của AO
  post: {
    get composer() { return composer; }, get scenePass() { return scenePass; }, get finalPass() { return finalPass; },
    AO: AO_CFG, GRADE,
    // ms GPU của riêng phần AO (AO + mờ + ghép) so với chép thẳng, trên ảnh cảnh hiện tại (n lần; đồng bộ bằng
    // readPixels 1 px — gl.finish của Chrome không chờ GPU)
    timeAO(n = 60) {
      if (!scenePass) return null;
      const sp = scenePass, w = composer.writeBuffer, was = sp.aoEnabled;
      sp.render(renderer, w);
      const on = timePass(renderer, () => { sp.aoEnabled = true; sp.post(renderer, w); }, n, w);
      const off = timePass(renderer, () => { sp.aoEnabled = false; sp.post(renderer, w); }, n, w);
      const scene = timePass(renderer, () => { sp.aoEnabled = false; sp.render(renderer, w); }, Math.max(5, n >> 3), w);
      sp.aoEnabled = was;
      return { aoMs: +(on - off).toFixed(3), aoPassesMs: +on.toFixed(3), copyMs: +off.toFixed(3), sceneMs: +scene.toFixed(2),
        w: sp.sceneRT.width, h: sp.sceneRT.height };
    },
  },
  get timing() { return { firstFrameMs: _firstFrameAt ? Math.round(_firstFrameAt) : null, warm: _warm, ..._T }; },
  _aerialCam: null, _aerialArea: null,
  // Chụp "VỆ TINH": camera TRỰC GIAO nhìn thẳng xuống tâm (cx,cz), phủ ±half mét,
  // Bắc (−z) hướng LÊN, Đông (+x) sang PHẢI — đúng chiều bản đồ. Để so cấu trúc đường/vị trí nhà.
  // Đợt 3 WP5: tắt sương, hộp bóng trực giao phủ CẢ khung (map 4096 — ảnh vệ tinh thật có bóng nhà rõ), culling
  // (instcull/far-hide) lấy tâm khung thay vì người chơi, vẽ qua composer (cùng tone/grade/AO như khi chơi).
  aerial(cx, cz, half = 400, alt = 1200) {
    const el = renderer.domElement;
    const asp = (el.width / el.height) || 1;   // khớp tỉ lệ viewport (half = NỬA chiều DỌC)
    const c = new THREE.OrthographicCamera(-half * asp, half * asp, half, -half, 1, alt + 500);
    c.position.set(cx, alt, cz);
    c.up.set(0, 0, -1);
    c.lookAt(cx, 0, cz);
    c.layers.enable(2);   // AERIAL-ONLY overlay (dải đường/nước rộng): layer 2 CHỈ hiện top-down, pano không thấy
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);
    this._aerialCam = c;
    this._aerialArea = { cx, cz, half, asp };
    dayNight.setAerial(this._aerialArea);
    if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
    return { cx, cz, half };
  },
  aerialOff() {
    this._aerialCam = null; this._aerialArea = null;
    dayNight.setAerial(null);
    if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
  },
  // liệt kê cụm mesh GLB (material PBR của Meshy) + vị trí thế giới — công cụ audit
  glbs() {
    const out = new Map();
    scene.traverse((o) => {
      if (o.isMesh && o.material && o.material.type === 'MeshStandardMaterial') {
        const p = new THREE.Vector3();
        o.getWorldPosition(p);
        const k = `${Math.round(p.x / 10) * 10},${Math.round(p.z / 10) * 10}`;
        out.set(k, (out.get(k) || 0) + 1);
      }
    });
    return [...out.entries()].map(([k, n]) => k + ' x' + n);
  },
  gh(x, z) { return groundHeightNoDeck(x, z); },
  // bắn tia từ camera qua điểm màn hình (NDC) -> vật thể đầu tiên chạm
  pick(nx, ny) {
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const hits = rc.intersectObjects(scene.children, true);
    if (!hits.length) return null;
    const h = hits[0];
    return {
      name: h.object.name || h.object.type,
      mat: h.object.material?.type,
      dist: Math.round(h.distance),
      point: [Math.round(h.point.x), Math.round(h.point.y), Math.round(h.point.z)],
    };
  },
};
// D1-2/§2.9: móc QA Đợt 1 — CHỈ khi qaAllowed() (localhost, hoặc LAN có ?qa=1); trên máy chủ công khai KHÔNG
// thêm gì. __hp.net (đã có) giữ nguyên. Playwright dùng đúng các móc này: camYaw/camDist/input/vehicle/audio/hooks.
window.__hp.horizonCity = horizonCity; if (_memdiag) { _memdiag.track({ pos: () => pState.pos }); window.__hp.memdiag = _memdiag; }   // hotfix phone-A: vụn ghi kèm x/z người chơi
installGfxPerf({ renderer, scene, hooks: gamehooks, hp: window.__hp });
_gfx.install({ renderer, scene, camera, composer, scenePass, finalPass, hp: window.__hp });
if (qaAllowed()) {
  let seatMealCleanup = null, seatTeaQuest;
  window.__hp.seatQA = Object.freeze({
    async sit(k = 0) {
      const bench = await import('./ui/bench.js');
      if (k === null) { bench.standUp(gameCtx); clearPose(); return true; }
      const { BENCHES } = await import('./shared/benches.js');
      bench.init(gameCtx);
      const ok = await bench.sitAt(gameCtx, BENCHES.findIndex(b => b.id === 'opera-tea'), k);
      const pose = gamehooks.pose(gameCtx); if (ok && pose) applyPose(pose);
      return !!ok;
    },
    async breakfast(on = true) {
      seatMealCleanup?.(); seatMealCleanup = null;
      if (on) seatMealCleanup = (await import('./ui/story30_breakfast.js')).breakfast(gameCtx);
    },
    async tea(on = true) {
      gameCtx.tourTea?.dispose();
      if (on) { seatTeaQuest ??= gameCtx.tourQuest; gameCtx.tourQuest = 'story.6.3'; (await import('./ui/tour_tea.js')).serveTourTea(gameCtx); }
      else { gameCtx.tourQuest = seatTeaQuest; seatTeaQuest = undefined; }
    },
  });
  Object.defineProperty(window.__hp,'experience',{get:()=>gameCtx.experience});
  window.__hp.camYaw = () => cam.yaw;
  window.__hp.camDist = () => cam.dist;
  window.__hp.input = input;                           // đối tượng input đang dùng
  window.__hp.vehicle = () => pState.mounted || null;  // xe đang lái (null = đi bộ)
  window.__hp.audio = audio;                           // module âm thanh (D1-23 thêm stats())
  window.__hp.hooks = gamehooks;                       // = js/gamehooks.js
}
// codebase_hooks §9 mục 17: bản thật CÓ multiplayer (không phải máy nhà phát triển — js/qagate.js), các tay cầm sửa trạng
// thái người chơi/thế giới qua console LUÔN là null (__hp.teleport tự từ chối khi online ở trên). Vòng sửa 1 MP-2b
// (QAGATE-BYPASS): trước chỉ null KHI ONLINE — tham chiếu lấy lúc "Khám phá" (chưa nối / đang nối lại) vẫn sống sau khi
// online. Không multiplayer (net = null) / QA: như cũ. Chỉ là răn đe — máy chủ không tin client (move.js).
if (net && !net.qaOn) {
  for (const k of ['pState', 'world', 'vehicles', 'mount', 'player', 'traffic', 'footprints']) {
    Object.defineProperty(window.__hp, k, { get: () => null, enumerable: true, configurable: false });
  }
}

// Nút Bắt đầu (boot.armStart): chỉ chạy khi thế giới đã dựng + khung hình đầu đã vẽ; bấm sớm thì vào ngay khi xong.
async function startGame() {
  if (started || starting) return;
  if (!appearance.ensureChosen(startGame)) return;
  starting = true;
  // Character selection can change gender after boot completed.  Do not fade
  // the title screen until that new Meshy template is ready.
  await waitForPlayerMeshy();
  starting = false;
  audio.initAudio();
  const titleScreen = document.getElementById('titleScreen');
  window.dispatchEvent(new Event('hp3d:world-revealing'));
  const fade = titleScreen.animate([{ opacity: 1 }, { opacity: 0 }], { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : document.documentElement.dataset.entryOwner === 'card' ? 280 : 420 });
  fade.finished.then(() => {
    titleScreen.classList.add('hidden');
    window.dispatchEvent(new Event('hp3d:world-started'));
  });
  document.getElementById('hud').classList.remove('hidden');
  started = true;
  cam.snap = true;
  _progressToast();
  quest3Go?.();
  if (net) net.onStart();   // MP-2: READY + đặt ở điểm xuất hiện máy chủ + khung chat
  // Laptop 2 GPU mà WebGL đang chạy trên iGPU (Windows gán, cờ powerPreference vô tác dụng): nhắc 1 lần.
  if (IGPU_ON_BIG_MACHINE) {
    try {
      if (!localStorage.getItem('hp3d.gpuHint')) {
        localStorage.setItem('hp3d.gpuHint', '1');
        const hint=document.createElement('p');
        hint.textContent=tx({vi:'Máy có card rời? Windows: Settings → System → Display → Graphics → chọn trình duyệt → High performance.',en:'Have a discrete GPU? Windows: Settings → System → Display → Graphics → select your browser → High performance.'});
        document.getElementById('gpuName')?.after(hint);
      }
    } catch (e) { }
  }
}

// bước 'shaders' của thanh khởi động bắt đầu TỪ ĐÂY (phần đồng bộ của compileAsync bên dưới tốn vài giây — trước
// bị tính nhầm vào bước 'actors' sau khi WP5 dời biên dịch lên trước khung đầu)
boot.step('shaders');
if (CITYX_ON) {
  try {
    const {createCityx}=await import('./cityx.js');
    cityx=await createCityx({scene,world,horizon:horizonCity,tier:TIER,renderer,camera,renderTarget:scenePass?.sceneRT});
    window.__hp.cityx=cityx;world.cityx=cityx;
    await cityx?.warmup(scenePass?.sceneRT);
  }catch(error){cityx?.dispose();cityx=null;delete world.cityx;window.__hp.cityx=null;window.__hp.cityxError=error.message;console.error('[cityx]',error);}
}
// ẤM MÁY sau màn chờ: compile TOÀN BỘ shader của scene (song song, KHR_parallel_shader_compile)
// + render bóng 1 lần. Trước đây Three chỉ compile vật thể LỌT KHUNG NHÌN ở frame đầu → bấm
// "Bắt đầu" camera quét ra toàn cảnh = bão compile shader → khựng vài giây.
// Đợt 3 WP5: compile với ĐÚNG render target của đường vẽ thật (RT cảnh composer → NoToneMapping + linear). Trước đây
// target = null (màn hình → biến thể tone-mapped/sRGB) nên 29/72 program là biến thể không bao giờ dùng và khung đầu
// vẫn phải biên dịch lại tất cả (khựng 3,7-4,1 s, kiểm toán §3 #14). animate() không vẽ trước Start cho tới khi xong.
// Keep material owners alive: disposing a representative material deletes the
// cached GL program when the last real actor using it disappears.
let _warmOwners;
if (_parityWarmup) {
  _parityWarmupState.stage = 'readiness';
  // Appearance can replace ready while the previous request is resolving.
  let ready;
  do { ready = player.ready; await ready; } while (ready !== player.ready);
  // Deferred landmark builders wait on this idle gate. In parity only, release
  // it before exhaustive warming; boot.finish still controls Start readiness.
  world.lmProc?.releaseIdle?.();
  while (assetsBusy() || world.lmProc?.pending) {
    pumpAssetUploads(8);
    await new Promise(resolve => requestAnimationFrame(resolve));
  }
  if (world.lmProc?.error) throw new Error(world.lmProc.error);
  Object.assign(_parityWarmupState, { stage: 'warmup', player: player.n1Status?.() });
}
if (TIER <= 1 && document.documentElement.dataset.entryOwner === 'card') await window.__hpEntryWarmGate;
const _warmup = warmupScene({
  exhaustive: _parityWarmup,
  renderer, scene, camera, renderTarget: scenePass?.sceneRT ?? null,
  horizon: horizonCity,
  prepare: () => { dayNight.update(0, pState.pos, camera); },
  updateLate: () => {
    horizonCity.update(camera, dayNight.night, .5);
    cityx?.update(pState.pos, camera, dayNight.night, 0, gameHUD.occluders);
    updateHorizon(camera, scene, groundHeightNoDeck, WORLD_BOUNDS, D13_HORIZON || horizonCity.ready, dayNight.clearAirFogDensity);
  },
  variants: options => npc4?.warmupVariants(options) ?? [],
  player, playerCastShadow: TIER >= 2,
  uploadTextures: queueWarmTextures,
  pumpUploads: pumpAssetUploads,
  bloomMaterials: bloomPass ? [bloomPass.materialHighPassFilter, ...(bloomPass.separableBlurMaterials || []), bloomPass.compositeMaterial, bloomPass.blendMaterial] : [],
  render: () => {
    world.updateDynMatrices?.();
    if (composer) { scenePass.camera = camera; composer.render(); }
    else renderer.render(scene, camera);
  },
});
animate();
{ const { core, flags, warm } = _gfx; if (core && flags.has('kits')) { _gfx.warm = async (...args) => { const result = await warm(...args); await import('./gfx/kits/runtime.js').then(m => m.kitsReady()); return result; }; } }
(_gfx.core ? _warmup.then(async result => { await _gfx.warm(renderer, camera, scenePass?.sceneRT); return result; }) : _warmup).then(result => {
  _warmOwners = result.retained;
  if (_parityWarmup) {
    window.__xb10ProgramAudit?.retain(result.retained);
    Object.assign(window.__hp.parityWarmup, { stage: result.reason, stats: result.stats, error: result.error ?? null });
    if (result.reason !== 'complete') throw new Error('Parity warmup failed: ' + (result.error || result.reason));
  }
  _T.compileSyncMs = Math.round(result.stats.compileSyncMs);
  _T.compileDoneAt = Math.round(performance.now());
  _T.warmBy = result.reason;
  _T.warmup = result.stats;
  if (result.error) console.warn('[warmup]', result.error);
  _warm = true;
  if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
  boot.finish();
  if (net) net.onBootReady();   // MP-2: chữ nút Bắt đầu → "Vào thành phố"
  const pb = document.getElementById('preloadBar');
  if (pb) pb.classList.remove('hidden');
});
// Hotfix 18/11 (điện thoại bị WebKit giết tab vì bộ nhớ): TIER ≤ 1 nhả ảnh/mảng CPU của thứ TĨNH sau khi upload GPU
// (js/gpu_free.js — quét scene, không sửa nơi tạo). TIER ≥ 2 trả null, không gắn/đụng gì: PC giữ nguyên. Đặt ở CUỐI tệp để
// không xê dịch số dòng mà các kiểm toán (gfx_patch_audit…) ghim.
import { installGpuFree } from './gpu_free.js';
installGpuFree({ tier: TIER, renderer, scene, hp: window.__hp });
