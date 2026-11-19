import NAMES_IMPORT from '../../../content/nq/namesakes.json' with {type:'json'};
import {contentTable,contentText,drawUiText,uiFormat,uiWrap} from '../../shared/ui_text.js';
import {canvasTexture,fontReady} from '../kit.js';
import {atlasFaces} from './faces.js';
import {drawCorridorBook} from './corridor_marker.js';
const NAMES=contentTable(NAMES_IMPORT,'content/nq/namesakes.json');
export function introEntries(lang='vi') {
  return [...NAMES.intro.lines.map(line=>({id:'namesake_rooms',text:contentText(line,lang,lang)})),
    {id:'namesake_rooms',text:contentText(NAMES.intro,'note',lang),sourceLine:uiFormat(contentText(NAMES.labels,'source',lang),{domain:contentText(NAMES.intro.sources[0],'domain',lang)})}];
}
export function createNamesakeCorridor({tier,tracker,lang='vi',cell,isDisposed=()=>false}={}) {
  const texture=canvasTexture({width:1024,height:1024,tracker,draw:()=>{}}),ctx=texture.image.getContext('2d');
  const people=NAMES.namesakes.slice(1),keys=['intro',...people.map(p=>p.id),...people.map(p=>'number_'+p.id)];
  const regions={intro:[0,0,1,.5]};
  people.forEach((p,i)=>{regions[p.id]=[i/3,.5,1/3,.25];regions['number_'+p.id]=[i/3,.80,1/3,.20];});
  function paint(){
    if(isDisposed())return;ctx.clearRect(0,0,1024,1024);ctx.fillStyle='#f7edda';ctx.fillRect(0,0,1024,512);ctx.strokeStyle='#ad8a4e';ctx.lineWidth=6;ctx.strokeRect(12,12,1000,488);ctx.textAlign='left';ctx.textBaseline='top';ctx.fillStyle='#342f27';let y=28;
    for(const [value,size,weight]of [[contentText(NAMES.intro,'title',lang),50,700],...NAMES.intro.lines.map(row=>[contentText(row,lang,lang),28,400]),[contentText(NAMES.intro,'note',lang),26,400]]){
      ctx.font=weight+' '+size+'px "Be Vietnam Pro",sans-serif';
      for(const line of uiWrap(value,940,s=>ctx.measureText(s).width)){drawUiText(ctx,line,42,y,940);y+=size*1.22;}y+=10;
    }
    for(const [i,namesake]of people.entries()){
      ctx.save();ctx.translate(i*1024/3,512);ctx.scale(2/3,.5);drawCorridorBook(ctx,{lang,namesake,labels:NAMES.labels});ctx.restore();
      ctx.save();ctx.translate(i*1024/3,819.2);ctx.scale(2/3,.8);ctx.fillStyle='#262c6e';ctx.fillRect(0,0,512,256);ctx.fillStyle='#fffdf4';ctx.textAlign='center';ctx.textBaseline='top';ctx.font='600 195px "Be Vietnam Pro",sans-serif';drawUiText(ctx,contentText(namesake.room.number,lang,lang),256,8,480);ctx.restore();
    }
    texture.needsUpdate=true;
  }
  const intro=cell.rects.find(r=>r.prop==='namesake_intro');
  const faces=[{key:'intro',p:[intro.x+intro.w/2,1.65,.042],s:[1.40,.70,.004]}];
  for(const person of people){const r=cell.rects.find(r=>r.prop==='namesake_name'&&r.o.namesake===person.id),door=cell.rects.find(r=>r.prop==='named_door'&&r.o.namesake===person.id);
    faces.push({key:person.id,p:[r.x+.75,2.45,.135],s:[1.5,1.125,.004]},{key:'number_'+person.id,p:[door.x+1.1,2.99,.166],s:[.30,.15,.004]});
  }
  const mesh=atlasFaces(faces,texture,{tier,tracker,keys,regions});mesh.userData.nqAtlas=false;mesh.userData.nqNamedCorridor=true;mesh.material.alphaTest=.5;
  paint();return {mesh,texture,ready:fontReady(paint).then(paint)};
}
