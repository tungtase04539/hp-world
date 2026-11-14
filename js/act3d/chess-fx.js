import * as THREE from 'three';
import { FX_DATA } from './fx-data.js';
import { timeline,createFxClock,ease,clamp01,popHeight,toppleAngle,sampleCapture,paperHeight,paperLanding,paperOpacity } from './fx-timeline.js';
import { wordTexture,dustTexture,tubeTexture } from './textures.js';
import { copy } from './board-copy.js';
import EFFECT_WORDS from '../../content/act3d/effect_words.json' with {type:'json'};
import { contentTable, contentText, uiPlain } from '../shared/ui_text.js';
const WORDS = contentTable(EFFECT_WORDS, 'content/act3d/effect_words.json');
let restoreTimer=null;
const particleGeo=new THREE.PlaneGeometry(1,1),wordGeo=new THREE.PlaneGeometry(1,1),tubeGeo=new THREE.CylinderGeometry(.011,.011,.06,12,1,true);
// An inset cream floor shares the wall draw; the rim remains visibly open.
const tubeFloor=new THREE.CircleGeometry(.0105,12).rotateX(-Math.PI/2).translate(0,.027,0),tubeVertices=tubeGeo.attributes.position.count;
for(const name of ['position','normal','uv']){const a=tubeGeo.attributes[name],b=tubeFloor.attributes[name],data=new Float32Array(a.array.length+b.array.length);data.set(a.array);data.set(b.array,a.array.length);if(name==='uv')for(let i=a.array.length;i<data.length;i+=2){data[i]=.5;data[i+1]=.99;}tubeGeo.setAttribute(name,new THREE.BufferAttribute(data,a.itemSize));}
tubeGeo.setIndex([...tubeGeo.index.array,...Array.from(tubeFloor.index.array,i=>i+tubeVertices)]);tubeFloor.dispose();
export function createChessFX({board,camera,tier,lang,sound,hud,reducedMotion,now=()=>performance.now()}) {
  const root=new THREE.Group();root.name='board3d_fx';board.boardGroup.add(root);
  const dustMat=new THREE.MeshBasicMaterial({map:dustTexture(),transparent:true,depthWrite:false}),paperMat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true});
  const paperGeometry=particleGeo.clone(),paperAlpha=new THREE.InstancedBufferAttribute(new Float32Array(120).fill(1),1),landings=new Float32Array(120);paperGeometry.setAttribute('paperAlpha',paperAlpha);
  paperMat.onBeforeCompile=s=>{s.vertexShader='attribute float paperAlpha; varying float vPaperAlpha;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPaperAlpha=paperAlpha;');s.fragmentShader='varying float vPaperAlpha;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vPaperAlpha;');};paperMat.customProgramCacheKey=()=> 'board-paper-alpha';
  const dust=new THREE.InstancedMesh(particleGeo,dustMat,16),paper=new THREE.InstancedMesh(paperGeometry,paperMat,120);dust.frustumCulled=paper.frustumCulled=false;dust.visible=paper.visible=false;if(tier>0)root.add(dust,paper);
  const tubeMat=new THREE.MeshStandardMaterial({map:tubeTexture(),roughness:.88}),tubes=new THREE.InstancedMesh(tubeGeo,tubeMat,2);tubes.visible=false;tubes.frustumCulled=false;if(tier>0)root.add(tubes);
  const wipe={value:1},wordMat=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,depthTest:false,toneMapped:false,fog:false,alphaTest:.02,side:THREE.DoubleSide,forceSinglePass:true}),bannerMat=wordMat.clone();
  // Plates render after post: neither world exposure nor AO from objects behind them applies.
  const stableInk=s=>{s.fragmentShader=s.fragmentShader.replace('outgoingLight *= HP_UNLIT_K;','');};bannerMat.onBeforeCompile=stableInk;bannerMat.customProgramCacheKey=()=> 'board-banner-ink';
  wordMat.onBeforeCompile=s=>{stableInk(s);s.uniforms.boardWipe=wipe;s.fragmentShader='uniform float boardWipe;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n#ifdef USE_MAP\nif(vMapUv.x>boardWipe)discard;\n#endif');};wordMat.customProgramCacheKey=()=> 'board-word-wipe:'+tier;
  const word=new THREE.Mesh(wordGeo,wordMat),banner=new THREE.Mesh(wordGeo,bannerMat);word.renderOrder=banner.renderOrder=8;word.layers.set(30);banner.layers.set(30);word.visible=banner.visible=false;if(tier>0)root.add(word,banner);
  const L = lang==='en' ? 'en' : 'vi';
  const fxText = key => contentText(WORDS, key, L);
  const lineData=new Float32Array(96*3),lineGeo=new THREE.BufferGeometry();lineGeo.setAttribute('position',new THREE.BufferAttribute(lineData,3));
  const lineMat=new THREE.LineBasicMaterial({color:'#B3261E',transparent:true,opacity:.7,depthWrite:false}),line=new THREE.LineSegments(lineGeo,lineMat);line.visible=false;line.frustumCulled=false;if(tier>0)root.add(line);
  const particles=new Float32Array(120*12),sample=new Float64Array(4),position=new THREE.Vector3(),axis=new THREE.Vector3(),scale=new THREE.Vector3(),euler=new THREE.Euler(),quat=new THREE.Quaternion(),captureRest=new THREE.Quaternion(),matrix=new THREE.Matrix4(),billboard=new THREE.Quaternion(),color=new THREE.Color(),a={x:0,y:0,z:0},b={x:0,y:0,z:0},row={x:0,y:0,z:0};
  const clock=createFxClock(now),cuesDone=new Uint8Array(16),secondary=new Float64Array(8*3);
  let kind='',plan=null,options=null,resolve=null,completed=true,resultShown=false,gradeOn=false,reduce=false,duration=0,resultAt=-1,mover=-1,victim=-1,ghost=-1,king=-1,fromX=0,fromZ=0,toX=0,toZ=0,victimX=0,victimZ=0,rowX=0,rowY=0,rowZ=0,restSpin=0,axisX=0,axisZ=1,sideSign=1,wordX=0,wordZ=0,wordShown=false,paperShown=false,secondaryCount=0,pathLift=.018,impactSize=1;
  const sceneCanvas=globalThis.document?.getElementById?.('scene'),originalFilter=sceneCanvas?.style.filter||'',originalTransition=sceneCanvas?.style.transition||'';
  const random=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);};
  function seed(){for(let i=0;i<120;i++){const j=i*12,r=random(i+1);particles[j]=(i%2?1:-1)*.49;particles[j+1]=.006;particles[j+2]=(random(i+3)-.5)*.66;particles[j+3]=(i%2?-1:1)*(.4+random(i+4)*.5);particles[j+4]=1.2+random(i+5)*.4;particles[j+5]=(random(i+6)-.5)*.8;particles[j+6]=1.5+random(i+7)*2;particles[j+7]=random(i+8)*6.28;particles[j+8]=.008+random(i+9)*.006;particles[j+9]=.012+random(i+10)*.01;particles[j+10]=380+random(i+11)*180;particles[j+11]=r;color.set(r<.5?'#C8321F':r<.85?'#F2B53A':'#FFF1DC');paper.setColorAt(i,color);if(i<16){color.set(i%2?'#7A5A36':'#8A6A44');dust.setColorAt(i,color);}}paper.instanceColor.needsUpdate=true;dust.instanceColor.needsUpdate=true;}
  for(const mesh of [dust,paper,tubes])mesh.userData.noCull=true;
  seed();let lastLanding=0;for(let i=0;i<120;i++){landings[i]=paperLanding(particles[i*12+4]);lastLanding=Math.max(lastLanding,landings[i]);}for(let i=0;i<2;i++){position.set(i===0?-.49:.49,.03,.31);euler.set(-.3,0,i===0?-.48:.48);quat.setFromEuler(euler);scale.setScalar(1);matrix.compose(position,quat,scale);tubes.setMatrixAt(i,matrix);}
  function setWord(text,style){wordX=0;wordZ=0;if(!text){word.visible=false;return;}if(tier>0){wordMat.map=wordTexture(text,style,tier);wordMat.needsUpdate=true;}wordShown=false;options.word=text;options.wordStyle=style;}
  function drawPath(path){let n=0;for(let i=1;i<(path?.length||0);i++){board.point(path[i-1],a);board.point(path[i],b);const d=Math.hypot(b.x-a.x,b.z-a.z),parts=Math.max(1,Math.floor(d/.018));for(let k=0;k<parts&&n<lineData.length-6;k++){const u=k/parts,v=(k+.55)/parts;lineData[n++]=a.x+(b.x-a.x)*u;lineData[n++]=.002;lineData[n++]=a.z+(b.z-a.z)*u;lineData[n++]=a.x+(b.x-a.x)*v;lineData[n++]=.002;lineData[n++]=a.z+(b.z-a.z)*v;}}lineGeo.setDrawRange(0,n/3);lineGeo.attributes.position.needsUpdate=true;}
  function stop(restore=true){board.resetFlying();if(ghost>=0){board.pose(ghost,0,0,0,0,0,0,0,false);ghost=-1;}board.restoreOpacity();kind='';tubes.visible=false;dust.visible=paper.visible=word.visible=banner.visible=line.visible=false;board.owned.fill(0);board.impact(-1,1);board.checkRing(1,-1,1);board.calm(-1,-1);hud?.effectWord?.('', '',false);hud?.paper?.(false,false);hud?.vignette?.(false);if(resolve){const done=resolve;resolve=null;done();}completed=true;if(restore)restoreGrade();}
  function restoreGrade(){const wasGraded=gradeOn;gradeOn=false;board.mute(0);if(sceneCanvas&&wasGraded){clearTimeout(restoreTimer);sceneCanvas.style.transition='filter 600ms linear';sceneCanvas.style.filter=originalFilter;restoreTimer=setTimeout(()=>{if(sceneCanvas.style.transition==='filter 600ms linear')sceneCanvas.style.transition=originalTransition;},600);}hud?.vignette?.(false);}
  function grade(){if(gradeOn)return;gradeOn=true;if(tier>=2&&sceneCanvas){sceneCanvas.style.transition=clock.frozen==null?'filter 900ms linear':'none';sceneCanvas.style.filter='saturate(.35) brightness(.9)';}else if(tier===0)hud?.vignette?.(true);}
  function run(next,opts={}) {
    stop(kind==='lose'&&next!=='lose');kind=next;options={...opts};reduce=!!reducedMotion();plan=timeline(next==='move'?'capture':next,tier,reduce,board.pieceSet.style==='standing'?'chess':'xiangqi');duration=next==='move'?(reduce?150:390):plan.durationMs;resultAt=plan.resultAt??-1;completed=false;resultShown=false;wordShown=paperShown=false;clock.start();cuesDone.fill(0);secondaryCount=0;
    mover=opts.pieceId?board.slot(opts.pieceId):-1;victim=opts.capture?.pieceId?board.slot(opts.capture.pieceId):-1;king=-1;
    if(next==='capture'||next==='move'){
      board.checkRing(1,-1,0);board.point(opts.from,a);board.point(opts.to,b);fromX=a.x;fromZ=a.z;toX=b.x;toZ=b.z;
      if(mover>=0){board.owned[mover]=1;if(reduce)ghost=board.ghost(mover);}
      if(victim>=0){board.owned[victim]=1;board.point(opts.capture.cell??opts.to,a);victimX=a.x;victimZ=a.z;board.capturedPlace(opts.capture.pieceId,board.meta[mover]?.side,row);rowX=row.x;rowY=row.y;rowZ=row.z;captureRest.setFromEuler(euler.set((rowZ>0?1:-1)*Math.PI/2,0,0));if(board.pieceSet.style==='standing'&&tier>0&&!reduce)rowY+=board.pieceSet.radiusOf(board.meta[victim].kind);{const m=board.meta[victim],tau=Math.PI*2,rest=((((rowZ>0?0:Math.PI)-(board.pieceSet.baseYaw?.(m.kind,m.side)||0))%tau)+tau)%tau;restSpin=tier>0&&!reduce?rest+tau:rest;}}
      pathLift=.018;const dx=toX-fromX,dz=toZ-fromZ,len=Math.hypot(dx,dz)||1;for(let i=0;i<board.count;i++){if(i===mover||i===victim||!board.alive[i])continue;const p=board.meta[i];if(board.cellSlots[p.cell]!==i)continue;board.point(p.cell,a);const u=((a.x-fromX)*dx+(a.z-fromZ)*dz)/(len*len);if(u>0&&u<1&&Math.abs((a.x-fromX)*dz-(a.z-fromZ)*dx)/len<board.pieceSet.radiusOf(p.kind))pathLift=Math.max(pathLift,board.pieceSet.heightOf(p.kind)+.006);}impactSize=2*1.4*board.pieceSet.radiusOf(board.meta[mover]?.kind||'p')/(.9*board.grid.pitchM);for(let i=0;i<plan.particles.woodDust;i++){color.set(i<Math.round(plan.particles.woodDust*.7)?'#7A5A36':'#8A6A44');dust.setColorAt(i,color);}dust.instanceColor.needsUpdate=true;axisX=dz/len;axisZ=-dx/len;axis.set(axisX,0,axisZ);
      for(const extra of opts.also||[]){if(secondaryCount>=3)break;const i=secondaryCount++*8;secondary[i]=board.slot(extra.pieceId);board.point(extra.from,a);board.point(extra.to,b);secondary[i+1]=a.x;secondary[i+2]=a.z;secondary[i+3]=b.x;secondary[i+4]=b.z;secondary[i+5]=extra.delayMs||0;secondary[i+6]=extra.to;if(secondary[i]>=0)board.owned[secondary[i]]=1;}
    }else if(next==='check'){
      const check=opts.check||opts;board.point(check.kingCell??4,b);toX=b.x;toZ=b.z;board.checkRing(1,check.kingCell??4,0);drawPath(check.path||[]);setWord(fxText('check'),'check');
    }else if(next==='win'||next==='lose'){
      const cell=opts.kingCell?.[next==='win'?'far':'near']??(next==='win'?4:85);king=board.cellSlots[cell];board.point(cell,b);toX=b.x;toZ=b.z;sideSign=toZ>=0?1:-1;
      if(king>=0)board.owned[king]=1;setWord(next==='lose'?fxText('loseSlip'):(opts.matingWord?.[lang] ? fxText(['mate', board.pieceSet.style==='standing' ? 'chess' : 'xiangqi']) : null),next==='win'?'check':'lose');
      if(tier>0){bannerMat.map=wordTexture(fxText('win'),'banner',tier);bannerMat.needsUpdate=true;}
    }else if(next==='draw'){setWord(fxText('drawn'),'draw');board.calm(opts.kingCell?.near??85,opts.kingCell?.far??4);}
    return new Promise(r=>{resolve=r;});
  }
  function playCues(t){for(let i=0;i<plan.sounds.length;i++)if(!cuesDone[i]&&t>=plan.sounds[i].t){cuesDone[i]=1;if((kind==='win')&&!options.matingWord&&plan.sounds[i].id==='sfx-drum-chieu')continue;sound.play(plan.sounds[i].id);}}
  // @frame
  function captureStep(t) {
    sampleCapture(t,reduce,sample,pathLift);if(tier===0)sample[1]=0;const u=sample[0];
    if(mover>=0){board.pose(mover,fromX+(toX-fromX)*u,sample[1],fromZ+(toZ-fromZ)*u,0,0,0,1,true);if(reduce)board.opacity(mover,clamp01(t/150));}
    if(ghost>=0){board.pose(ghost,fromX,0,fromZ,0,0,0,1,t<150);board.opacity(ghost,1-clamp01(t/150));}
    if(victim>=0){const standing=board.pieceSet.style==='standing',delay=standing?390:300,q=reduce?(t>=150?1:0):tier===0?(t>=300?1:0):clamp01((t-delay)/420),fade=reduce?1-clamp01(t/150):1,angle=standing&&tier>0&&!reduce?Math.PI/2*clamp01((t-300)/90)+q*Math.PI*3:0;
      // Keep the initial topple, then settle outward along the row, above the stone.
      quat.setFromAxisAngle(axis,angle);if(standing&&tier>0&&!reduce)quat.slerp(captureRest,clamp01((q-.6)/.4));euler.setFromQuaternion(quat);
      board.fly(victim,tier>0&&!reduce&&t>=delay&&q<1);
      board.pose(victim,victimX+(rowX-victimX)*ease('slide',q),rowY*ease('slide',q)+(reduce||tier===0?0:popHeight(t-delay)+(standing?.02*Math.sin(Math.min(Math.PI,angle)):0)),victimZ+(rowZ-victimZ)*ease('slide',q),standing?euler.x:0,standing?euler.y:q*restSpin,standing?euler.z:0,1,true);if(reduce)board.opacity(victim,t>=150?1:fade);
    }
    for(let n=0;n<secondaryCount;n++){const j=n*8,i=secondary[j];if(i<0)continue;const q=reduce?1:ease('slide',(t-secondary[j+5]-120)/180);board.pose(i,secondary[j+1]+(secondary[j+3]-secondary[j+1])*q,0,secondary[j+2]+(secondary[j+4]-secondary[j+2])*q,0,0,0,1,true);}
    if(reduce&&t<150)board.impact(options.to,impactSize,.6*(1-t/150));else if(t>=300&&t<=540&&!reduce)board.impact(options.to,impactSize*(tier===0?1:1+.4*(t-300)/240),.6*(1-(t-300)/240));else board.impact(-1,1);
    dust.visible=tier>0&&!reduce&&victim>=0&&t>=300&&t<860;
    if(dust.visible){const radius=board.pieceSet.radiusOf(board.meta[victim].kind);dust.count=plan.particles.woodDust;for(let i=0;i<dust.count;i++){const j=i*12,u=clamp01((t-300)/particles[j+10]),a=particles[j+7];position.set(victimX+Math.cos(a)*(radius+.006+u*.05),.006+u*.03,victimZ+Math.sin(a)*(radius+.006+u*.05));scale.setScalar((.01+particles[j+11]*.008)*1.6);matrix.compose(position,billboard,scale);dust.setMatrixAt(i,matrix);}dust.instanceMatrix.needsUpdate=true;dustMat.opacity=.9*(1-clamp01((t-380)/480));}
  }
  // @frame
  function toppleStep(t) {
    if(king<0)return;
    const disc=board.pieceSet.style==='disc',start=reduce?(kind==='win'?300:0):kind==='win'?400:600,span=kind==='win'?600:500,u=reduce||tier===0?(t>=start?1:0):clamp01((t-start)/span);
    if(reduce&&t>=start)board.opacity(king,clamp01((t-start)/150));
    let angle=toppleAngle(u,disc);
    if(!reduce&&tier>0&&kind==='lose'&&t>=300&&t<600)angle=Math.sin((t-300)/300*Math.PI*4)*Math.PI/30;
    const roll=disc?.02*u:0,radius=board.pieceSet.radiusOf(board.meta[king].kind);
    board.fly(king,tier>0&&!reduce&&t>=(kind==='lose'?300:start)&&u<1);
    board.pose(king,toX,Math.abs(Math.sin(angle))*radius,toZ+sideSign*roll,sideSign*angle,0,0,1,true);
  }
  // @frame
  function paperStep(t) {
    const elapsed=(t-(reduce?450:700))/1000;
    paper.visible=tier>0&&elapsed>=0&&elapsed<(reduce?0:lastLanding)+4.6;
    if(!paper.visible)return;
    paper.count=plan.particles.confetti;
    const tau=Math.max(0,elapsed);
    for(let i=0;i<paper.count;i++){const j=i*12,flight=Math.min(tau,landings[i]),d=(1-Math.exp(-2.2*flight))/2.2,fall=paperHeight(flight,particles[j+4]),rest=reduce||tau>=landings[i];
      position.set(reduce?(particles[j+11]-.5)*.9:particles[j]+particles[j+3]*d+(rest?0:Math.sin(tau*5+particles[j+7])*.03),rest?.002:fall,particles[j+2]+(reduce?0:particles[j+5]*d));
      euler.set(rest?-Math.PI/2:tau*particles[j+6]*Math.PI*2,rest?0:particles[j+7],particles[j+7]);quat.setFromEuler(euler);scale.set(particles[j+8],particles[j+9],1);matrix.compose(position,quat,scale);paper.setMatrixAt(i,matrix);paperAlpha.setX(i,paperOpacity(elapsed,landings[i],reduce));
    }
    paper.instanceMatrix.needsUpdate=true;paperAlpha.needsUpdate=true;
  }
  function showWord(visible){if(tier===0&&wordShown!==visible){hud?.effectWord?.(uiPlain(options.word),options.wordStyle,visible);wordShown=visible;}}
  // @frame
  function wordStep(t) {
    let visible=false,s=1,alpha=1;
    if(kind==='check'){visible=t>=(reduce?60:80)&&t<1100;s=reduce?1:1.3-.3*ease('stamp',(t-80)/240);alpha=t>920?1-(t-920)/180:reduce?clamp01((t-60)/150):1;wipe.value=reduce?1:clamp01((t-80)/240);}
    else if(kind==='win'||kind==='lose'){visible=!!options.word&&(kind==='lose'?t>=300&&t<resultAt:t<800);alpha=reduce?clamp01((t-(kind==='lose'?300:0))/150):1;s=kind==='win'&&!reduce?1.3-.3*ease('stamp',t/300):1;wipe.value=kind==='win'&&!reduce?clamp01(t/300):1;}
    else if(kind==='draw'){visible=t<900;alpha=clamp01(t/150);wipe.value=1;}
    word.visible=tier>0&&visible;showWord(visible);
    if(word.visible){const factor=kind==='check'?.9:1;word.position.set(wordX,kind==='check'?.07:.11,wordZ);word.quaternion.copy(billboard);word.scale.set(.2816*s*factor,.11*s*factor,1);wordMat.opacity=alpha;}
  }
  function finish(){
    if(kind==='capture'||kind==='move'){
      if(ghost>=0){board.pose(ghost,0,0,0,0,0,0,0,false);ghost=-1;}board.restoreOpacity();
      if(victim>=0){const standing=board.pieceSet.style==='standing';if(standing&&tier>0&&!reduce)quat.copy(captureRest);else quat.identity();euler.setFromQuaternion(quat);board.captureEnd(options.capture.pieceId,rowX,rowZ,standing?euler.x:0,standing?euler.y:restSpin,standing?euler.z:0,rowY);}
      if(mover>=0){board.finishMove(options.pieceId,options.to);if(options.promote)board.promote(options.pieceId,options.promote);}
      for(const extra of options.also||[])board.finishMove(extra.pieceId,extra.to);
      board.impact(-1,1);board.checkRing(1,-1,1);
    }
    completed=true;if(resolve){const done=resolve;resolve=null;done();}
  }
  // @frame
  function step(){
    if(!kind)return;const t=clock.time();board.boardGroup.getWorldQuaternion(billboard).invert().multiply(camera.quaternion);playCues(t);
    if(kind==='capture'||kind==='move')captureStep(t);
    if(kind==='check'){board.checkRing(reduce?1:1+.12*Math.max(0,Math.sin(clamp01((t-60)/800)*Math.PI*4)),undefined,reduce?clamp01((t-60)/150):t>=60?1:0);line.visible=tier>0&&t>=60&&t<660;}
    if(kind==='win'||kind==='lose')toppleStep(t);
    if(kind==='draw'&&reduce)board.calm(options.kingCell?.near??85,options.kingCell?.far??4,clamp01(t/150));
    if(kind==='lose'&&t>=(reduce||tier===1?0:600)){grade();if(tier===1)board.mute(clamp01(t/900));}
    if(kind==='win'){
      tubes.visible=tier>0&&!reduce&&t>=700&&t<2600;paperStep(t);const at=reduce?450:800,u=reduce?clamp01((t-at)/150):ease('unfurl',(t-at)/500);
      banner.visible=tier>0&&t>=at;if(banner.visible){banner.quaternion.copy(billboard);banner.position.set(0,.27-.08*u,0);banner.scale.set(.42,.16*Math.max(.001,u),1);bannerMat.opacity=reduce?u:1;}
      if(tier===0&&t>=at&&!paperShown){paperShown=true;hud?.effectWord?.(copy('win',lang),'win',true);hud?.paper?.(true,reduce);}
    }
    if(kind!=='win'||t<800)wordStep(t);else word.visible=false;
    if(resultAt>=0&&t>=resultAt&&!resultShown){resultShown=true;options.onResult?.();}
    if(!completed&&t>=duration)finish();
  }
  // @frame
  function drawOverlay(renderer){if(tier===0||!board.root.visible||!word.visible&&!banner.visible)return;const mask=camera.layers.mask,clear=renderer.autoClear,reset=renderer.info.autoReset;camera.layers.set(30);renderer.autoClear=false;renderer.info.autoReset=false;try{renderer.render(root,camera);}finally{camera.layers.mask=mask;renderer.autoClear=clear;renderer.info.autoReset=reset;}}
  return {apiVersion:1,run,step,stop,restoreGrade,clock,drawOverlay,freeze(ms){clock.freeze(ms);hud?.freezeEffects?.(ms);step();},get active(){return kind;},get elapsed(){return clock.time();},dispose(){stop();root.removeFromParent();dust.dispose();paper.dispose();paperGeometry.dispose();tubes.dispose();tubeMat.dispose();dustMat.dispose();paperMat.dispose();wordMat.dispose();bannerMat.dispose();lineGeo.dispose();lineMat.dispose();}};
}
