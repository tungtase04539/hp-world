import fs from 'node:fs';

// Execute the shipped function bodies with only their import/DOM boundaries replaced.
// Dynamic declaration imports still use the actual module, and unmount races run normally.
export function phoneInstaller(source, baseURL, resolveIconName, loadModule = url => import(url)) {
  const apps = new Map(), calls = [];
  const element = () => ({ children: [], append(child) { this.children.push(child); }, replaceChildren() { this.children = []; } });
  const deps = {
    registerPhoneApp(app) { apps.set(app.id, app); calls.push(app.id); }, icon: resolveIconName, loadModule,
    installPostcard() {}, restoreDisplay() {}, configurePhoneCalls() {}, registerFriends() {},
    registerPhoneWardrobe(register) { register({ id: 'wardrobe', solo: true, mount() {} }); },
    createCameraLauncher() { return () => {}; }, document: { createElement: element },
    mountGuide() {}, mountSettings() {}, unmountSettings() {},
    callNearbyMoto() {}, setDestination() {},
  };
  const body = source.replace(/^import .*;\s*$/gm, '').replace('export function installPhoneApps', 'function installPhoneApps')
    .replace("import(new URL('../../'+app.module,import.meta.url).href)", "loadModule(new URL('../../'+app.module,import.meta.url).href)")
    .replace("import('./v2_apps.js')", `import(${JSON.stringify(new URL('./v2_apps.js', baseURL).href)})`)
    .replaceAll('import.meta.url', JSON.stringify(baseURL.href));
  const install = new Function('deps', `with(deps){${body}; return installPhoneApps;}`)(deps);
  return { install, apps, calls, host: element };
}

export function photoCapture(source, { enabled = true, rememberPhoto, window, CustomEvent }) {
  const begin = source.indexOf("  const offRender=on('rendered',()=>{");
  const end = source.indexOf('\n  function hide()', begin);
  if (begin < 0 || end < 0) throw Error('rendered capture handler missing');
  const draws = new Proxy({}, { get: () => () => {}, set: () => true });
  const state = {
    enabled, rememberPhoto, window, CustomEvent, Blob,
    active: true, pending: true, generation: 1, tourTag: true, landmarkId: 'opera',
    camera: { position: { x: 4, y: 5, z: 6 }, quaternion: { x: 0, y: 0, z: 0, w: 1 }, fov: 60 },
    ctx: { renderer: { domElement: { width: 640, height: 360 } }, pState: { pos: { x: 1, y: 2, z: 3 } },
      v2: { getV2Enabled: () => state.enabled }, resident: { signal() {} } },
    root: { querySelector() {} }, status: {}, filter: 'none', filters: { none: 'none' }, frame: '', selectedTitle: '',
    captureLabels: {}, groupCapture: null, gallery: [], clicks: 0,
    on(_kind, fn) { state.fire = fn; }, audioEvent() {}, getComputedStyle: () => ({ getPropertyValue: () => '' }),
    tr: vi => vi, URL: { createObjectURL: () => 'blob:fixture', revokeObjectURL() {} },
    Date: class extends Date { static now() { return 123456; } },
    document: { createElement(kind) {
      return kind === 'canvas' ? { getContext: () => draws, toBlob(fn) { state.complete = fn; } } : { click() { state.clicks++; } };
    } },
  };
  new Function('state', `with(state){${source.slice(begin, end)}}`)(state);
  return state;
}

export const read = path => fs.readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
