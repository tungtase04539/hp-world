// Synthetic browser for runProbe's boot order, comparison files and verdicts.
// No WebGL/image or performance evidence is produced by this fixture.
import {deflateSync} from 'node:zlib';
export const trace=[];
let scenario='exact';
export function reset(value='exact'){trace.length=0;scenario=value;}
function png(red) {
  const chunk=(type,data)=>{
    const name=Buffer.from(type),payload=Buffer.concat([name,data]),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);payload.copy(out,4);
    let crc=0xffffffff;for(const b of payload){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    out.writeUInt32BE((crc^0xffffffff)>>>0,out.length-4);return out;
  };
  const header=Buffer.alloc(13);header.writeUInt32BE(1);header.writeUInt32BE(1,4);header[8]=8;header[9]=6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(Buffer.from([0,red,40,60,255]))),chunk('IEND',Buffer.alloc(0))]);
}
export const chromium={async launch(){
  let boots=0;
  return {version:()=> 'synthetic',close:async()=>{},async newContext(options){
    const role=['base','control','final'][boots++%3],entry={role,options,views:[],closed:false};trace.push(entry);
    let view,profile,cellRoute;
    const page={on(){},setDefaultTimeout(){},waitForFunction:async()=>{},addStyleTag:async()=>{},
      route:async(pattern,handler)=>{cellRoute=handler;entry.routePattern=String(pattern);},
      goto:async url=>{entry.url=url;profile=new URL(url).searchParams.get('qaProfile');await cellRoute?.({fulfill:async response=>{entry.injectedSource=response.body;}});},
      async evaluate(fn,arg){
        if(arg?.view){view=arg.view;entry.views.push(view.id);return {settled:true,atlasStream:{stable:8,stableFrames:8}};}
        if(fn.toString().includes('gfxKeys'))return {tier:profile==='T3'?3:1,gpu:'synthetic',profile};
        if(fn.toString().includes('__xb10LinkedSources'))return [{vertex:['synthetic vertex'],fragment:['synthetic fragment']}];
        if(fn.name==='auditCellAtlasInPage')return {schema:'hp-xb10-cell-atlas/1',source:'synthetic fixture',complete:true,pages:[{name:'cellAtlas0',width:1,height:1,rgbaSha256:'synthetic'}]};
      },locator:()=>({boundingBox:async()=>({x:0,y:0,width:1,height:1})}),
      screenshot:async()=>{
        let red=20;
        if(scenario==='nondeterministic'&&profile==='T3'){
          if(role==='control'&&['pano_071_h180','game_8'].includes(view.id))red=21;
          if(role==='base'&&view.id==='game_8')red=22;
        }
        return png(red);
      }};
    return {addInitScript:async()=>{},newPage:async()=>page,close:async()=>{entry.closed=true;}};
  }};
}};
