// Original, deterministic line art. No likeness, insignia or reproduced score.
export function drawNamesakeMotif(ctx,motif,x,y,w,h,seed=1933) {
  let state=seed>>>0;
  const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  ctx.save();ctx.translate(x,y);ctx.scale(w/300,h/300);
  ctx.strokeStyle='#5b4b36';ctx.fillStyle='#5b4b36';ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';
  if(motif==='mountain_road') {
    ctx.beginPath();ctx.moveTo(18,156);ctx.lineTo(77,80);ctx.lineTo(124,130);ctx.lineTo(177,60);ctx.lineTo(281,159);ctx.stroke();
    ctx.beginPath();ctx.moveTo(163,132);ctx.bezierCurveTo(84,167,239,183,146,217);ctx.bezierCurveTo(102,233,93,248,108,275);ctx.stroke();
    ctx.beginPath();ctx.moveTo(173,135);ctx.bezierCurveTo(110,167,260,189,169,225);ctx.bezierCurveTo(137,241,139,258,154,275);ctx.stroke();
  } else if(motif==='music_brush') {
    ctx.lineWidth=4;
    for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(22,100+i*17);ctx.lineTo(247,100+i*17);ctx.stroke();}
    for(let i=0;i<7;i++){const px=37+i*29,py=102+next()*62;ctx.beginPath();ctx.ellipse(px,py,7,5,-.35,0,Math.PI*2);ctx.fill();}
    ctx.beginPath();ctx.moveTo(240,202);ctx.lineTo(273,75);ctx.lineTo(281,79);ctx.lineTo(252,207);ctx.closePath();ctx.stroke();
    ctx.beginPath();ctx.moveTo(240,202);ctx.quadraticCurveTo(217,213,224,248);ctx.quadraticCurveTo(249,238,252,207);ctx.stroke();
  } else if(motif==='pen_paper') {
    ctx.strokeRect(42,51,183,213);
    ctx.beginPath();ctx.moveTo(75,93);ctx.lineTo(193,93);ctx.moveTo(75,119);ctx.lineTo(178,119);ctx.stroke();
    ctx.beginPath();ctx.moveTo(248,119);ctx.lineTo(260,185);ctx.lineTo(202,235);ctx.lineTo(218,163);ctx.closePath();ctx.stroke();
    ctx.beginPath();ctx.moveTo(202,235);ctx.lineTo(239,179);ctx.stroke();ctx.beginPath();ctx.arc(240,177,4,0,Math.PI*2);ctx.stroke();
  } else if(motif==='open_book') {
    ctx.beginPath();ctx.moveTo(150,75);ctx.quadraticCurveTo(98,43,27,65);ctx.lineTo(27,234);ctx.quadraticCurveTo(94,212,150,246);ctx.quadraticCurveTo(203,213,273,235);ctx.lineTo(273,65);ctx.quadraticCurveTo(203,43,150,75);ctx.lineTo(150,246);ctx.stroke();
    for(let i=0;i<5;i++){const yy=99+i*25;ctx.beginPath();ctx.moveTo(49,yy);ctx.quadraticCurveTo(92,yy-9,129,yy+7);ctx.moveTo(171,yy+7);ctx.quadraticCurveTo(212,yy-9,251,yy);ctx.stroke();}
  } else throw new TypeError('nq_namesake_motif');
  ctx.restore();
}
