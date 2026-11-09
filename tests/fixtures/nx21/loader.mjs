import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

let root, files;
export function initialize(data) { root = data.root; files = data.files; }
const urlOf = file => pathToFileURL(path.join(root, file)).href;
const instrumentedThree = 'nx21:three';

export async function resolve(specifier, context, next) {
  if (specifier === 'three') return { url: instrumentedThree, shortCircuit: true };
  if (specifier.startsWith('three/addons/')) return { url: urlOf('lib/jsm/' + specifier.slice('three/addons/'.length)), shortCircuit: true };
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (url === instrumentedThree) {
    const real = JSON.stringify(urlOf('lib/three.module.js'));
    const resources = ['Group', 'Scene', 'Mesh', 'InstancedMesh', 'LineSegments', 'BufferGeometry', 'BoxGeometry', 'PlaneGeometry',
      'CylinderGeometry', 'MeshStandardMaterial', 'MeshBasicMaterial', 'LineBasicMaterial', 'CanvasTexture', 'DataTexture',
      'PerspectiveCamera', 'OrthographicCamera', 'WebGLRenderer'];
    const source = `import * as real from ${real}; export * from ${real};\n` + resources.map(name =>
      `export const ${name} = new Proxy(real.${name}, { construct(target, args, ctor) { globalThis.__nx21Touch?.('resource.${name}'); return Reflect.construct(target, args, ctor); } });`).join('\n');
    return { format: 'module', source, shortCircuit: true };
  }
  if (!url.startsWith('file:')) return next(url, context);
  const file = path.relative(root, fileURLToPath(url)).split(path.sep).join('/');
  if (file === 'js/v2/integration/boot.js') return { format: 'module', shortCircuit: true, source:
    `globalThis.__nx21Touch('integration/boot.js import');
     export function startI1Client() { globalThis.__nx21Touch('integration/boot.js startI1Client'); return Object.freeze({enabled:true,current:()=>true}); }` };
  if (file === 'js/phone/registry.js') return { format: 'module', shortCircuit: true, source:
    ['registerPhoneApp', 'onPhone', 'initPhone', 'openPhone', 'closePhone', 'notify'].map(name =>
      `export function ${name}(...args) { return globalThis.__nx21Touch('registration.${name}', args); }`).join('\n') };
  if (file === 'js/assets.js') return { format: 'module', shortCircuit: true, source:
    `export function registerModel(...args) { return globalThis.__nx21Touch('registration.registerModel', args); }
     export function attachRenderer(...args) { return globalThis.__nx21Touch('mount.attachRenderer', args); }` };
  if (Object.hasOwn(files, file) && /\.m?js$/.test(file)) return { format: 'module', source: files[file], shortCircuit: true };
  return next(url, context);
}
