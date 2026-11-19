import {loadContentTable, contentText, userText, uiFormat, uiSlice, uiPlain, drawUiText} from '/js/shared/ui_text.js';
import {checkBoardText} from '/js/shared/board_text.js';

// Film-only enlargement of authenticated NQ identity rows. The release tag policy is untouched.
export async function createFilmTags(hp, identities) {
  const roles = await loadContentTable('content/nq/roles.json');
  const words = identities.map(r => r.given || r.name).join(' ');
  await Promise.all([document.fonts.load('700 48px "Be Vietnam Pro"', words), document.fonts.load('500 28px "Be Vietnam Pro"', words)]);
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', {alpha: false});
  const vector = new hp.THREE.Vector3(), eye = new hp.THREE.Vector3(), foot=new hp.THREE.Vector3(),head=new hp.THREE.Vector3();
  const box=new hp.THREE.Box3(),backdrop=hp.scene.getObjectByName('nq_tribute_stage');
  const roleText = contentText(roles, 'nametag.alumni'), yearsText = contentText(roles, 'nametag.alumniYears');
  const suffix = uiSlice(yearsText, uiPlain(roleText).length + 3, uiPlain(yearsText).length);
  const rows = identities.map(row => ({...row, nameText: userText(checkBoardText(row.given || row.name, {freeSay: true})),
    yearText: uiFormat(suffix, {khoa: row.khoa})}));
  if (rows.some(r => !r.nameText)) throw new Error('Film identity failed the game text moderator');
  let last = {};
  function composite(avatars, {show = true, shotId, opacity=1, onlyIds=null} = {}) {
    const source = hp.renderer.domElement, width = source.width, height = source.height;
    if (canvas.width !== width || canvas.height !== height) {canvas.width = width; canvas.height = height;}
    ctx.drawImage(source, 0, 0);
    const scale = height / 1080, candidates = [];
    let headline=null,tallAvatars=0;
    if(backdrop) {
      box.setFromObject(backdrop);const points=[];
      for(const x of [box.min.x,box.max.x])for(const z of [box.min.z,box.max.z])for(const y of [box.max.y-1.25,box.max.y-.15]) {
        vector.set(x,y,z).project(hp.camera);if(vector.z<=1)points.push([(vector.x+1)*width/2,(1-vector.y)*height/2]);
      }
      if(points.length){const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);headline={x:Math.min(...xs)-4*scale,y:Math.min(...ys)-4*scale,w:Math.max(...xs)-Math.min(...xs)+8*scale,h:Math.max(...ys)-Math.min(...ys)+8*scale};}
    }
    for (const row of rows) {
      if(onlyIds&&!onlyIds.includes(row.netId))continue;
      const a = row.self ? {sel:hp.player.group.visible,x:hp.pState.pos.x,y:hp.pState.pos.y,z:hp.pState.pos.z} : avatars.debug(row.netId);
      if (!show || !a?.sel || !Number.isFinite(a.x)) continue;
      vector.set(a.x, a.y + (shotId==='f06_anh_lop'||shotId==='f04_bang_tri_an'?.45:1.84), a.z);
      eye.copy(vector).applyMatrix4(hp.camera.matrixWorldInverse);
      const depth = -eye.z;
      vector.project(hp.camera);
      if (depth < (row.self ? .8 : 2.5) || depth > 44 || vector.z > 1 || Math.abs(vector.x) > .96 || Math.abs(vector.y) > .88) continue;
      foot.set(a.x,a.y,a.z).project(hp.camera);head.set(a.x,a.y+1.65,a.z).project(hp.camera);
      if(Math.abs(head.y-foot.y)/2>=.12)tallAvatars++;
      const x = (vector.x + 1) * width / 2, y = (1 - vector.y) * height / 2;
      candidates.push({row, depth, x, y});
    }
    candidates.sort((a, b) => a.depth - b.depth || a.row.netId - b.row.netId);
    const placed = [];
    let hero = 0, clipped = 0, decluttered = 0;
    for (const c of candidates) {
      if(hero>=12)break;
      // Prioritize twelve readable plates; suppress secondary overlaps in the tall frame.
      const compact=shotId==='f06_anh_lop';
      const large=!compact&&hero<12;
      const font = (compact||large ? 23 : Math.max(6, 12 - c.depth * .2)) * scale, small = (compact||large ? 11 : 6) * scale;
      ctx.font = `700 ${font}px "Be Vietnam Pro"`;
      const nameWidth = ctx.measureText(uiPlain(c.row.nameText)).width;
      const capHeight = ctx.measureText('H').actualBoundingBoxAscent;
      ctx.font = `500 ${small}px "Be Vietnam Pro"`;
      const w = Math.max(nameWidth, ctx.measureText(uiPlain(c.row.yearText)).width) + 10 * scale;
      const h = font * 1.1 + small * 1.1 + 6 * scale;
      let x = c.x - w / 2, y = c.y - h - 5 * scale;
      x = Math.max(3 * scale, Math.min(width - w - 3 * scale, x));
      const overlaps = yy => [...placed,...(headline?[headline]:[])].some(p => x < p.x + p.w + 3 * scale && x + w + 3 * scale > p.x && yy < p.y + p.h + 3 * scale && yy + h + 3 * scale > p.y);
      const originY = y;
      const lifts=compact?0:shotId==='f01_cong_mo'?2:large?7:0;
      for (let attempt = 0; attempt < lifts && overlaps(y); attempt++) y -= h + 3 * scale;
      if(overlaps(y)){decluttered++;continue;}
      if (y < height * .12) {clipped++;continue;}
      if (y + h > height * .88) {y = height * .88 - h; clipped++;}
      placed.push({x, y, w, h});
      ctx.globalAlpha=opacity*Math.min(1,(44-c.depth)/4);
      ctx.fillStyle = large||compact ? 'rgba(17,24,49,.82)' : 'rgba(17,24,49,.60)';
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 7 * scale); ctx.fill();
      ctx.strokeStyle = 'rgba(233,195,108,.35)'; ctx.lineWidth = scale; ctx.stroke();
      if (originY - y > 5 * scale && large) {ctx.beginPath();ctx.moveTo(c.x, y + h);ctx.lineTo(c.x, c.y);ctx.stroke();}
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.font = `700 ${font}px "Be Vietnam Pro"`;ctx.fillStyle = '#fff5df';
      drawUiText(ctx, c.row.nameText, x + w / 2, y + font * 1.03 + 3 * scale);
      ctx.font = `500 ${small}px "Be Vietnam Pro"`;ctx.fillStyle = '#dce4ff';
      drawUiText(ctx, c.row.yearText, x + w / 2, y + h - 6 * scale);
      if (capHeight / scale >= 16.5) hero++;
    }
    ctx.globalAlpha=1;
    last = {visibleAvatars:candidates.length,tallAvatars,headlineProtected:!!headline, visible: placed.length, hero, decluttered, safeAreaAdjustments: clipped, font: 'Be Vietnam Pro', draftNameFont:23,
      requiredCapAt1440: 22, scale, shotId};
    return canvas.toDataURL('image/png').split(',')[1];
  }
  return {composite, stats: () => ({...last})};
}
