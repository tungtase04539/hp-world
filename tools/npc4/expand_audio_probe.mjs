import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {openGame} from '../qa/launch.mjs';
const root='C:/Users/Admin/hp-world-work/npc4/expand',port=8198,server=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1'],{windowsHide:true,stdio:'ignore'});
let g;const out={errors:[]};
try{
 await new Promise(r=>setTimeout(r,1200));g=await openGame({port,quality:'lite',extra:'&npc4=1&quest3=1&audioPilot=1&timefreeze=1',seed:314159});
 out.tier=g.tier;out.gpu=g.gpu;if(!g.hpReadyMs)throw Error('Audio boot failed');
 await g.pg.evaluate(()=>window.__hp.audio.initAudio());await g.pg.mouse.click(700,450);
 await g.pg.evaluate(()=>{window.__npc4Cues=[];addEventListener('hp-subtitle',e=>{if(e.detail)window.__npc4Cues.push(e.detail);});window.__hp.setTime(16.5/24);});
 for(const base of ['P7','P8','P3']){
  const actor=await g.pg.evaluate(base=>{const hp=window.__hp,a=hp.npc4.actors.find(a=>!a.namedRef&&a.role.base===base&&a.role.schedule.some(([s,e])=>16.5>=s&&16.5<e));if(!a)throw Error('Missing active base '+base);hp.teleport(a.x+1.5,a.z,0,.1,8);a.greetAt=-Infinity;return {id:a.id,base};},base);
  await g.pg.evaluate(async actor=>{const {npc4SpokenLine}=await import('/js/npc4_audio.js');const {emit}=await import('/js/gamehooks.js');const a=window.__hp.npc4.actors.find(a=>a.id===actor.id),line=npc4SpokenLine(a.role.dialogue[0],actor.base);emit('npcVoice',{clip:line.clip,recorded:line.recorded,npcId:'probe:'+actor.base,priority:3,position:{x:a.x,y:a.y+1.5,z:a.z}});},actor);
  await g.pg.waitForTimeout(8500);out[base]={actor,stats:await g.pg.evaluate(()=>window.__hp.audio.fileStats())};
 }
 out.cues=await g.pg.evaluate(()=>window.__npc4Cues);out.errors=g.errors;
 const speech=Object.keys(out).filter(k=>/^P\d$/.test(k)).flatMap(k=>out[k].stats.events.filter(e=>e.type==='speech'||e.event==='speech'));
 out.nonemptyCues=out.cues.filter(c=>c.vi||c.en);out.pass=!out.errors.length&&out.nonemptyCues.length>0&&['P7','P8','P3'].every(k=>out[k].stats.events.some(e=>e.type==='speech'&&e.speaker==='probe:'+k&&e.audible));
 if(!out.pass)throw Error('No decoded audio or actual subtitles observed');
 console.log(JSON.stringify({pass:out.pass,tier:out.tier,cues:out.cues.length,errors:out.errors}));
}catch(e){out.errors.push(e.message);out.pass=false;process.exitCode=1;console.error(e.message);}
finally{if(g)await g.close();server.kill();fs.writeFileSync(root+'/audio_probe.json',JSON.stringify(out,null,2));}

