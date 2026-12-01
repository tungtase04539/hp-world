/** Coloured pedestrians and large glass/cloth ROIs; no game/performance claims. */
export async function installFollowupBench() {
  const T = await import('three'), M = await import('/js/models_kit.js');
  const L = await import('/js/gfx/actors/look.js'), { WEATHER_WET_U } = await import('/js/weather.js');
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
  const renderer = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.setSize(640, 360); renderer.setPixelRatio(1); renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NoToneMapping; document.body.append(renderer.domElement);
  const pmrem = new T.PMREMGenerator(renderer), room = new RoomEnvironment(), env = pmrem.fromScene(room, .04);
  room.dispose(); pmrem.dispose();
  const mode = { value: 0 }, owned = [];
  let current;
  const insert = (s, chunk, code) => s.replace('#include <' + chunk + '>', '#include <' + chunk + '>\n' + code);
  function decorate(m) {
    const before = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.onBeforeCompile = function(s, r) {
      before.call(this, s, r);
      s.uniforms.xb7fuMode = mode;
      s.uniforms.uKit_bot = { value: M.PAL.bot.map(() => new T.Color(0x1f2a3e)) };
      s.vertexShader = insert(s.vertexShader, 'common', 'flat out int fuClass; flat out int fuPart;\n' + L.KIT_CLASS_GLSL.replaceAll('xb7_', 'fu_'));
      s.vertexShader = insert(s.vertexShader, 'beginnormal_vertex', 'fuClass=fu_classFor(int(aKit.x+.5),aOpt,vKitRM.x,vKitRM.y,dot(color,vec3(.2126,.7152,.0722))); fuPart=(fuClass==3)?1:((aKit.x==9.0||aKit.x==18.0)?2:0);');
      s.fragmentShader = insert(s.fragmentShader, 'common', 'uniform int xb7fuMode; flat in int fuClass; flat in int fuPart;');
      s.fragmentShader = insert(s.fragmentShader, 'dithering_fragment', `
        if(xb7fuMode==1)gl_FragColor=vec4(float(fuClass+1)/255.0,0.0,0.0,1.0);
        if(xb7fuMode==2)gl_FragColor=vec4(normalize(vNormal*mat3(viewMatrix))*.5+.5,1.0);
        if(xb7fuMode==3)gl_FragColor=sRGBTransferOETF(vec4(diffuseColor.rgb,1.0));
        if(xb7fuMode==4)gl_FragColor=vec4(float(fuPart)/255.0,0.0,0.0,1.0);
        if(xb7fuMode==5)gl_FragColor=sRGBTransferOETF(vec4(reflectedLight.indirectSpecular,1.0));
      `);
    };
    m.customProgramCacheKey = function() { return key.call(this) + '|xb7fu:probe:1'; };
    owned.push(m); return m;
  }
  function instance(g, m, x, seed) {
    g.setAttribute('aOpt', new T.InstancedBufferAttribute(new Float32Array([M.optWord([], seed)]), 1));
    g.setAttribute('aShirt', new T.InstancedBufferAttribute(new Float32Array([.16, .25, .36]), 3));
    g.setAttribute('aShirt2', new T.InstancedBufferAttribute(new Float32Array([.22, .32, .20]), 3));
    g.setAttribute('aWalk', new T.InstancedBufferAttribute(new Float32Array([0]), 1));
    g.setAttribute('aPhase', new T.InstancedBufferAttribute(new Float32Array([.7]), 1));
    const o = new T.InstancedMesh(g, m, 1); o.setMatrixAt(0, new T.Matrix4().makeTranslation(x, 0, 0));
    o.setColorAt(0, new T.Color().setRGB(.24, .28, .32)); o.frustumCulled = false; current.scene.add(o);
    const a = g.attributes;
    return { vertices: a.position.count, aKitNonzero: Array.from(a.aKit.array).filter(x => x !== 0).length, vertexColourNonzero: Array.from(a.color.array).filter(x => x > 0).length, instanceColour: Array.from(o.instanceColor.array), shirt: Array.from(a.aShirt.array), seed };
  }
  function setup(cfg) {
    if (current) { current.scene.traverse(o => o.geometry?.dispose()); for (const m of owned.splice(0)) m.dispose(); }
    L.setActorLookOverride({ actors: cfg.active, profile: cfg.profile });
    WEATHER_WET_U.value = cfg.wet; M.KIT_U.uNight.value = 0; M.KIT_U.uKitTime.value = .7;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 640 / 360, .1, 100);
    scene.background = new T.Color(.025, .025, .025);
    scene.add(new T.HemisphereLight(0xffffff, 0xffffff, cfg.kind === 'cloth' ? Math.PI : .6));
    if (cfg.kind !== 'cloth') {
      scene.environment = env.texture;
      const sun = new T.DirectionalLight(0xffffff, 2.4); sun.position.set(-4, 8, 5); scene.add(sun);
    }
    if (cfg.kind === 'glass') {
      camera.position.set(0, 4, 13); camera.lookAt(0, 1, 0);
    } else { camera.position.set(0, 1.3, 4.4); camera.lookAt(0, .95, 0); }
    current = { scene, camera, cfg };
    const mat = decorate(M.kitMaterial({ std: cfg.profile === 'T3', walk: cfg.kind === 'glass' ? 'none' : 'cpu', shirts: true, name: 'xb7fu_' + cfg.id }));
    const inputs = [];
    if (cfg.kind === 'glass') for (const [i, type] of ['hatch', 'van', 'truck'].entries()) inputs.push({ type, ...instance(M.carGeometry(type), mat, (i - 1) * 4.1, 7 + i) });
    else for (let i = 0; i < 2; i++) inputs.push({ type: 'coloured kit pedestrian', ...instance(M.pedestrianGeometry(), mat, (i - .5) * .9, 110 + i) });
    scene.updateMatrixWorld(true); camera.updateMatrixWorld();
    return { config: cfg, inputs, palette: 'source PAL.bot[0] navy #1f2a3e in every bottom palette slot', rig: { hemisphere: cfg.kind === 'cloth' ? Math.PI : .6, directional: cfg.kind !== 'cloth' ? 2.4 : 0, environment: cfg.kind !== 'cloth' ? 'RoomEnvironment PMREM .04' : 'none (diffuse wet calibration)', exposure: 1, toneMapping: 'NoToneMapping' } };
  }
  function draw(value) { mode.value = value; renderer.render(current.scene, current.camera); return { programs: renderer.info.programs.length }; }
  window.xb7fuBench = { setup, draw };
}

export async function captureBenchPage(page, dir, tree, { alsoCandidate = true } = {}) {
  const fs = await import('node:fs'), path = await import('node:path');
  fs.mkdirSync(dir, { recursive: true });
  const source = fs.readFileSync(new URL('./xb7_fu_bench.mjs', import.meta.url), 'utf8');
  await page.route('**/tools/qa/gfx/xb7_fu_bench.mjs', route => route.fulfill({ contentType: 'text/javascript', body: source }));
  await page.route('**/tools/qa/gfx/xb7_bench.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><style>body{margin:0}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><script type="module">import{installFollowupBench}from"./xb7_fu_bench.mjs";await installFollowupBench();window.xb7fuReady=true;</script>' }));
  const result = { tree, rows: [], errors: [] };
  const { createHash } = await import('node:crypto');
  result.sourceHashes = Object.fromEntries(['js/gfx/actors/look.js', 'js/gfx/actors/look_data.js', 'js/gfx/actors/contact.js', 'js/models_kit.js'].map(file => [file, createHash('sha256').update(fs.readFileSync(path.join(tree, file))).digest('hex')]));
  const pageError = e => result.errors.push(e.stack), consoleError = m => { if (m.type() === 'error') result.errors.push(m.text()); };
  page.on('pageerror', pageError); page.on('console', consoleError);
  const save = () => fs.writeFileSync(path.join(dir, 'bench.json'), JSON.stringify(result, null, 2));
  save();
  const origin = new URL(page.url()).origin;
  await page.goto(origin + '/tools/qa/gfx/xb7_bench.html'); await page.waitForFunction(() => window.xb7fuReady);
  for (const active of [false, true]) for (const profile of ['T1', 'T3']) for (const kind of ['cloth', 'glass', 'clothSky']) for (const wet of kind === 'glass' ? [0] : [0, .6]) {
    const cfg = { id: `${active ? 'on' : 'off'}_${profile}_${kind}_${wet}`, active, profile, kind, wet };
    const row = await page.evaluate(c => window.xb7fuBench.setup(c), cfg);
    row.images = {};
    for (const [name, mode] of [['beauty', 0], ['class', 1], ['normal', 2], ['albedo', 3], ['part', 4], ['ambientSpecular', 5]]) {
      await page.evaluate(mode => window.xb7fuBench.draw(mode), mode);
      const file = `${cfg.id}_${name}.png`; await page.locator('canvas').screenshot({ path: path.join(dir, file), timeout: 180000 }); row.images[name] = file;
    }
    result.rows.push(row); save();
  }
  page.off('pageerror', pageError); page.off('console', consoleError);
  // A detached baseline tree can validate the working actor modules in the
  // same browser, after its own evidence is saved. Runtime dependencies/hooks
  // are unchanged; explicit routes substitute only the scoped actor sources.
  if (alsoCandidate && fs.realpathSync(tree) !== fs.realpathSync(process.cwd())) {
    for (const file of ['js/gfx/actors/look.js', 'js/gfx/actors/look_data.js']) {
      const body = fs.readFileSync(path.join(process.cwd(), file), 'utf8');
      await page.route('**/' + file, route => route.fulfill({ contentType: 'text/javascript', body }));
    }
    await captureBenchPage(page, path.join(path.dirname(dir), 'bench_candidate'), process.cwd(), { alsoCandidate: false });
  }
  return result;
}

if (typeof process !== 'undefined' && process.versions?.node) {
  const { pathToFileURL } = await import('node:url');
  if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const { startServer } = await import('./golden.mjs'), { chromium } = await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
    const get = (k, d) => process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d;
    const tree = get('--tree', process.cwd()), dir = get('--out', '/work/evidence/xb7fu/bench');
    const server = await startServer(tree, 18271), browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    try {
      const context = await browser.newContext({ viewport: { width: 640, height: 360 }, serviceWorkers: 'block' }), page = await context.newPage();
      await page.route('**/xb7fu-empty', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
      await page.goto('http://127.0.0.1:18271/xb7fu-empty');
      const result = await captureBenchPage(page, dir, tree); if (result.errors.length) process.exitCode = 1;
    } finally { await browser.close(); await server.close(); }
  }
}
