// LMSIGN1: local-only GPU survey; run through gpulock. Ephemeral HTTP port.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawn} from 'node:child_process';
import {openGame,args} from './launch.mjs';

const A=args(),root=path.resolve(fileURLToPath(new URL('../../',import.meta.url)));
const out=path.resolve(A.get('out','E/LMSIGN1')),phase=A.get('phase','after');
fs.mkdirSync(out,{recursive:true});
const mime={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm'};
const ref=A.get('ref',''),old=new Map();
// Entrance metadata has no geometry effect. Restore the pinned host entry to
// capture the actual old signs/card while retaining the survey's new probes.
if(ref)for(const file of ['js/main.js','index.html'])old.set('/'+file,execFileSync('git',['show',`${ref}:${file}`],{cwd:root,timeout:10000,maxBuffer:4<<20}));
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost'),rel=url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname);
  const evidence=rel.startsWith('/__evidence__/'),base=evidence?out:root,file=path.resolve(base,'.'+(evidence?rel.slice(13):rel));
  if(!file.startsWith(base+path.sep)){res.writeHead(403);res.end();return;}
  if(old.has(rel)){res.setHeader('content-type',mime[path.extname(file)]);res.end(old.get(rel));return;}
  fs.readFile(file,(error,data)=>{if(error)console.error('LMSIGN1_MISSING '+rel);res.writeHead(error?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});res.end(error?'':data);});
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const port=server.address().port;
const captures=['opera','postoffice','station','market','nhaken','quanhoa','museum','cathedral','dennghe','viettiep','svd_lachtray','thptnq'];
const results=[];
try {
  if(A.has('diag')){
    const code=await new Promise(resolve=>{const child=spawn(process.execPath,['tools/diag.mjs','--port',String(port),'--server','off','--settle','6000'],{cwd:root,stdio:'inherit',env:process.env});child.on('exit',resolve);});process.exitCode=code;
  }else for(const tier of A.get('tiers','3,1').split(',').map(Number)){
    const g=await openGame({port,quality:'',extra:`&qaTier=${tier}&server=off&time=12&timefreeze=1`,mobile:tier===1,viewport:tier===1?{width:932,height:430}:{width:1280,height:720},deviceScaleFactor:1,seed:18011,blockServiceWorkers:true,initialStorage:{'hp3d.nq.role.v1':JSON.stringify({role:'guest',at:Date.now()})}});
    try{
      if(!g.hpReadyMs)throw Error('World did not boot: '+g.errors.join('; '));
      await g.pg.waitForFunction(()=>window.__hp.world.lmProc.pending===0&&!window.__hp.world.placeSignsPending,null,{timeout:180000});
      const survey=await g.pg.evaluate(async()=>{
        const hp=window.__hp,w=hp.world;
        const {LANDMARKS}=await import('/js/landmarks.js'),{LM,LM_FACE}=await import('/js/mapdata.js');
        const {LM_MODULES,LM_OPT_IN}=await import('/js/lm/registry.js');
        const {placeAnchors,worldProbe}=await import('/js/lm/place_signs.js');
        const {initClearance,releaseClearance,nearestStreet}=await import('/js/clearance.js');
        const {ROADS_DT,BRIDGE_WAYS,ELEVATED_RI}=await import('/js/terrain.js');
        const {footSurfaceY}=await import('/js/world.js');
        const decks=new Set(BRIDGE_WAYS.filter(b=>b.kind==='deck').flatMap(b=>b.ri));
        initClearance({ROADS_DT:ROADS_DT.filter((r,i)=>!ELEVATED_RI.has(i)||decks.has(i)),surfaceAt:w.roadNet.surfaceAt,groundHeight:w.groundHeight});
        const anchors=placeAnchors(w,LANDMARKS.filter(l=>Math.hypot(l.x,l.z)<=hp.PLAY_RADIUS).map(l=>({lm:l})),hp.PLAY_RADIUS),probe=worldProbe(w,footSurfaceY,hp.scene);
        const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a[0]*b[0]+a[1]*b[1])))*180/Math.PI;
        const rows=LANDMARKS.map(l=>{const a=anchors.find(a=>a.id===l.id),p=[l.x,l.z],q=a?probe(...p,a):null,dx=a?p[0]-a.entrance[0]:0,dz=a?p[1]-a.entrance[1]:0,d=Math.hypot(dx,dz),current=w.placeSigns?.audit.find(r=>r.id===l.id),legacyNormal=l.id==='opera'&&w.operaDisplays?.boards?new hp.THREE.Vector2(LM.opera[0]+LM_FACE.opera[0]*15-p[0],LM.opera[1]+LM_FACE.opera[1]*15-p[1]).normalize().toArray():[0,1],n=current?.normal||legacyNormal,y=current?.y??w.groundHeight(...p);return {id:l.id,name:l.name.vi,live:Math.hypot(...p)<=hp.PLAY_RADIUS,position:p,entrance:a?.entrance,entranceDistance:a?d:null,sideOffset:a?dx*a.normal[1]-dz*a.normal[0]:null,bearingError:a&&d?angle([dx/d,dz/d],a.normal):null,facingError:a?angle(n,a.normal):null,behind:a?dx*a.normal[0]+dz*a.normal[1]<0:null,height:y,groundError:q?Math.abs(y-q.y):null,floating:q?y-q.y>.025:null,surface:q,street:nearestStreet(...p,80)};});
        const after=(w.placeSigns?.audit||[]).map((r,i)=>{const measured=probe(...r.position,r),matrix=new hp.THREE.Matrix4(),n=new hp.THREE.Vector3(0,0,1);w.placeSigns.mesh.getMatrixAt(i,matrix);n.transformDirection(matrix);return {...r,measured,groundError:Math.abs(r.y-measured.y),facingError:angle([n.x,n.z],r.normal)};});
        releaseClearance();const alias={nhahat:'opera',baotang:'museum',nhatho:'cathedral',buudien:'postoffice',ga:'station'};
        const oldMeshes=[];hp.scene.traverse(o=>{const p=o.geometry?.parameters;if(!o.isMesh||o.name||!p)return;if((o.geometry.type==='CylinderGeometry'&&p.radiusTop===.12&&p.radiusBottom===.15&&p.height===2.2)||(o.geometry.type==='BoxGeometry'&&p.width===2.4&&p.height===1.2&&p.depth===.16)||(o.geometry.type==='CircleGeometry'&&p.radius===.34))oldMeshes.push({position:o.position.toArray(),triangles:o.geometry.index.count/3,visible:o.visible});});
        const embeddedBoards=[];
        for(const [id,lx,lz] of [['lechan',-11,19.6]]){const plan=w.lmProc.planned[id],a=anchors.find(a=>a.id===id);if(!plan||!a)continue;const f=plan.frame,c=Math.cos(f.th),s=Math.sin(f.th),p=[f.ox+lx*c+lz*s,f.oz-lx*s+lz*c],dx=p[0]-a.entrance[0],dz=p[1]-a.entrance[1];embeddedBoards.push({id:id+'-embedded',landmark:id,position:p,entrance:a.entrance,entranceDistance:Math.hypot(dx,dz),sideOffset:dx*a.normal[1]-dz*a.normal[0],facingError:angle([s,c],a.normal),removed:!!w.placeSigns,source:'js/lm/lechan.js: freestanding two-post information board; plinth inscription retained'});}
        return {tier:hp.tier,rows,embeddedBoards,operaDisplays:{triangles:(hp.scene.getObjectByName('opera_displays')?.geometry.index.count||0)/3,retiredTriangles:w.placeSigns?.retiredOperaTriangles||0,legacyPosition:w.placeSigns?.legacyOperaPosition||rows.find(r=>r.id==='opera')?.position},anchors:anchors.map(({old,...a})=>a),registry:Object.keys(LM_MODULES).map(id=>({id,key:alias[id]||id,optIn:LM_OPT_IN.includes(id),live:!!w.lmProc.planned[id]||LANDMARKS.some(l=>l.id===(alias[id]||id)&&Math.hypot(l.x,l.z)<=hp.PLAY_RADIUS),renderMode:w.lmProc.planned[id]?'procedural':'legacy',frame:w.lmProc.planned[id]?.frame,entrance:w.lmProc.planned[id]?.info?.entrance})),LM,LM_FACE,signs:after,unplaced:w.placeSigns?.unplaced||[],retiredBakedTriangles:w.placeSigns?.retiredBakedTriangles||0,oldMeshes,diag:hp.diag()};
      });
      fs.writeFileSync(path.join(out,`${phase}-tier${tier}-survey.json`),JSON.stringify(survey,null,2));
      await g.pg.evaluate(s=>{window.__lmsignSurvey=s;},survey);
      if(A.has('probe')){
        const samples=await g.pg.evaluate(()=>{const hp=window.__hp,ray=new hp.THREE.Raycaster(),out=[];ray.camera=hp.camera;
          for(const a of window.__lmsignSurvey.anchors){const samples=[];for(const along of [1,5,10,20,30,40,50,60,80]){const x=a.entrance[0]+a.normal[0]*along+a.normal[1]*2,z=a.entrance[1]+a.normal[1]*along-a.normal[0]*2;ray.set(new hp.THREE.Vector3(x,3.3,z),new hp.THREE.Vector3(0,-1,0));ray.far=2;
            samples.push({along,x,z,free:hp.world.isFree(x,z,.9),surface:hp.world.roadNet.surfaceAt(x,z),hits:ray.intersectObjects(hp.scene.children,true).filter(h=>!h.object.isSprite&&h.object.name!=='place_signs').slice(0,4).map(h=>({name:h.object.name,material:(Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material)?.name,y:h.point.y,normal:h.face?.normal.y}))});}out.push({id:a.id,samples});}return out;});
        fs.writeFileSync(path.join(out,phase+'-approach-probes.json'),JSON.stringify(samples,null,2));continue;
      }
      await g.cleanUI();
      await g.pg.addStyleTag({content:'#coach-overlay,#resident-coach,.dot3q-onboarding,.dot3q-guide,.u3-coach,.tutorial-tip{display:none!important}'});
      const ids=A.has('ids')?A.get('ids').split(','):A.has('all')?[...new Set([...survey.rows.filter(r=>r.live).map(r=>r.id),...survey.anchors.map(r=>r.id),...captures])]:captures;
      for(const hour of tier===3?[12,21]:[12])for(const id of ids){
        const view=await g.pg.evaluate(({id,hour,distance})=>{const hp=window.__hp,d=window.__lmsignSurvey,r=hp.world.placeSigns?.audit.find(r=>r.id===id),a=d.anchors.find(r=>r.id===id),row=d.rows.find(r=>r.id===id),p=r?.position||row?.position||a?.entrance;if(!p)return false;const n=r?.normal||a?.normal||[0,1],side=r?.sideOffset||0;hp.teleport(p[0]+n[0]*distance-n[1]*side,p[1]+n[1]*distance+n[0]*side,Math.atan2(n[0],n[1]),.035,.1);hp.setTime(hour/24);hp.player.group.visible=false;return true;},{id,hour,distance:Number(A.get('distance',10))});
        if(!view)continue;await g.pg.waitForTimeout(300);await g.pg.screenshot({path:path.join(out,`${phase}-t${tier}-${hour}-${id}.png`)});
      }
      // Prove the owner's original road position is empty too, not merely that
      // a second sign now exists beside the entrance.
      if(survey.signs.length)for(const hour of tier===3?[12,21]:[12]){
        await g.pg.evaluate(({p,hour})=>{const hp=window.__hp,a=window.__lmsignSurvey.anchors.find(a=>a.id==='opera');hp.teleport(p[0]+a.normal[0]*10,p[1]+a.normal[1]*10,Math.atan2(a.normal[0],a.normal[1]),.035,.1);hp.setTime(hour/24);hp.player.group.visible=false;},{p:survey.operaDisplays.legacyPosition,hour});
        await g.pg.waitForTimeout(300);await g.pg.screenshot({path:path.join(out,`${phase}-opera-old-road-t${tier}-${hour}.png`)});
        assert.equal(survey.operaDisplays.retiredTriangles,124,'retire the merged opera board');assert.ok(survey.operaDisplays.triangles>0,'retain the merged square flag');
      }
      await g.pg.evaluate(()=>{const hp=window.__hp;hp.teleport(0,52,0,.035,.1);hp.setTime(.5);hp.gfx.stats.start();});await g.pg.waitForTimeout(1800);
      const metrics=await g.pg.evaluate(()=>{const hp=window.__hp;let bytes;for(let i=0;i<20000;i++){bytes=hp.gfx.stats.bytes();if(!bytes.pending)break;}const result={frame:hp.gfx.stats.window(1200),memory:hp.renderer.info.memory,bytes,signs:hp.world.placeSigns?.budget||null};hp.gfx.stats.stop();return result;});
      const interaction=[];
      if(survey.signs.length&&A.has('cards')){
        if(tier===1){await g.pg.setViewportSize({width:932,height:430});await g.pg.waitForTimeout(250);}
        const position=async(distance=4)=>{await g.pg.evaluate(distance=>{const hp=window.__hp,r=hp.world.placeSigns.audit.find(r=>r.id==='opera');hp.world.placeSigns.card.close();hp.teleport(r.position[0]+r.normal[0]*distance,r.position[1]+r.normal[1]*distance,Math.atan2(r.normal[0],r.normal[1]),.035,.1);hp.setTime(.5);hp.player.group.visible=false;},distance);await g.pg.waitForTimeout(250);return g.pg.evaluate(()=>{const hp=window.__hp,r=hp.world.placeSigns.audit.find(r=>r.id==='opera'),p=new hp.THREE.Vector3(r.position[0],r.y+1.97,r.position[1]).project(hp.camera);return {x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2};});};
        const point=await position();await g.pg.mouse.move(point.x,point.y);await g.pg.mouse.down();await g.pg.mouse.move(point.x+65,point.y,{steps:5});await g.pg.mouse.up();await g.pg.waitForTimeout(100);
        interaction.push({test:'camera drag does not open reader',pass:!await g.pg.locator('#placeCard').evaluate(e=>e.open)});
        const far=await position(13);await g.pg.mouse.click(far.x,far.y);interaction.push({test:'tap beyond 12 m does not open reader',pass:!await g.pg.locator('#placeCard').evaluate(e=>e.open)});
        const near=await position();if(tier===1)await g.pg.touchscreen.tap(near.x,near.y);else await g.pg.mouse.click(near.x,near.y);interaction.push({test:'real screen tap opens reader',pass:await g.pg.locator('#placeCard').evaluate(e=>e.open)});
        await g.pg.evaluate(()=>window.__hp.world.placeSigns.card.close());await position(3);
        await g.pg.evaluate(()=>{for(const id of ['hud','prompt','touchControls']){const e=document.getElementById(id);if(e)e.style.display='';}});await g.pg.waitForTimeout(350);
        if(tier===1){interaction.push({test:'touch hand label',pass:(await g.pg.locator('#ctxBtn').getAttribute('data-hint'))==='Đọc biển'});await g.pg.locator('#ctxBtn').tap();}else await g.pg.keyboard.press('e');
        await g.pg.waitForTimeout(200);interaction.push({test:tier===1?'hand button opens reader':'E opens reader',pass:await g.pg.locator('#placeCard').evaluate(e=>e.open)});
        if(!await g.pg.locator('#placeCard').evaluate(e=>e.open))await g.pg.evaluate(()=>window.__hp.world.placeSigns.open('opera'));
        const before=await g.pg.evaluate(()=>window.__hp.pState.pos.toArray());await g.pg.keyboard.down('w');await g.pg.waitForTimeout(250);await g.pg.keyboard.up('w');const after=await g.pg.evaluate(()=>window.__hp.pState.pos.toArray());interaction.push({test:'modal blocks movement',pass:Math.hypot(...before.map((x,i)=>x-after[i]))<.01});
        for(const viewport of tier===1?[{width:430,height:932},{width:932,height:430}]:[{width:1280,height:720}]){
          await g.pg.setViewportSize(viewport);for(const language of ['vi','en']){
            await g.pg.evaluate(async language=>{(await import('/js/i18n.js')).setLang(language);},language);await g.pg.waitForTimeout(100);
            const layout=await g.pg.locator('#placeCard').evaluate(e=>{const r=e.getBoundingClientRect(),b=e.querySelector('button').getBoundingClientRect(),a=e.querySelector('article');return {role:e.getAttribute('role'),lang:e.lang,x:r.x,y:r.y,w:r.width,h:r.height,close:[b.width,b.height],focus:document.activeElement.tagName,body:[a.clientHeight,a.scrollHeight],viewport:[innerWidth,innerHeight]};});
            const pass=layout.role==='dialog'&&layout.lang===language&&layout.close.every(x=>x>=44)&&layout.x>=0&&layout.y>=0&&layout.x+layout.w<=viewport.width+.5&&layout.y+layout.h<=viewport.height+.5&&layout.focus==='BUTTON';interaction.push({test:`reader ${viewport.width}x${viewport.height} ${language}`,pass,layout});await g.pg.screenshot({path:path.join(out,`${phase}-card-${viewport.width}x${viewport.height}-${language}.png`)});
          }
        }
        await g.pg.keyboard.press('Escape');interaction.push({test:'Escape closes reader',pass:!await g.pg.locator('#placeCard').evaluate(e=>e.open)});
      }
      const row={phase,tier,gpu:g.gpu,errors:g.errors.filter(e=>e.startsWith('pageerror')),metrics,interaction};results.push(row);fs.writeFileSync(path.join(out,`${phase}-results.json`),JSON.stringify(results,null,2));console.log(JSON.stringify(row));
      if(survey.signs.length){assert.equal(survey.unplaced.length,0,'every live entrance has a safe sign');for(const r of survey.signs)assert.ok(!r.measured.road&&!r.measured.water&&!r.measured.insideSolid&&!r.measured.stairs&&!r.measured.crossing&&r.measured.kerbDistance>=.6&&r.groundError<.01&&r.facingError<30,r.id);}
      assert.ok(interaction.every(r=>r.pass),'reader interaction checks');assert.equal(row.errors.length,0,'page errors');
      // Contact sheets use the genuine GPU screenshots, never reconstructed art.
      await g.pg.goto('about:blank');
      for(const hour of tier===3?[12,21]:[12])for(const [suffix,entries] of [['',A.has('ids')?ids:captures.filter(id=>ids.includes(id))],...(A.has('all')?[['-all',ids]]:[])]){
        const width=400,height=tier===1?185:225;await g.pg.setViewportSize({width:width*3,height:(height+30)*Math.ceil(entries.length/3)});
        await g.pg.setContent(`<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#102e2b;color:#f5e9cd;font:16px system-ui;display:grid;grid-template-columns:repeat(3,${width}px)">${entries.map(id=>`<figure style="margin:0"><img style="display:block;width:${width}px;height:${height}px" src="data:image/png;base64,${fs.readFileSync(path.join(out,`${phase}-t${tier}-${hour}-${id}.png`)).toString('base64')}"><figcaption style="height:30px;padding-left:8px">${id} · ${phase} · T${tier} · ${hour}:00</figcaption></figure>`).join('')}</body></html>`);
        await g.pg.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0));await g.pg.screenshot({path:path.join(out,`${phase}-contact-t${tier}-${hour}${suffix}.png`)});
      }
    }finally{await g.close();}
  }
}finally{await new Promise(resolve=>server.close(resolve));}
