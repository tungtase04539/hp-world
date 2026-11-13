import json from '../../../content/nq/roles.json' with {type:'json'};
import {contentTable, contentText, uiFormat, uiPlain, drawUiText} from '../../shared/ui_text.js';
import {parseKhoa} from './identity.js';

const ROLES = contentTable(json, 'content/nq/roles.json');

export function createNqNametag({THREE, parent, lang = 'vi', makeCanvas = () => globalThis.document.createElement('canvas')} = {}) {
  let sprite = null, texture = null, material = null, canvas = null, ctx = null;
  let last = null, disposed = false, redraws = 0, disposedTextures = 0, disposedMaterials = 0;
  function hide() {
    if (sprite) parent.remove(sprite);
    if (texture) { texture.dispose(); disposedTextures++; }
    if (material) { material.dispose(); disposedMaterials++; }
    if (canvas) { canvas.width = 1; canvas.height = 1; }
    sprite = texture = material = canvas = ctx = null;
    last = null;
  }
  function update(record, inSchool) {
    if (disposed) return false;
    if (!inSchool || !['student','alumni'].includes(record?.role)) { hide(); return false; }
    const language = typeof lang === 'function' ? lang() : lang;
    const khoa = parseKhoa(record.khoa, record.at ?? Date.now(), record.role).khoa;
    const key = record.role === 'student' ? 'nametag.student' : khoa ? 'nametag.alumniYears' : 'nametag.alumni';
    const label = uiFormat(contentText(ROLES, key, language), khoa && record.role === 'alumni' ? {khoa} : {});
    const plain = uiPlain(label);
    if (plain === last) return true;
    if (!sprite) {
      canvas = makeCanvas(); canvas.width = 512; canvas.height = 128;
      ctx = canvas.getContext('2d');
      if (!ctx) { hide(); return false; }
      texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      material = new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false});
      sprite = new THREE.Sprite(material);
      sprite.position.set(0,2.15,0);
      sprite.scale.set(3.2,0.8,1);
      parent.add(sprite);
    }
    ctx.clearRect(0,0,512,128);
    ctx.fillStyle = 'rgba(22,43,38,0.86)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(8,24,496,80,18); else ctx.rect(8,24,496,80);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,253,245,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // A 64px text cell with ample accent headroom, following the shared atlas rules.
    ctx.font = '600 36px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fffdf5';
    drawUiText(ctx, label, 256, 64, 480);
    texture.needsUpdate = true;
    last = plain; redraws++;
    return true;
  }
  function dispose() { hide(); disposed = true; }
  function stats() { return {sprites:sprite ? 1 : 0,textures:texture ? 1 : 0,materials:material ? 1 : 0,redraws,disposedTextures,disposedMaterials}; }
  return {update, dispose, stats};
}
