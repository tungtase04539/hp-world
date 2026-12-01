import json from '../../../content/nq/roles.json' with {type:'json'};
import boardJson from '../../../content/nq/board_templates.json' with {type:'json'};
import {contentTable, contentText, userText, uiFormat, uiPlain, uiSlice, uiJoin, drawUiText} from '../../shared/ui_text.js';
import {checkBoardText} from '../../shared/board_text.js';
import {gradeOf} from '../../shared/school_year.js';
import {parseKhoa,NQ_RULES} from './identity.js';

const ROLES = contentTable(json, 'content/nq/roles.json');
const FONT = '"Segoe UI", "Noto Sans", Roboto, system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';

export function createNqNametag({THREE, parent, lang = 'vi', rules=NQ_RULES, night=()=>0, hidden=()=>false, now=Date.now,
  moderate=s=>checkBoardText(s,{freeSay:true,schoolNames:boardJson.schoolNames}),makeCanvas = () => globalThis.document.createElement('canvas')} = {}) {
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
  // NQQA1: the player's own tag is 3.2 m wide; with the camera pulled in (rooms,
  // walls, selfie distance) it covered the middle of the screen. Shrink it with
  // the camera distance; callers that pass no distance keep the full size.
  function fitCamera(distance) {
    if (!sprite || !Number.isFinite(distance)) return;
    const k = Math.max(.42, Math.min(1, distance / 14));
    sprite.scale.set(3.2 * k, 1.0 * k, 1);
    sprite.position.y = 1.75 + .5 * k + .04 * (1 - k);
  }
  // NQMISC2: sprites use 1.18/exposure (post.js), bloom starts at .87/exposure.
  // Finish the smooth fade before main enables bloom (night > .04):
  // .70 * 1.18 = .826 stays below that threshold at every exposure.
  function tone() {
    const n=Number(typeof night==='function'?night():night);
    const t=Math.max(0,Math.min(1,(Number.isFinite(n)?n:0)/.04));
    material?.color?.setScalar(1-.30*t*t*(3-2*t));
  }
  function update(record, inSchool, cameraDistance) {
    if (disposed) return false;
    if(hidden()){if(sprite)sprite.visible=false;return false;}
    if (!inSchool || !['student','alumni'].includes(record?.role)) { hide(); return false; }
    const language = typeof lang === 'function' ? lang() : lang;
    const khoa = parseKhoa(record.khoa, record.at ?? now(), record.role,rules).khoa;
    const grade=record.role==='student'&&khoa?gradeOf(khoa,now(),rules):null;
    const key = record.role === 'student' ? (khoa?'nametag.studentYears':'nametag.student') : khoa ? 'nametag.alumniYears' : 'nametag.alumni';
    const label = uiFormat(contentText(ROLES, key, language), khoa ? (record.role==='student'?{khoa,grade}:{khoa}) : {});
    const signature=JSON.stringify([record.role,record.name,khoa,grade,language]);
    if(sprite){sprite.visible=true;fitCamera(cameraDistance);tone();}
    if (signature === last) return true;
    let verdict;
    try{verdict=moderate(record.name);}catch{/* A refused name leaves the role/cohort line. */}
    const candidate=verdict?.ok&&typeof record.name==='string'&&verdict.text===record.name.normalize('NFC')?verdict.text:undefined;
    const name=userText(checkBoardText(candidate,{freeSay:true,schoolNames:boardJson.schoolNames}));
    if (!sprite) {
      canvas = makeCanvas(); canvas.width = 512; canvas.height = 160;
      ctx = canvas.getContext('2d');
      if (!ctx) { hide(); return false; }
      texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      material = new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false});
      sprite = new THREE.Sprite(material);
      sprite.position.set(0,2.25,0);
      sprite.scale.set(3.2,1.0,1);
      parent.add(sprite);
      fitCamera(cameraDistance);tone();
    }
    ctx.clearRect(0,0,512,160);
    ctx.fillStyle = 'rgba(22,43,38,0.86)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(8,8,496,144,18); else ctx.rect(8,8,496,144);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,253,245,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fffdf5';
    function fit(text,weight,size) {
      ctx.font=weight+' '+size+'px '+FONT;
      while(size>24&&ctx.measureText(uiPlain(text)).width>480){size-=2;ctx.font=weight+' '+size+'px '+FONT;}
      if(ctx.measureText(uiPlain(text)).width<=480)return uiPlain(text).length;
      let end=[...uiPlain(text)].length;
      let clipped=text;
      do{end--;clipped=uiJoin([uiSlice(text,0,end),contentText(ROLES,'nametag.ellipsis',language)],'');}while(end>0&&ctx.measureText(uiPlain(clipped)).width>480);
      while(end>0&&uiPlain(uiSlice(text,end-1,end)).trim()==='')end--;
      return end;
    }
    if(name){
      const end=fit(name,600,40);
      const line=end<uiPlain(name).length?uiJoin([uiSlice(name,0,end),contentText(ROLES,'nametag.ellipsis',language)],''):name;
      drawUiText(ctx,line,256,50,480);
    }
    const end=fit(label,500,28);
    const line=end<uiPlain(label).length?uiJoin([uiSlice(label,0,end),contentText(ROLES,'nametag.ellipsis',language)],''):label;
    drawUiText(ctx,line,256,name?111:80,480);
    texture.needsUpdate = true;
    last = signature; redraws++;
    return true;
  }
  function dispose() { hide(); disposed = true; }
  function stats() { return {sprites:sprite ? 1 : 0,textures:texture ? 1 : 0,materials:material ? 1 : 0,redraws,disposedTextures,disposedMaterials}; }
  return {update, dispose, stats};
}
