import {loadContentTable, contentText, userText, uiFormat, uiSlice, uiPlain, drawUiText} from '/js/shared/ui_text.js';
import {checkBoardText} from '/js/shared/board_text.js';
import {openingPose,OPENING} from './opening.mjs';

// Film-only enlargement of authenticated NQ identity rows. The release tag policy is untouched.
export async function createFilmTags(hp, identities, finalPositions=null) {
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
  let last = {},fixed=null;
  function composite(avatars, {show = true, shotId, opacity=1, onlyIds=null,frame=0} = {}) {
    const source = hp.renderer.domElement, width = source.width, height = source.height;
    if (canvas.width !== width || canvas.height !== height) {canvas.width = width; canvas.height = height;}
    ctx.drawImage(source, 0, 0);
    const scale = height / 1080, candidates = [];
    const locked=shotId==='f01_cong_mo';
    if(locked&&!fixed) {
      const camera=hp.camera.clone(),pose=openingPose(299),pool=[],placed=[];
      camera.position.set(...pose.pos);camera.lookAt(...pose.look);camera.updateMatrixWorld(true);
      for(const row of rows) {
        const a=finalPositions?.find(p=>p.netId===row.netId)??avatars.debug(row.netId);if(!a||a.spd>0)continue;
        vector.set(a.x,a.y+1.84,a.z);eye.copy(vector).applyMatrix4(camera.matrixWorldInverse);vector.project(camera);
        if(-eye.z<3||-eye.z>44||Math.abs(vector.x)>.84||Math.abs(vector.y)>.68)continue;
        pool.push({row,depth:-eye.z,x:(vector.x+1)*width/2,y:(1-vector.y)*height/2});
      }
      pool.sort((a,b)=>a.depth-b.depth||a.row.netId-b.row.netId);
      fixed=[];
      for(const c of pool) {
        ctx.font=`700 ${20*scale}px "Be Vietnam Pro"`;
        const nw=ctx.measureText(uiPlain(c.row.nameText)).width;
        ctx.font=`500 ${10*scale}px "Be Vietnam Pro"`;
        const w=Math.max(nw,ctx.measureText(uiPlain(c.row.yearText)).width)+10*scale,h=39*scale;
        if(c.x-w/2<8*scale||c.x+w/2>width-8*scale)continue;
        let lift=0;
        const overlaps=()=>placed.some(p=>Math.abs(c.x-p.x)<(w+p.w)/2+4*scale&&Math.abs(c.y-lift-p.y)<h+4*scale);
        while(overlaps()&&lift<2*(h+4*scale))lift+=h+4*scale;
        if(overlaps()||c.y-lift-h<height*.12)continue;
        placed.push({x:c.x,y:c.y-lift,w});fixed.push({id:c.row.netId,lift,exit:null});
        if(fixed.length===14)break;
      }
    }
    let headline=null,tallAvatars=0;
    if(backdrop) {
      box.setFromObject(backdrop);const points=[];
      for(const x of [box.min.x,box.max.x])for(const z of [box.min.z,box.max.z])for(const y of [box.max.y-1.25,box.max.y-.15]) {
        vector.set(x,y,z).project(hp.camera);if(vector.z<=1)points.push([(vector.x+1)*width/2,(1-vector.y)*height/2]);
      }
      if(points.length){const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);headline={x:Math.min(...xs)-4*scale,y:Math.min(...ys)-4*scale,w:Math.max(...xs)-Math.min(...xs)+8*scale,h:Math.max(...ys)-Math.min(...ys)+8*scale};}
    }
    for (const row of rows) {
      const lock=locked?fixed.find(p=>p.id===row.netId):null;
      if(locked&&!lock)continue;
      if(onlyIds&&!onlyIds.includes(row.netId))continue;
      const a = row.self ? {sel:hp.player.group.visible,x:hp.pState.pos.x,y:hp.pState.pos.y,z:hp.pState.pos.z} : avatars.debug(row.netId);
      if (!show || !a?.sel || !Number.isFinite(a.x)) continue;
      vector.set(a.x, a.y + (shotId==='f06_anh_lop'||shotId==='f04_bang_tri_an'?.45:1.84), a.z);
      eye.copy(vector).applyMatrix4(hp.camera.matrixWorldInverse);
      const depth = -eye.z;
      vector.project(hp.camera);
      const outside=depth<(row.self?.8:2.5)||depth>44||vector.z>1||Math.abs(vector.x)>.96||Math.abs(vector.y)>.88;
      if(!locked&&outside)continue;
      if(locked&&frame>=OPENING.fadeStart&&outside&&lock.exit===null)lock.exit=frame;
      const fade=lock?.exit===null||!lock?1:Math.max(0,1-(frame-lock.exit)/12);
      if(locked&&!fade)continue;
      foot.set(a.x,a.y,a.z).project(hp.camera);head.set(a.x,a.y+1.65,a.z).project(hp.camera);
      if(Math.abs(head.y-foot.y)/2>=.12)tallAvatars++;
      const x = (vector.x + 1) * width / 2, y = (1 - vector.y) * height / 2;
      candidates.push({row, depth, x, y,lock,fade});
    }
    candidates.sort((a, b) => locked?fixed.indexOf(a.lock)-fixed.indexOf(b.lock):a.depth-b.depth||a.row.netId-b.row.netId);
    const placed = [];
    let hero = 0, clipped = 0, decluttered = 0;
    for (const c of candidates) {
      if(hero>=(locked?14:12))break;
      // Prioritize twelve readable plates; suppress secondary overlaps in the tall frame.
      const compact=shotId==='f06_anh_lop';
      const large=!compact&&(locked||hero<12);
      const font = (locked?20:compact||large ? 23 : Math.max(6, 12 - c.depth * .2)) * scale, small = (locked?10:compact||large ? 11 : 6) * scale;
      ctx.font = `700 ${font}px "Be Vietnam Pro"`;
      const nameWidth = ctx.measureText(uiPlain(c.row.nameText)).width;
      const capHeight = ctx.measureText('H').actualBoundingBoxAscent;
      ctx.font = `500 ${small}px "Be Vietnam Pro"`;
      const w = Math.max(nameWidth, ctx.measureText(uiPlain(c.row.yearText)).width) + 10 * scale;
      const h = font * 1.1 + small * 1.1 + 6 * scale;
      let x = c.x - w / 2, y = c.y - h - 5 * scale;
      if(locked)y-=c.lock.lift;
      else x = Math.max(3 * scale, Math.min(width - w - 3 * scale, x));
      const overlaps = yy => [...placed,...(headline?[headline]:[])].some(p => x < p.x + p.w + 3 * scale && x + w + 3 * scale > p.x && yy < p.y + p.h + 3 * scale && yy + h + 3 * scale > p.y);
      const originY = y;
      const lifts=locked||compact?0:large?7:0;
      for (let attempt = 0; attempt < lifts && overlaps(y); attempt++) y -= h + 3 * scale;
      if(!locked&&overlaps(y)){decluttered++;continue;}
      if (!locked&&y < height * .12) {clipped++;continue;}
      if (!locked&&y + h > height * .88) {y = height * .88 - h; clipped++;}
      placed.push({x, y, w, h});
      ctx.globalAlpha=opacity*(locked?c.fade:Math.min(1,(44-c.depth)/4));
      ctx.fillStyle = large||compact ? 'rgba(17,24,49,.82)' : 'rgba(17,24,49,.60)';
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 7 * scale); ctx.fill();
      ctx.strokeStyle = 'rgba(233,195,108,.35)'; ctx.lineWidth = scale; ctx.stroke();
      if ((locked&&c.lock.lift>5*scale||originY-y>5*scale)&&large) {ctx.beginPath();ctx.moveTo(c.x, y + h);ctx.lineTo(c.x, c.y);ctx.stroke();}
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.font = `700 ${font}px "Be Vietnam Pro"`;ctx.fillStyle = '#fff5df';
      drawUiText(ctx, c.row.nameText, x + w / 2, y + font * 1.03 + 3 * scale);
      ctx.font = `500 ${small}px "Be Vietnam Pro"`;ctx.fillStyle = '#dce4ff';
      drawUiText(ctx, c.row.yearText, x + w / 2, y + h - 6 * scale);
      if (capHeight / scale >= 16.5) hero++;
    }
    ctx.globalAlpha=1;
    last = {visibleAvatars:candidates.length,tallAvatars,headlineProtected:!locked&&!!headline, visible: placed.length, hero, decluttered, safeAreaAdjustments: clipped, font: 'Be Vietnam Pro', draftNameFont:locked?20:23,
      requiredCapAt1440: locked?null:22, scale, shotId,...(locked?{fixedIds:fixed.map(p=>p.id),plates:candidates.map(c=>({id:c.row.netId,x:c.x/scale,y:c.y/scale-c.lock.lift/scale,alpha:opacity*c.fade})),opacity}: {})};
    return canvas.toDataURL('image/png').split(',')[1];
  }
  return {composite, stats: () => ({...last})};
}
