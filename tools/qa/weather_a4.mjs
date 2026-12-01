import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {openGame,args} from './launch.mjs';
const a=args(),out=a.get('out','../weather_qa_v2/night');fs.mkdirSync(out,{recursive:true});
const g=await openGame({port:a.get('port','9926'),quality:'full',extra:'&time=8&timefreeze=1&weather=clear'});
const result={tier:g.tier,gpu:g.gpu,checks:[],errors:g.errors};
result.sourceHashes=Object.fromEntries(['js/main.js','js/daynight.js','js/weatherfx.js','js/weather.js','js/roadtex.js','js/skymodel.js'].map(file=>[file,createHash('sha256').update(fs.readFileSync(file)).digest('hex')]));
try{
  if(!g.hpReadyMs)throw Error('Boot failed');
  await g.cleanUI();
  for(const [state,hour,x,z] of [['clear',8,-165,482],['overcast',8,-165,482],['showers',8,-165,482],['clear',6.5,-1180,-700],['fog',6.5,-1180,-700]]){
    await g.pg.evaluate(v=>{__hp.setTime(v.hour/24);__hp.weather.force(v.state,true);__hp.traffic.setEnabled(false);__hp.camOcclusion(false);__hp.teleport(v.x,v.z,0,.07,7);},{state,hour,x,z});
    await g.pg.waitForTimeout(4000);
    result.checks.push(await g.pg.evaluate(()=>{const h=__hp,r=h.scene.getObjectByName('weather_rain'),u=r.material.uniforms;return {state:h.weather.current.state,hour:h.dayNight.hours,sun:h.dayNight.sun.intensity,shadowsVisible:h.dayNight.shadowsVisible,hemi:h.dayNight.hemi.color.toArray(),wetness:h.weather.current.wetness,rain:r.geometry.attributes.position.count,splashes:Array.from(r.geometry.attributes.aSplash.array).filter(x=>x>0).length,maskType:u.uRoof.value.type,maskFinite:Array.from(u.uRoof.value.image.data).every(Number.isFinite)};}));
  }
  const [clear,overcast,rain,morning,fog]=result.checks;
  if(overcast.sun>clear.sun*.01||rain.sun>clear.sun*.001||fog.sun>morning.sun*.01)throw Error('Direct light suppression failed');
  if(!clear.shadowsVisible||overcast.shadowsVisible||rain.shadowsVisible||!morning.shadowsVisible||fog.shadowsVisible)throw Error('Covered direct light still schedules shadow updates');
  if(result.checks.some(c=>!c.maskFinite))throw Error('Invalid roof/ground mask');
  result.weatherResources=await g.pg.evaluate(async()=>{
    const ids=()=>{const r=__hp.scene.getObjectByName('weather_rain');return {geometry:r.geometry.id,material:r.material.id,roof:r.material.uniforms.uRoof.value.id,points:r.geometry.attributes.position.count,weatherObjects:__hp.scene.children.filter(o=>o.name.startsWith('weather_')).length};};
    const before=ids();for(let i=0;i<100;i++){__hp.weather.force(i%2?'clear':'showers',true);await new Promise(requestAnimationFrame);}
    return {before,after:ids()};
  });
  if(JSON.stringify(result.weatherResources.before)!==JSON.stringify(result.weatherResources.after))throw Error('Weather resources changed after 100 transitions');
  for(const [id,x,z,yaw,pitch,dist] of [['street',-165,482,0,.07,7],['junction',-20,162,1.2,.09,9],['opera',0,60,0,.12,12]]){
    await g.pg.evaluate(v=>{__hp.setTime(21/24);__hp.weather.force('showers',true);__hp.teleport(...v);},[x,z,yaw,pitch,dist]);
    await g.pg.waitForTimeout(4000);await g.pg.screenshot({path:path.join(out,`night_showers_${id}.png`)});
  }
}catch(e){result.errors.push(e.stack);process.exitCode=1;}
finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(result,null,2));await g.close();}
if(result.errors.length)process.exitCode=1;
