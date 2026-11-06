/** Static actor bench; a game boot is never used here. */
export async function installBench() {
 const T=await import('three'),M=await import('/js/models_kit.js'),{WEATHER_WET_U}=await import('/js/weather.js');
 const {RoomEnvironment}=await import('three/addons/environments/RoomEnvironment.js');
 const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(640,360);renderer.setPixelRatio(1);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NoToneMapping;renderer.debug.checkShaderErrors=true;document.body.append(renderer.domElement);
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.04);room.dispose();pmrem.dispose();
 let lookApi=null,current=null,materials=[],geometries=[],metadata=null,mode='beauty',active=true;
 const normalCode=`vec3 bn=normalize(vNormal * mat3(viewMatrix));gl_FragColor=vec4(bn*.5+.5,1.0);`;
 const insert=(source,chunk,code)=>source.replace('#include <'+chunk+'>','#include <'+chunk+'>\n'+code);
 function camera(){const c=new T.PerspectiveCamera(38,640/360,.1,150);c.position.set(0,12,29);c.lookAt(0,1,4);c.updateMatrixWorld();return c;}
 function decorate(mat, config, kit=true) {
  if(materials.includes(mat))return mat;
  const before=mat.onBeforeCompile,keyFn=mat.customProgramCacheKey,key=keyFn.call(mat);
  const variants={beauty:key,mask:key+'|bench:mask',normal:key+'|bench:normal',core:key+'|bench:core'};
  mat.onBeforeCompile=function(s,r){before.call(this,s,r);if(s.uniforms.xb7_debug)s.uniforms.xb7_debug.value=mode==='mask'?1:0;
   if(config.scale!==1)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`outgoingLight *= ${config.scale};\n#include <opaque_fragment>`);
   if(mode==='mask'||mode==='core'){
    if(kit){s.vertexShader=insert(s.vertexShader,'common','flat out int benchClass;\n'+config.classGLSL);
     s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>',`benchClass = ${mode==='core'?'int(aKit.x)==25 ? 1 : int(aKit.x)==27 ? 2 : int(aKit.x)==26 ? 3 : int(aKit.x)==28 ? 4 : int(aKit.x)==5 ? 5 : int(aKit.x)==6 ? 6 : 0':'bench_classFor(int(floor(aKit.x+.5)),aOpt,vKitRM.x,vKitRM.y,dot(color,vec3(.2126,.7152,.0722))) + 1'};\n#include <beginnormal_vertex>`);
     s.fragmentShader=insert(s.fragmentShader,'common','flat in int benchClass;');
     s.fragmentShader=insert(s.fragmentShader,'dithering_fragment','gl_FragColor=vec4(float(benchClass)/255.0,0.0,0.0,1.0);');
    }else s.fragmentShader=insert(s.fragmentShader,'dithering_fragment','gl_FragColor=vec4(0.0);');
   }else if(mode==='normal')s.fragmentShader=insert(s.fragmentShader,'dithering_fragment',normalCode);
  };
  mat.customProgramCacheKey=()=>variants[mode];mat.needsUpdate=true;materials.push(mat);mat.userData.benchRestore=()=>{mat.onBeforeCompile=before;mat.customProgramCacheKey=keyFn;mat.needsUpdate=true;};return mat;
 }
 function mesh(g,mat,pos,{seed=64,walk=false,pose=0,parked=false}={}){
  geometries.push(g);g.setAttribute('aOpt',new T.InstancedBufferAttribute(new Float32Array([M.optWord(parked?[M.OPT.PARKED]:[],seed)]),1));
  g.setAttribute('aShirt',new T.InstancedBufferAttribute(new Float32Array([.16,.25,.36]),3));g.setAttribute('aShirt2',new T.InstancedBufferAttribute(new Float32Array([.22,.32,.20]),3));
  if(walk){g.setAttribute('aWalk',new T.InstancedBufferAttribute(new Float32Array([pose?2*pose+.5:1]),1));g.setAttribute('aPhase',new T.InstancedBufferAttribute(new Float32Array([.7]),1));}
  const o=new T.InstancedMesh(g,mat,1);o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.setMatrixAt(0,new T.Matrix4().makeTranslation(...pos));o.instanceMatrix.needsUpdate=true;o.setColorAt(0,new T.Color().setRGB(.24,.28,.32));o.frustumCulled=false;current.scene.add(o);return o;
 }
 function rig(config){const scene=new T.Scene();scene.background=new T.Color().setRGB(.025,.025,.025);scene.environment=env.texture;scene.environmentIntensity=config.night?.01:1;
  const hemi=new T.HemisphereLight(0xffffff,0xffffff,config.night?.025:.6),sun=new T.DirectionalLight(0xffffff,config.night?0:2.4);sun.position.set(-4,8,5);scene.add(hemi,sun);return scene;
 }
 function dispose(){if(current?.grid)current.grid.dispose();for(const m of materials){m.userData.benchRestore?.();delete m.userData.benchRestore;m.dispose();}for(const g of geometries)g.dispose();current=null;materials=[];geometries=[];}
 async function setup(config){dispose();mode='beauty';active=config.active;
  if(config.active){lookApi ||= await import('/js/gfx/actors/look.js');lookApi.setActorLookOverride({actors:true,profile:config.profile,debugClass:true});}
  else if(lookApi)lookApi.setActorLookOverride({actors:false});
  WEATHER_WET_U.value=config.wet?1:0;M.KIT_U.uNight.value=config.forceLampOff?0:config.night?1:0;M.KIT_U.uKitTime.value=.7;
  current={scene:rig(config),camera:camera(),config};metadata={config,rig:{hemisphere:config.night?.025:.6,directional:config.night?0:2.4,keyPosition:[-4,8,5],environment:'RoomEnvironment PMREM sigma .04',environmentIntensity:config.night?.01:1,toneMapping:'NoToneMapping',exposureScale:config.scale,width:640,height:360},actors:[]};
  if(config.kind==='grid'){
   current.scene.environment=null;metadata.rig.hemisphere=.072;metadata.rig.environment='none';metadata.rig.environmentIntensity=0;current.scene.children.filter(o=>o.isLight).forEach(o=>o.intensity=.072);current.scene.children.find(o=>o.isDirectionalLight).intensity=0;
   current.camera.position.set(-6,3.2,6);current.camera.lookAt(3,1.4,0);current.camera.updateMatrixWorld();
   if(config.grid){const {createLightGrid}=await import('/js/gfx/light/lightgrid.js'),{collectLamps}=await import('/js/gfx/light/lamps.js');const grid=createLightGrid({renderer,profile:'T3'});grid.setSources({lamps:collectLamps({extra:[{id:'xb7-cobra',type:'L_HPS_COBRA',x:0,y:9.4,z:0,seed:1,dirX:1,dirZ:0}]}),spill:[]});grid.update({playerPos:{x:0,y:0,z:0},groundY:0,night:1,realDt:1});lookApi.registerActorPatch(grid.patch);current.grid=grid;metadata.grid={info:grid.info(),sample:grid.sample(3,1.5,0,-1,0,0),target:{E:.3018,display:77}};}
   const kit=M.kitMaterial({std:true,name:'xb7_card'});if(config.active)lookApi.actorLook().applyKit(kit,{});decorate(kit,config);
   const g=new T.PlaneGeometry(.75,.75);const n=g.attributes.position.count;g.setAttribute('color',new T.BufferAttribute(new Float32Array(n*3).fill(.18),3));g.setAttribute('aKit',new T.BufferAttribute(Float32Array.from({length:n*4},(_,i)=>i%4===3?.8:0),4));g.rotateY(-Math.PI/2);g.translate(0,1.5,0);mesh(g,kit,[3,0,-.65]);
   const plain=new T.MeshStandardMaterial({color:new T.Color().setRGB(.18,.18,.18),roughness:.8,metalness:0,envMapIntensity:.85});
   if(config.grid){const p=current.grid.patch;plain.onBeforeCompile=s=>p.transform(s);plain.customProgramCacheKey=()=>p.cacheKey;}
   decorate(plain,config,false);const pg=new T.PlaneGeometry(.75,.75);pg.rotateY(-Math.PI/2);geometries.push(pg);const card=new T.Mesh(pg,plain);card.position.set(3,1.5,.65);current.scene.add(card);
   const ped=M.kitMaterial({std:true,name:'xb7_gridped',walk:'cpu',shirts:true});if(config.active)lookApi.actorLook().applyKit(ped,{walk:'cpu',shirts:true});decorate(ped,config);const person=mesh(M.pedestrianGeometry(),ped,[3,0,2],{walk:true});person.setMatrixAt(0,new T.Matrix4().compose(new T.Vector3(3,0,2),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-Math.PI/2),new T.Vector3(1,1,1)));person.instanceMatrix.needsUpdate=true;
   function roi(x,y,z,w,h){const points=[[-w/2,-h/2],[w/2,h/2]].map(([dz,dy])=>new T.Vector3(x,y+dy,z+dz).project(current.camera));const xs=points.map(p=>(p.x*.5+.5)*640),ys=points.map(p=>(.5-p.y*.5)*360);return [Math.ceil(Math.min(...xs))+3,Math.ceil(Math.min(...ys))+3,Math.floor(Math.abs(xs[1]-xs[0]))-6,Math.floor(Math.abs(ys[1]-ys[0]))-6];}
   metadata.rois={kit:roi(3,1.5,-.65,.45,.45),plain:roi(3,1.5,.65,.45,.45),ped:roi(3,.9,2,.3,1)};
  }else if(config.kind==='sweep'){
   current.scene.environment=null;const mat=M.kitMaterial({std:true,name:'xb7_sweep'});lookApi.actorLook().applyKit(mat,{});decorate(mat,config);const o=mesh(M.carGeometry('sedan'),mat,[0,0,0]);current.camera=new T.PerspectiveCamera(30,40/22,.1,100);const a=o.geometry.attributes.aKit,p=o.geometry.attributes.position,center=new T.Vector3();let count=0;for(let i=0;i<a.count;i++)if(a.getX(i)===M.CH.HEAD_CORE&&p.getX(i)>0){center.add(new T.Vector3().fromBufferAttribute(p,i));count++;}center.divideScalar(count);current.camera.fov=16;current.camera.updateProjectionMatrix();current.camera.position.copy(center).add(new T.Vector3(0,0,3));current.camera.lookAt(center);current.camera.updateMatrixWorld();current.sweep=o;metadata.tiles={columns:16,rows:16,width:40,height:22,top:8};metadata.camera={position:current.camera.position.toArray(),fov:16,target:current.camera.getWorldDirection(new T.Vector3()).toArray(),note:'front head-face crop per car; all 256 independent kit seeds'};
  }else{
   const veh=M.kitMaterial({std:config.std,name:'xb7_veh',shirts:true});if(config.active)lookApi.actorLook().applyKit(veh,{shirts:true});decorate(veh,config);
   for(const [i,type]of M.CAR_TYPES.entries()){const car=mesh(M.carGeometry(type),veh,[(i-2.5)*4.2,0,0],{seed:7+i,parked:config.parked});if(i%2){car.setMatrixAt(0,new T.Matrix4().compose(new T.Vector3((i-2.5)*4.2,0,0),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI),new T.Vector3(1,1,1)));car.instanceMatrix.needsUpdate=true;}metadata.actors.push({type,row:'car',seed:7+i});}
   for(const [i,type]of M.BIKE_TYPES.entries()){mesh(M.motorbikeGeometry(type,{det:2,rider:'ride'}),veh,[(i-1)*4,0,6],{seed:70+i,parked:config.parked});metadata.actors.push({type,row:'bike',seed:70+i});}
   const ped=M.kitMaterial({std:config.std,name:'xb7_ped',walk:'cpu',shirts:true});if(config.active)lookApi.actorLook().applyKit(ped,{walk:'cpu',shirts:true});decorate(ped,config);
   for(let i=0;i<3;i++){mesh(M.pedestrianGeometry(),ped,[(i-1)*3,0,10],{seed:110+i,walk:true,pose:i});metadata.actors.push({type:'pedestrian',pose:i});}
   const groundMat=decorate(new T.MeshStandardMaterial({color:new T.Color().setRGB(.18,.18,.18),roughness:1}),config,false),ground=new T.Mesh(new T.PlaneGeometry(36,25),groundMat);geometries.push(ground.geometry);ground.rotation.x=-Math.PI/2;ground.position.set(0,-.01,4);current.scene.add(ground);
  }
  current.scene.updateMatrixWorld(true);for(const mat of materials)mat.needsUpdate=true;return metadata;
 }
 async function draw(nextMode='beauty'){
  mode=nextMode;current.scene.background.setRGB(mode==='beauty'?.025:0,mode==='beauty'?.025:0,mode==='beauty'?.025:0);for(const m of materials)m.needsUpdate=true;
  renderer.setScissorTest(false);renderer.setViewport(0,0,640,360);renderer.clear();
  if(current.sweep){const attr=current.sweep.geometry.attributes.aOpt;renderer.setScissorTest(true);for(let seed=0;seed<256;seed++){attr.setX(0,M.optWord([],seed));attr.needsUpdate=true;const x=(seed%16)*40,y=(15-Math.floor(seed/16))*22;renderer.setViewport(x,y,40,22);renderer.setScissor(x,y,40,22);renderer.render(current.scene,current.camera);}renderer.setScissorTest(false);renderer.setViewport(0,0,640,360);}
  else renderer.render(current.scene,current.camera);
  const actorPrograms=new Set(materials.filter(m=>/^kit_/.test(m.name)).map(m=>renderer.properties.get(m).currentProgram?.id).filter(v=>v!==undefined));
  return {programs:renderer.info.programs.length,actorPrograms:actorPrograms.size,actors:window.__hp?.gfx?.actors??null,...metadata};
 }
 window.__hp={gfx:{}};window.xb7Bench={setup,draw,dispose};window.xb7Ready=true;
}

async function runNode(argv){
 const [{default:fs},{default:path},{fileURLToPath},{startServer},{default:process}]=await Promise.all([import('node:fs'),import('node:path'),import('node:url'),import('./golden.mjs'),import('node:process')]);
 const get=(k,d)=>argv.includes(k)?argv[argv.indexOf(k)+1]:d,tree=path.resolve(get('--tree',process.cwd())),out=path.resolve(get('--out','/work/evidence/xb7')),base=argv.includes('--base'),smoke=argv.includes('--smoke'),port=Number(get('--port','18271'));
 fs.mkdirSync(out,{recursive:true});const {ACTOR_LOOK}=await import('../../../js/gfx/actors/look_data.js');
 // The base A pass never requests js/gfx/actors. QA receives the class table
 // as data from this candidate runner, for matching mask/normal measurements.
 const f=ACTOR_LOOK.classTable.fixed,ids=ACTOR_LOOK.classIds,id=n=>ids.indexOf(n),num=n=>Number.isInteger(n)?n+'.0':n;
 const classGLSL=`int xb7_classFor(int ch,float opt,float rough,float metal,float lum){${ACTOR_LOOK.classTable.channels.map((r,ch)=>{
  let v;if(r==='fixed')v=`metal>${num(f.metalThreshold)}?${id('metal')}:rough<=${num(f.glassMaxRoughness)}?${id('glass')}:(lum<${num(f.rubberMaxLum)}&&rough>=${num(f.rubberMinRoughness)})?${id('rubber')}:${id('plastic')}`;
  else if(/shorts|sleeve/.test(r)){const cond=`mod(floor(opt/${num(2**ACTOR_LOOK.classTable.bits[r])}),2.0)>.5`;v=cond+'?'+id(r.startsWith('shorts')?'skin':'cloth')+':'+id(r.startsWith('shorts')?'cloth':'skin');}else v=id(r);return `if(ch==${ch})return ${v};`;}).join('')}return ${id('other')};}`;
 // A registered kit patch already declares xb7_classFor; auxiliary masks use
 // their own namespace so no declaration can collide.
 const maskGLSL=classGLSL.replaceAll('xb7_classFor','bench_classFor');
 const result={base,tree,started:new Date().toISOString(),rows:[],errors:[],classIds:ids};let server,browser;
 const save=()=>fs.writeFileSync(path.join(out,'bench_'+(base?'base':'final')+'.json'),JSON.stringify(result,null,2));
 try{
  server=await startServer(tree,port,{env:'box'});const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'],timeout:180000});const context=await browser.newContext({viewport:{width:640,height:360},serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(180000);page.on('pageerror',e=>result.errors.push(e.stack));page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text());});
  await page.goto(`http://127.0.0.1:${port}/tools/qa/gfx/xb7_bench.html`);await page.waitForFunction(()=>window.xb7Ready);
  const configs=[];for(const active of base?[false]:[false,true])for(const std of [true,false])for(const condition of ['dry','wet','night','parked','parked_zero'])configs.push({id:(active?'on':'off')+'_'+(std?'T3':'T1')+'_'+condition,kind:'actors',active,std,profile:std?'T3':'T1',wet:condition==='wet',night:['night','parked','parked_zero'].includes(condition),parked:condition.startsWith('parked'),forceLampOff:condition==='parked_zero',scale:['night','parked','parked_zero'].includes(condition)?.035:1});
  if(!base){configs.push({id:'grid_off',kind:'grid',active:false,profile:'T3',std:true,night:true,wet:false,scale:1,grid:false});for(const grid of [false,true])configs.push({id:grid?'grid_on':'grid_reference',kind:'grid',active:true,profile:'T3',std:true,night:true,wet:false,scale:1,grid});configs.push({id:'sweep',kind:'sweep',active:true,profile:'T3',std:true,night:true,wet:false,scale:.035});}
  for(const cfg of smoke?configs.filter(c=>c.id==='on_T3_dry'||c.kind==='grid'||c.kind==='sweep'):configs){cfg.classGLSL=maskGLSL;
   await page.evaluate(c=>window.xb7Bench.setup(c),cfg);const row=await page.evaluate(()=>window.xb7Bench.draw('beauty'));row.config={...row.config};delete row.config.classGLSL;
   row.png=cfg.id+'.png';await page.locator('canvas').screenshot({path:path.join(out,row.png),timeout:180000});
   for(const mode of cfg.kind==='sweep'?['core']:cfg.kind==='grid'?[]:['mask','normal','core']){await page.evaluate(m=>window.xb7Bench.draw(m),mode);row[mode]=cfg.id+'_'+mode+'.png';await page.locator('canvas').screenshot({path:path.join(out,row[mode]),timeout:180000});}
   result.rows.push(row);save();console.log(cfg.id+' programs='+row.actorPrograms+' errors='+result.errors.length);
  }
 }catch(e){result.errors.push(e.stack);process.exitCode=1;}
 finally{save();if(browser)await browser.close();if(server)await server.close();}
 if(result.errors.length)process.exitCode=1;
}
if(typeof process!=='undefined'&&process.versions?.node){const {pathToFileURL}=await import('node:url');if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await runNode(process.argv.slice(2));}
