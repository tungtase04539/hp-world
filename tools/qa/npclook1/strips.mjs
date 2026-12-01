import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const cases = [
  ['room','P1','Cửa hàng · P1'],['room','P2','Cửa hàng · P2'],['room','P4','Cửa hàng · P4'],
  ['pour','P1','Bán hàng · rót nước'],['deliver','P2','Giao hàng · đứng tại chỗ'],
  ['carry','P3','Mang hàng · đứng tại chỗ'],['student','P5','Hướng dẫn viên Minh · đứng tại chỗ'],
  ['GREET','P3','Chào khách · P3'],['BREAK','P7','Nghỉ giữa ca · P7'],['exercise','P7','Tập thể dục · P7'],
  ['Talk','teacher','Giáo viên áo dài · trò chuyện'],['kite','kit','Người thả diều'],
  ['show','kit','Học sinh hội trường · đội hình'],['C3','P3','Biến thể C3 · lớp cử động tùy chọn'],
  ['workPose','kit','Dáng chờ dự phòng · không có nơi gọi'],
];

export async function makeStrips(browser,origin,out) {
  const sheet=[];
  for (const mode of ['before','after']) {
    const ctx=await browser.newContext({viewport:{width:300,height:260},serviceWorkers:'block'});
    try {
      await ctx.route('**/*',route=>{
        const u=new URL(route.request().url());
        if (u.origin!==origin) return route.abort();
        if(mode==='before'&&u.pathname.startsWith('/js/')) {
          const bytes=execFileSync('git',['show','a83588af3768ff11d6dad5cbdcebfac778f8439c:'+u.pathname.slice(1)],{maxBuffer:8<<20});
          return route.fulfill({contentType:'text/javascript',body:bytes});
        }
        return route.continue();
      });
      const page=await ctx.newPage();await page.goto(origin+'/strip.html');
      for (const [i,[kind,base,label]] of cases.entries()) {
        const result=await page.evaluate(async ({mode,kind,base,times,axis})=>{
          const T=await import('three');
          const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
          const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
          const {yawProbe}=await import('/tools/qa/npclook1/yaw.mjs');
          const {crowdDispatch,kiteIdle}=await import('/tools/qa/npclook1/crowd.mjs');
          const variant=await import('/js/npc_idle_variant.js');
          const fixed=mode==='after' ? await import('/js/npc_standing.js') : {};
          const dispatcher=crowdDispatch(await (await fetch('/js/npc4.js')).text(),variant,fixed.crowdStandingClips);
          const renderer=window.stripRenderer??=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
          renderer.setSize(200,152);renderer.setPixelRatio(1);renderer.outputColorSpace=T.SRGBColorSpace;
          const scene=new T.Scene();scene.background=new T.Color(0xdbe2de);
          scene.add(new T.HemisphereLight(0xffffff,0xb9b1a0,2.1));const sun=new T.DirectionalLight(0xfff3e3,2);
          sun.position.set(2.4,3.6,3);scene.add(sun);
          let model,probe,advance,duration,clipName;
          if(base==='kit'){
            const {makeHumanoid}=await import('/js/character.js');
            const rig=makeHumanoid({shirt:kind==='show'?0xf7f5ed:0xd1684a,shorts:0x343d4d,hat:kind==='kite'?'cap':null,backpack:0});
            if(rig.blob)rig.blob.visible=false;
            model=rig.group;probe=yawProbe(model,{hips:rig.hips,neck:rig.torso,head:rig.head});
            if(kind==='kite'){
              rig.armL.rotation.x=-.65;rig.armR.rotation.x=-.9;rig.foreL.rotation.x=-.4;rig.foreR.rotation.x=-.25;
              const pose=kiteIdle(await(await fetch('/js/life2.js')).text());
              duration=2*Math.PI/.7;advance=t=>pose({rig,x:7},t,{now:()=>t*1000});
            } else if(kind==='show'){
              const {poseAt}=await import('/js/nq/show/stage_show.js');
              duration=1.25;advance=t=>{
                const p=poseAt(1,12+t);
                rig.group.rotation.y=p.yaw-Math.PI/2;rig.torso.rotation.x=p.torso;rig.head.rotation.z=p.head;
                rig.armL.rotation.set(p.armLx,0,p.armL);rig.armR.rotation.set(p.armRx,0,p.armR);
                rig.foreL.rotation.x=p.foreL;rig.foreR.rotation.x=p.foreR;rig.legL.rotation.x=p.legL;rig.legR.rotation.x=p.legR;
              };
            } else {
              duration=2*Math.PI/.33;advance=t=>dispatcher.workPose({rig,role:{id:'01',base:'P2',loop:'wait'},state:'WORK'},t);
            }
            clipName=kind;
          } else {
            // tour_minh is story role 34, P5 look 2 with the named face.
            const skin=kind==='student'?'_l2_f1':'_l0_f0';
            const file=base==='teacher'?'/assets/nq/teacher/co_giao_aodai.glb.bin':'/assets/npc4_'+base+skin+'.glb';
            const g=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(file);
            model=g.scene;probe=yawProbe(model);let clip,pose;
            if(kind==='room')clip=(mode==='after'?(await fixed.prepareRoomResident(g)).animations:g.animations).find(c=>/idle|rest/i.test(c.name));
            else if(kind==='Talk'){
              const {createAodaiActor}=await import('/js/nq/teachers/aodai.js');
              class Mixer extends T.AnimationMixer {clipAction(c,...rest){if(c.name==='Talk')clip=c;return super.clipAction(c,...rest);} }
              const teacher=createAodaiActor({THREE:{...T,AnimationMixer:Mixer},source:g,teacherId:'nq_t03'});teacher.dispose();
            } else if(kind==='C3'){
              await variant.prepareMaleIdle(g,'C3');clip=g.maleIdleClip;pose=g.createMaleIdlePose(model,'resident-13');
            } else {
              const a={role:{id:'01',base,loop:kind},state:['BREAK','GREET'].includes(kind)?kind:'WORK',preset:{},walking:false};
              await dispatcher.prepare(g,a);a.maleIdleClip=g.maleIdleClip;dispatcher.bind(a,g,model);
              clip=a.clip;a.mixer.stopAllAction();a.mixer.uncacheRoot(model);
            }
            if(!clip)throw Error('Missing review clip '+kind);
            clipName=clip.name;duration=pose?44:clip.duration*(kind==='Talk'?2:1);
            const mixer=new T.AnimationMixer(model),action=mixer.clipAction(clip);
            if(kind==='Talk')action.setLoop(T.LoopPingPong,Infinity);action.play();
            advance=t=>{
              pose?.restore();mixer.setTime(t);
              if(pose){pose.copyFrom({time:t+1,influence:1});pose.apply(0,true);}
            };
          }
          // Track translation only. Framing, lens and world-space direction stay fixed.
          const head=model.getObjectByName('Head')??model.getObjectByName('head');
          const hips=model.getObjectByName('Hips')??model.getObjectByName('hips');
          const top=head.getWorldPosition(new T.Vector3()),hip=hips.getWorldPosition(new T.Vector3());
          const span=Math.abs(top.y-hip.y),target=top.clone().lerp(hip,.24);
          // Kit and GLB faces both look along +Z in the canonical rest.
          const camera=new T.PerspectiveCamera(32,200/152,span*.01,span*100);
          const offset=new T.Vector3(.25,.04,1).normalize().multiplyScalar(span*2.65);
          scene.add(model);
          const count=Math.ceil(duration*60);
          if(!times){
            const samples=[];
            for(let i=0;i<count;i++){const t=i/60;advance(t);samples.push(probe());}
            const range=k=>Math.max(...samples.map(s=>s[k]))-Math.min(...samples.map(s=>s[k]));
            axis=range('hips')>range('head')?'hips':'head';
            const values=samples.map(s=>s[axis]),lo=values.indexOf(Math.min(...values))/60,hi=values.indexOf(Math.max(...values))/60;
            const first=Math.min(lo,hi),second=Math.max(lo,hi);times=[first,second,first+duration];
          }
          const frames=times.map(t=>{
            advance(t);head.getWorldPosition(target).lerp(hips.getWorldPosition(hip),.24);
            camera.position.copy(target).add(offset);camera.lookAt(target);renderer.render(scene,camera);
            return {jpg:renderer.domElement.toDataURL('image/jpeg',.94),angle:probe()[axis]};
          });
          const gpu=renderer.getContext(),ext=gpu.getExtension('WEBGL_debug_renderer_info');
          const device=ext&&gpu.getParameter(ext.UNMASKED_RENDERER_WEBGL);
          if(!/Apple|Metal/.test(device))throw Error('Review needs Metal GPU');
          scene.traverse(o=>{o.geometry?.dispose();o.skeleton?.dispose();for(const m of [].concat(o.material??[])){for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose();}});
          return {frames,times,axis,clipName,timeOffset:kind==='show'?12:0};
        },{mode,kind,base,times:sheet[i]?.before.times,axis:sheet[i]?.before.axis});
        sheet[i]??={label};sheet[i][mode]=result;
      }
    } finally {await ctx.close();}
  }
  const page=await browser.newPage();
  try{
    await page.goto(origin+'/strip.html');
    const data=await page.evaluate(async rows=>{
      const c=document.createElement('canvas'),w=c.width=1376,hh=202;c.height=89+rows.length*(hh+27)+20;
      const d=c.getContext('2d');d.fillStyle='#f8f7f2';d.fillRect(0,0,w,c.height);
      d.fillStyle='#182c2a';d.font='600 29px Arial';d.fillText('NPCLOOK1  /  Hướng nhìn khi đứng',20,37);
      d.font='17px Arial';d.fillText('THÀNH PHỐ HẢI PHÒNG     ·     Cùng mô hình, hướng máy, ống kính và thời điểm · Khung hình bám theo vị trí',21,67);
      for(const [i,row] of rows.entries()){
        const y=87+i*(hh+27);d.fillStyle='#182c2a';d.fillRect(14,y,w-28,25);
        d.fillStyle='white';d.font='bold 15px Arial';d.fillText(row.label,24,y+18);
        for(const [j,mode] of ['before','after'].entries()){
          const start=19+j*676,m=row[mode];d.fillStyle=j?'#37725d':'#925c45';d.font='bold 13px Arial';
          d.fillText((j?'SAU':'TRƯỚC')+'   '+m.clipName,start,y+43);
          for(const [k,frame] of m.frames.entries()){
            const img=new Image();img.src=frame.jpg;await img.decode();
            const x=start+k*217;d.drawImage(img,x,y+48,200,152);
            d.fillStyle='#28403f';d.font='13px Arial';d.fillText((m.times[k]+m.timeOffset).toFixed(2)+' s     '+(m.axis==='hips'?'hông':'đầu/hông')+'  '+frame.angle.toFixed(1)+'°',x,y+216);
          }
        }
      }
      return c.toDataURL('image/jpeg',.92).split(',')[1];
    },sheet);
    fs.writeFileSync(path.join(out,'before_after.jpg'),Buffer.from(data,'base64'));
  }finally{await page.close();}
}
