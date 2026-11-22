// Node FK audit. Run with --import ./tests/net/register.mjs.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import * as THREE from '../../../lib/three.module.js';
import { numericRig, pinnedAsset } from '../../npc/extract_n1_idle.mjs';
import { rigFromNumeric } from '../../npc/meshy_idle.mjs';
import { crowdStandingClips, prepareRoomResident } from '../../../js/npc_standing.js';
import { crowdDispatch, kiteIdle } from './crowd.mjs';
import { clipYaw, yawProbe, summarize } from './yaw.mjs';

const root = new URL('../../../', import.meta.url);
const base = 'a83588af3768ff11d6dad5cbdcebfac778f8439c';
const read = file => fs.readFileSync(new URL(file,root),'utf8');
const git = args => execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:8<<20,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}});
export const pin = /ASSETS_SHA = '([a-f0-9]+)'/.exec(read('js/assets.js'))[1];
const catalog = JSON.parse(read('content/npc4/expand.json'));
const loops = [...new Set(catalog.roles.map(r => r.loop))];
const files = Object.values(catalog.assets).flatMap(entry => entry.variants.flatMap(v => [v.full,v.lite]));
const content = (mode,file) => mode === 'before' ? git(['show',base+':'+file]) : read(file);
async function moduleAt(mode,file) {
  const url = new URL(file,root);
  if (mode !== 'before') return import(url);
  const source = content(mode,file).replace(/(['"])(\.\.?\/[^'"]+)\1/g, (_,q,ref) => q+new URL(ref,url).href+q);
  return import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
}
export function violation(m) { return Object.values(m).some(axis => axis.turns > 1); }
export const scanName = /look[\s_-]*(?:a?round|left|right)|scan|search/i;
const safeName = name => !scanName.test(name);
const loadRig = async file => rigFromNumeric(await numericRig(file.endsWith('.bin') ? fs.readFileSync(new URL(file,root)) : pinnedAsset(file,pin)));
const kitProbe = rig => yawProbe(rig.group,{hips:rig.hips,neck:rig.torso,head:rig.head});

export async function audit(mode='after',{allFiles=true,players=true}={}) {
  const variant=await moduleAt(mode,'js/npc_idle_variant.js'), dispatch=crowdDispatch(content(mode,'js/npc4.js'),variant,crowdStandingClips);
  const {createAodaiActor}=await moduleAt(mode,'js/nq/teachers/aodai.js');
  const {makeHumanoid}=await moduleAt(mode,'js/character.js');
  const {poseAt}=await moduleAt(mode,'js/nq/show/stage_show.js');
  const {SHUTTLE_CLIPS}=await import('../../../js/act3d/shuttle_anim.js');
  const {walkNpc}=await import('../../../js/npc80/walk.js');
  const {EMOTE_ANIM}=await import('../../../js/emote_anim.js');
  const {NQ_ATTENTION}=await import('../../../js/shared/nq_attention.js');
  const rows=[];
  const add=(file,path,name,m,gate,detail='',tracks=[])=>rows.push({file,path,name,m,gate,detail,tracks,safe:!violation(m)&&safeName(name)});
  const recordClip=(file,path,g,c,gate,detail,opts)=>add(file,path,c.name,clipYaw(g.scene,c,opts),gate,detail,c.tracks.map(t=>t.name));
  const assets=allFiles ? files : files.filter(f=>f.includes('_l0_f0.'));
  for (const file of assets) {
    const baseId=/npc4_(P\d)/.exec(file)[1],g=await loadRig(file);
    const firstRest=g.animations.find(c=>/idle|rest/i.test(c.name));
    for (const c of g.animations) recordClip(file,'GLB',g,c,false,'source');
    if (/npc4_P[124]_l0_f0/.test(file)) {
      const clip=mode==='before' ? firstRest : (await prepareRoomResident(g)).animations[0];
      recordClip(file,'room',g,clip,true,'resident');
    }
    const a={role:{id:'01',base:baseId,loop:'wait'},preset:{},state:'BREAK',walking:false};
    await dispatch.prepare(g,a);
    a.maleIdleClip=g.maleIdleClip;
    dispatch.bind(a,g,g.scene);
    const selected=new Map();
    function collect(label) {
      dispatch.playWorkClip(a);
      if (!a.clip) throw Error('Missing clip for '+file+' '+label);
      if (!selected.has(a.clip)) selected.set(a.clip,new Set());
      selected.get(a.clip).add(label);
    }
    for (const loop of loops) {
      a.role.loop=loop; a.state='WORK'; collect(loop);
    }
    for (const state of ['INTERACT','GREET','BREAK','YIELD','RESERVE_SLOT']) {a.state=state; collect(state);}
    a.mobile=true; a.state='WORK'; collect('stopped walker');
    a.mixer.stopAllAction(); a.mixer.uncacheRoot(g.scene);
    for (const [clip,states] of selected) recordClip(file,'crowd',g,clip,true,[...states].join(', '));
    if (file.endsWith('_l0_f0.glb') && variant.maleNpcBase(baseId)) {
      for (const id of ['C2','C3','M1','M2']) {
        const template=await loadRig(file); await variant.prepareMaleIdle(template,id);
        const pose=template.createMaleIdlePose(template.scene,'resident-13');
        const mixer=new THREE.AnimationMixer(template.scene),c=template.maleIdleClip;
        mixer.clipAction(c).play();
        const probe=yawProbe(template.scene), values=[];
        // 308 seconds covers both 28 s weight-shift and 22 s glance phases.
        const seconds=id==='C3'?308:id==='C2'?28:c.duration*2;
        for(let i=0;i<=Math.ceil((seconds+1)*60);i++){
          pose.restore(); mixer.update(1/60); pose.apply(1/60,true);
          if(i>=60) values.push(probe());
        }
        add(file,'variant',id,summarize(values),true,id==='M2'?'default':'alternative',c.tracks.map(t=>t.name));
        pose.restore(); mixer.stopAllAction(); mixer.uncacheRoot(template.scene);
      }
    }
  }
  for (const folder of ['assets','assets_lite']) {
    const file=folder+'/nq/teacher/co_giao_aodai.glb.bin',g=await loadRig(file);
    const played=[];
    class Mixer extends THREE.AnimationMixer { clipAction(c,...args){played.push(c);return super.clipAction(c,...args);} }
    const actor=createAodaiActor({THREE:{...THREE,AnimationMixer:Mixer},source:g,teacherId:'nq_t03'});
    actor.dispose();
    for (const c of played) {
      const repeat=['Talk','Idle'].includes(c.name);
      recordClip(file,'teacher',g,c,true,repeat?'ping-pong':'one-shot',{loop:repeat,pingPong:repeat});
    }
  }
  if (players) {
    // Includes all complete legacy outfits, split garments and both canonical
    // N1 bodies. The NQ interior actor uses these for the human player's avatar.
    const paths=git(['ls-tree','-r','--name-only',pin,'--','assets','assets_lite']).trim().split('\n')
      .filter(f=>/^assets(?:_lite)?\/(?:N1_(?:Nam|Nu)|n2s?\/[^/]+)\.glb$/.test(f));
    const {loadN1Asset}=await import('../../../js/n1_assets.js');
    for(const file of paths) {
      const g=await loadRig(file);
      if (!g.animations.length) {add(file,'N1','—',summarize([{root:0,hips:0,neck:0,head:0}]),false,'garment, no clips');continue;}
      for(const c of g.animations) recordClip(file,'N1 GLB',g,c,false,'player asset',{loop:!['Stand','SitDown'].includes(c.name)});
      await loadN1Asset({loadAsync:async()=>g},file);
      const idle=g.animations.find(c=>c.name==='Idle');
      if(idle) {
        const male=/(?:N1_Nam|_male)\.glb$/.test(file);
        if(male) await variant.prepareMaleIdle(g);
        recordClip(file,'N1 standing',g,male?g.maleIdleClip:idle,false,'local/remote player');
      }
    }
  }
  const kit=()=>makeHumanoid({backpack:0});
  function sampleKit(file,path,name,seconds,animate,{loop=true,gate=true}={}) {
    const rig=kit(),probe=kitProbe(rig),values=[];
    for(let i=0;i<=Math.ceil(seconds*60);i++){animate(rig,i/60,i);values.push(probe());}
    add(file,path,name,summarize(values,loop),gate,loop?'loop':'one-shot');
    rig.mesh.geometry.dispose(); rig.mesh.skeleton.dispose(); rig.blob?.geometry.dispose(); rig.blob?.material.dispose();
  }
  sampleKit('js/character.js','kit','standing',2*Math.PI/.37,(rig,t)=>rig.animate(1/60,0,t,0));
  const slot={sprite:new THREE.Object3D()},world={footSurfaceY:()=>0,groundHeight:()=>0};
  sampleKit('js/npc80/walk.js','NPC80','at anchor',2*Math.PI/.37,(rig,t)=>{
    slot.rig=rig;walkNpc(slot,{x:0,z:0,face:.9,moving:false},world,1/60,t);
  });
  const kite=kiteIdle(content(mode,'js/life2.js'));
  sampleKit('js/life2.js','activity','kite resident',2*Math.PI/.7,(rig,t)=>kite({rig,x:7},t,{now:()=>t*1000}));
  sampleKit('js/life.js','activity','morning exercise',4,(rig,t)=>rig.animate(1/60,.1,t,.5));
  for (const id of [1,3]) sampleKit('js/nq/classphoto/stage.js','kit','photo emote '+id,EMOTE_ANIM[id].keys.at(-1).t,(rig,t,i)=>{
    if(!i)rig.playEmote(id);rig.animate(1/60,0,0,0);rig.tickEmote(1/60);
  },{loop:false});
  const {createNqCrowd}=await import('../../../js/nq/world/crowd.js');
  const {anchorsFrom}=await import('../../../js/nq/world/entrances.js');
  const anchors=anchorsFrom(await import('../../../js/nq/site.js')), students=[];
  const yard=createNqCrowd({tier:1,anchors,parent:new THREE.Group(),makeBody:scheme=>{
    const rig=makeHumanoid(scheme); students.push(rig); return rig;
  }});
  yard.update(1/60,anchors.centre,{session:'QA',phase:'gather',tPhase:.9});
  yard.update(1/60,anchors.centre,{session:'QA',phase:'flag',tPhase:1});
  if(!students.length)throw Error('Empty NQ ceremony');
  const probes=students.map(kitProbe),poses=students.map(()=>[]);
  for(let i=0;i<=180;i++){
    yard.update(1/60,anchors.centre,{session:'QA',phase:'flag',tPhase:1});
    probes.forEach((probe,index)=>poses[index].push(probe()));
  }
  poses.forEach((samples,i)=>add('js/nq/world/crowd.js','kit','flag pupil '+(i+1),summarize(samples),true));
  yard.dispose();
  const {createTeacherRoster}=await import('../../../js/nq/teachers/roster.js');
  const teacher={id:'audit',look:{},role:{vi:'Cô'}},group=new THREE.Group();
  const roster=createTeacherRoster({makeHumanoid,teachers:[teacher],spots:{audit:{x:0,y:0,z:0,yaw:.4}},parent:group,actorFor:()=>null});
  const teacherProbe=kitProbe(roster.teachers[0].rig),breath=[];
  for(let i=0;i<=380;i++){roster.update(1/60,i/60);breath.push(teacherProbe());}
  roster.dispose(); add('js/nq/teachers/roster.js','kit','teacher breathing',summarize(breath),true);
  for (const loop of loops) sampleKit('js/npc4.js','workPose',loop,32,(rig,t)=>dispatch.workPose({rig,role:{base:'P2',id:'01',loop},state:'WORK'},t));
  for(const [name,clip] of Object.entries({...SHUTTLE_CLIPS,attention:NQ_ATTENTION})) {
    const file=name==='attention'?'js/shared/nq_attention.js':'js/act3d/shuttle_anim.js';
    sampleKit(file,'activity',name,clip.loop?clip.keys.at(-1).t*3:clip.keys.at(-1).t,(rig,t,i)=>{
      if(!i)rig.playClip(clip);rig.animate(1/60,0,t,0);rig.tickEmote(1/60);
    },{loop:!!clip.loop});
  }
  for(let dancer=0;dancer<6;dancer++) sampleKit('js/nq/show/stage_show.js','show','student '+(dancer+1),60,(rig,t)=>{
    const p=poseAt(dancer,t);rig.group.rotation.y=p.yaw;rig.torso.rotation.x=p.torso;rig.head.rotation.z=p.head;
  },{loop:false});
  const face={role:{loop:'wait'},x:0,z:0,yaw:0};
  sampleKit('js/npc4.js','target','facePlayer',6,rig=>{
    dispatch.facePlayer(face,{x:3,z:0},1/60);rig.group.rotation.y=face.yaw;rig.head.rotation.y=face.headYaw;
  },{loop:false});
  return rows;
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [mode,file]=process.argv.slice(2);
  if (!['before','after'].includes(mode)||!file) throw Error('audit.mjs before|after OUTPUT.json');
  const rows=await audit(mode);
  fs.writeFileSync(file,JSON.stringify(rows)+'\n');
  const bad=rows.filter(r=>r.gate&&!r.safe);
  console.log(mode,rows.length,'rows,',bad.length,'standing cases exceed rule');
  if (mode==='after' && bad.length) {console.log(bad.slice(0,12).map(r=>[r.file,r.path,r.name,r.m])); process.exitCode=1;}
}
