// Owner permission: corridor_plaque_room11, 16 November 2026. Original vector redraw.
import HANH_IMPORT from '../../../content/nq/rooms/hanh_lang.json' with {type:'json'};
import {contentTable,contentText,drawUiText} from '../../shared/ui_text.js';
import {canvasTexture,fontReady} from '../kit.js';
import {atlasFaces} from './faces.js';
const COPY=contentTable(HANH_IMPORT,'content/nq/rooms/hanh_lang.json');
export function corridorMarker({tier,tracker,lang,isDisposed}) {
  const texture=canvasTexture({width:1024,height:256,tracker,draw:ctx=>{ctx.fillStyle='#eee7d7';ctx.fillRect(0,0,1024,256);}}),ctx=texture.image.getContext('2d');
  function paint(){
    if(isDisposed())return;
    ctx.fillStyle='#bd9160';ctx.fillRect(0,0,512,256);ctx.strokeStyle='#745125';ctx.lineWidth=8;ctx.strokeRect(5,5,502,246);
    // Deliberately simple: ring, 100, năm. No school crest details or photo pixels.
    ctx.strokeStyle='#5a0d12';ctx.lineWidth=8;ctx.beginPath();ctx.arc(76,123,52,0,Math.PI*2);ctx.stroke();
    ctx.textAlign='center';ctx.textBaseline='top';ctx.fillStyle='#5a0d12';ctx.font='700 37px "Be Vietnam Pro",sans-serif';drawUiText(ctx,contentText(COPY.strings.room11,'centenary',lang),76,91,90);ctx.font='700 28px "Be Vietnam Pro",sans-serif';drawUiText(ctx,contentText(COPY.strings.room11,'years',lang),76,134,90);
    for(const [key,y,size] of [['line1',43,23],['line2',100,27],['line3',154,29]]){ctx.font='700 '+size+'px "Be Vietnam Pro",sans-serif';drawUiText(ctx,contentText(COPY.strings.room11,key,lang),318,y,360);}
    ctx.fillStyle='#a92320';ctx.fillRect(512,0,512,256);ctx.fillStyle='#fff0d4';ctx.textAlign='center';ctx.font='600 38px "Be Vietnam Pro",sans-serif';drawUiText(ctx,contentText(COPY.strings.room11,'fire',lang),768,105,466);texture.needsUpdate=true;
  }
  const faces=[{key:'marker',p:[3.80,2.05,.125],s:[1.46,.58,.004]},{key:'fire',p:[3.79,.80,.329],s:[.40,.20,.004]}];
  const mesh=atlasFaces(faces,texture,{tier,tracker,keys:['marker','fire'],columns:2,rows:1});mesh.userData.nqRoom11Marker=true;
  paint();return {mesh,texture,ready:fontReady().then(paint)};
}
