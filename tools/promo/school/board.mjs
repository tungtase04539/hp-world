import {loadContentTable,contentText,uiPlain,uiWrap,drawUiText} from '/js/shared/ui_text.js';
import {feedBoardLines} from '/js/nq/glue/feeds.js';

// Five accepted messages leave the sixth card clear for the live chalk gesture.
export async function createReadableBoard(hp,entries) {
  const templates=await loadContentTable('content/nq/board_templates.json');
  const room=await loadContentTable('content/nq/rooms/lop_hoc.json');
  const cards=feedBoardLines({entries,seed:[],templates,lang:'vi'});
  if(cards.length!==6)throw new Error('The tribute board requires six approved messages');
  await document.fonts.load('400 48px "Be Vietnam Pro"',cards.map(c=>uiPlain(c.text)).join(' '));
  const canvas=document.createElement('canvas');canvas.width=2304;canvas.height=1152;
  const ctx=canvas.getContext('2d'),margin=72,colWidth=1080,rowHeight=300;
  ctx.fillStyle='#102a24';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.textBaseline='top';ctx.textAlign='left';ctx.font='600 68px "Be Vietnam Pro"';ctx.fillStyle='#ffe3a3';
  drawUiText(ctx,contentText(room,'header','vi'),margin,36);
  ctx.fillStyle='#8eaf9b';ctx.fillRect(margin,126,canvas.width-margin*2,3);
  cards.slice(0,5).forEach((card,i)=>{
    const x=margin+(i%2)*colWidth,y=166+Math.floor(i/2)*rowHeight;
    ctx.font='400 48px "Be Vietnam Pro"';ctx.fillStyle='#f4f4e5';
    const lines=uiWrap(card.text,colWidth-88,t=>ctx.measureText(t).width);
    if(lines.length>4)throw new Error('Tribute message does not fit its film card');
    lines.forEach((line,j)=>drawUiText(ctx,line,x,y+j*59));
    ctx.font='400 30px "Be Vietnam Pro"';ctx.fillStyle='#b5cebb';
    drawUiText(ctx,card.sig,x,y+lines.length*59+8);
  });
  const board=hp.scene.getObjectByName('nq_yard_messages');
  if(!board)throw new Error('Missing in-world tribute board');
  const texture=new hp.THREE.CanvasTexture(canvas);texture.colorSpace=hp.THREE.SRGBColorSpace;
  texture.anisotropy=4;board.material.map=texture;board.material.emissiveMap=texture;board.material.needsUpdate=true;
  return {messages:5,acceptedMessages:cards.length,columns:2,rows:3,writingSpace:'lower-right card',texture:[canvas.width,canvas.height],source:'accepted local API templates'};
}
