// Owner permission: corridor_plaque_room11, 16 November 2026. Original vector redraw.
import HANH_IMPORT from '../../../content/nq/rooms/hanh_lang.json' with {type:'json'};
import {contentTable,contentText,drawUiText} from '../../shared/ui_text.js';
import {canvasTexture,fontReady} from '../kit.js';
import {atlasFaces} from './faces.js';
const COPY=contentTable(HANH_IMPORT,'content/nq/rooms/hanh_lang.json');
export function corridorMarker({tier,tracker,lang,isDisposed}) {
  const texture=canvasTexture({width:1024,height:512,tracker,draw:ctx=>ctx.clearRect(0,0,1024,512)}),ctx=texture.image.getContext('2d');
  function paint(){
    if(isDisposed())return;
    ctx.clearRect(0,0,1024,512);
    drawCorridorBook(ctx,{lang});
    ctx.fillStyle='#a92320';ctx.fillRect(512,0,512,512);ctx.fillStyle='#fff0d4';ctx.font='600 38px "Be Vietnam Pro",sans-serif';drawUiText(ctx,contentText(COPY.strings.room11,'fire',lang),768,215,466);texture.needsUpdate=true;
  }
  const faces=[{key:'marker',p:[4.10,2.50,.135],s:[1.50,1.125,.004]},{key:'fire',p:[3.79,.80,.329],s:[.40,.20,.004]}];
  const mesh=atlasFaces(faces,texture,{tier,tracker,keys:['marker','fire'],columns:2,rows:1});mesh.material.alphaTest=.5;mesh.userData.nqRoom11Marker=true;
  paint();return {mesh,texture,ready:fontReady(paint).then(paint)};
}

// Same original book contours, extended owner scope corridor_plaque_named_rooms_a2.
export function drawCorridorBook(ctx,{lang,namesake,labels}={}) {
    // Open book, ascending right page and curled ribbon. Transparent corners
    // retain the outline on the wall; no photo pixels or rectangular backing.
    ctx.fillStyle='#18245b';ctx.strokeStyle='#e4bb61';ctx.lineWidth=9;ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(76,116);ctx.lineTo(205,105);ctx.quadraticCurveTo(247,102,269,139);
    ctx.quadraticCurveTo(317,89,477,63);ctx.lineTo(392,416);ctx.lineTo(280,411);ctx.lineTo(266,470);
    ctx.quadraticCurveTo(143,484,88,434);ctx.quadraticCurveTo(41,394,58,321);ctx.lineTo(74,257);ctx.lineTo(88,263);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#e4bb61';ctx.beginPath();ctx.moveTo(97,137);ctx.lineTo(204,126);ctx.quadraticCurveTo(245,122,268,165);
    ctx.quadraticCurveTo(317,116,447,93);ctx.lineTo(372,390);ctx.lineTo(279,386);ctx.lineTo(263,443);
    ctx.quadraticCurveTo(158,451,112,414);ctx.quadraticCurveTo(75,382,84,307);ctx.lineTo(101,318);
    ctx.quadraticCurveTo(91,379,127,398);ctx.lineTo(249,401);ctx.lineTo(258,373);ctx.lineTo(128,373);ctx.quadraticCurveTo(99,359,101,321);ctx.closePath();ctx.fill();
    // Self-drawn pen nib and deliberately simple ring / 100 / năm badge.
    ctx.fillStyle='#18245b';ctx.beginPath();ctx.moveTo(182,81);ctx.quadraticCurveTo(203,124,177,175);ctx.lineTo(150,214);ctx.lineTo(154,173);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.arc(171,159,6,0,Math.PI*2);ctx.fillStyle='#e4bb61';ctx.fill();
    ctx.fillStyle='#18245b';ctx.beginPath();ctx.arc(354,163,57,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#e4bb61';ctx.lineWidth=5;ctx.stroke();
    ctx.textAlign='center';ctx.textBaseline='top';ctx.fillStyle='#e4bb61';ctx.font='700 43px "Be Vietnam Pro",sans-serif';drawUiText(ctx,contentText(COPY.strings.room11,'centenary',lang),354,126,101);
    ctx.font='700 23px "Be Vietnam Pro",sans-serif';drawUiText(ctx,contentText(COPY.strings.room11,'years',lang),354,173,90);
    // Dark red on gold: WCAG contrast > 5:1, including the full Vietnamese copy.
    ctx.fillStyle='#861820';
    for(const [key,y,size] of [['line1',244,22],['line2',282,27],['line3',322,28]]){ctx.font='700 '+size+'px "Be Vietnam Pro",sans-serif';drawUiText(ctx,namesake?contentText(key==='line1'?labels:namesake.tileLines,key,lang):contentText(COPY.strings.room11,key,lang),251,y,282);}
}
