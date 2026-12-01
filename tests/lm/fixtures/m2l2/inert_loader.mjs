import fs from 'node:fs';

const ownURL = new URL('../../../../js/lm/ds_baodai.js', import.meta.url).href;
const data = source => 'data:text/javascript,' + encodeURIComponent(source);
export async function resolve(spec, context, next) {
  if (context.parentURL === ownURL && spec === './kit.js') {
    const source = fs.readFileSync(new URL(ownURL), 'utf8');
    const declarations = [];
    for (const match of source.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]\.\/kit\.js['"]/g)) {
      for (const raw of match[1].split(',')) {
        const name = raw.trim().split(/\s+as\s+/)[0];
        declarations.push(name === 'COL' ? 'export const COL = {tileRed:0xa65440};' :
          name === 'HI' ? 'export const HI=true;' :
          `export function ${name}(){globalThis.__m2l2Count.kit++;return {};}`);
      }
    }
    return { url: data(declarations.join('\n')), shortCircuit: true };
  }
  if (context.parentURL === ownURL && spec === 'three') {
    return { url: data(['Material', 'MeshLambertMaterial', 'MeshBasicMaterial', 'BufferGeometry', 'BoxGeometry', 'Vector2', 'Vector3', 'Color'].map(name =>
      `export class ${name}{constructor(){globalThis.__m2l2Count.${/Material/.test(name) ? 'material' : 'geometry'}++;}}`).join('\n')), shortCircuit: true };
  }
  return next(spec, context);
}
