// All glyphs are geometry. Never paint text, digits or key legends in a picture.
const RED='#cf4b50',BLUE='#397bd4',GOLD='#e8be56',GREY='#89939f',INK='#253b50';
export function paintPictogram(ctx, code, x=0, y=0, w=160, h=100) {
  ctx.save();ctx.translate(x,y);ctx.scale(w/160,h/100);ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';
  const line=(a,b,c,d,col=INK)=>{ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();};
  const dot=(a,b,r,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.arc(a,b,r,0,Math.PI*2);ctx.fill();};
  const rect=(a,b,c,d,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.roundRect(a,b,c,d,5);ctx.fill();};
  const ring=(a,b,r,col)=>{ctx.strokeStyle=col;ctx.beginPath();ctx.arc(a,b,r,0,Math.PI*2);ctx.stroke();};
  const arrow=(a,b,c,d,col=GOLD)=>{line(a,b,c,d,col);line(c,d,c-8,d-6,col);line(c,d,c-8,d+6,col);};
  const person=(a,b,col,lean=0)=>{dot(a+lean,b-18,5,col);line(a+lean,b-12,a,b+8,col);line(a,b-5,a-10,b+3,col);line(a,b-5,a+11,b+1,col);line(a,b+8,a-7,b+22,col);line(a,b+8,a+8,b+22,col);};
  const rope=()=>{line(12,54,148,54,GREY);rect(77,48,6,13,RED);line(49,27,49,82,INK);line(111,27,111,82,INK);for(let i=0;i<4;i++){person(13+i*9,39,RED,-4);person(120+i*9,39,BLUE,4);}arrow(80,76,52,76);};
  const beat=()=>{ring(55,39,24,INK);ring(55,39,33,GOLD);rect(17,80,77,12,GREY);dot(128,76,17,BLUE);line(126,52,126,76,GOLD);};
  const brace=()=>{person(52,43,RED,13);rect(89,31,53,14,GREY);rect(89,31,37,14,'#5ca680');rect(88,68,54,18,GREY);};
  const goal=()=>{ctx.strokeStyle=INK;ctx.strokeRect(24,16,112,65);};
  const grid=()=>{goal();line(61,16,61,81);line(99,16,99,81);line(24,38,136,38);line(24,59,136,59);};
  const star=(a,b,r)=>{ctx.fillStyle=GOLD;ctx.beginPath();for(let i=0;i<10;i++){const angle=i*Math.PI/5-Math.PI/2,rr=i%2?r*.45:r;i?ctx.lineTo(a+Math.cos(angle)*rr,b+Math.sin(angle)*rr):ctx.moveTo(a,b-r);}ctx.closePath();ctx.fill();};
  const map={'A-N1':'A-S1','B-N1':'B-S2','B-N2':'B-S4','B-N3':'B-S1','C-N1':'C-S1','C-N2':'C-S3','C-N3':'C-S4','B-T1':'B-S2','B-T2':'B-S4','B-T3':'B-S3','C-T1':'C-S1','C-T2':'C-S2','C-T3':'C-S4'};
  const key=map[code]||code.replace('-N','-S').replace('-T','-S');
  if(code==='A-T1'){for(let i=0;i<4;i++){person(27+i*35,44,RED);ring(27+i*35,78,12,RED);}arrow(66,13,62,28);}
  else if(code==='A-T2'){rect(30,12,96,49,BLUE);star(78,36,15);dot(83,82,13,GOLD);}
  else if(code==='A-T3'){rect(30,12,102,76,GREY);for(let i=0;i<3;i++){rect(38,23+i*17,36,12,RED);rect(83,23+i*17,36,12,BLUE);}dot(136,12,8,GOLD);}
  else if(code==='A-N3'){dot(69,59,21,GOLD);ring(69,59,14,INK);dot(96,62,17,GOLD);dot(91,22,9,RED);}
  else if(code==='A-N2'||key==='A-S3'){for(let i=0;i<8;i++){dot(21+i*17,45,7,i<4?RED:i<6?BLUE:GREY);if(key==='A-S3'){line(17+i*17,45,20+i*17,48,'#fff');line(20+i*17,48,25+i*17,40,'#fff');}}line(69,69,91,89,GOLD);line(91,69,69,89,GOLD);}
  else if(key==='A-S1'){for(let j=0;j<2;j++){line(8+j*82,29,72+j*82,29);line(12+j*82,29,12+j*82,63);line(68+j*82,29,68+j*82,63);for(let i=0;i<4;i++)rect(17+j*82+i*12,50,10,11,j?BLUE:RED);}person(53,77,INK);arrow(66,79,91,59);}
  else if(key==='A-S2'){person(38,41,RED);person(122,41,BLUE);arrow(57,35,101,35);rect(53,73,57,19,GREY);for(let i=0;i<4;i++)dot(62+i*13,82,3,GOLD);}
  else if(key==='A-S4'){ctx.setLineDash([4,4]);ctx.strokeStyle=GREY;ctx.strokeRect(23,36,30,31);ctx.setLineDash([]);arrow(60,51,91,51);person(120,43,GREY);line(104,69,138,69,GREY);}
  else if(key==='A-S5'){rect(23,13,78,45,BLUE);dot(55,32,8,RED);dot(68,32,8,RED);line(50,35,62,47,RED);line(74,35,62,47,RED);person(46,72,RED);person(114,72,BLUE);}
  else if(key==='B-S1'||code==='B-N3'){rope();if(code==='B-N3')for(let i=0;i<3;i++)dot(67+i*14,94,4,i<2?GOLD:GREY);}
  else if(key==='B-S2'||code==='B-N1')beat();
  else if(key==='B-S3'){for(let i=0;i<4;i++)dot(37+i*28,37,9,GOLD);arrow(31,74,133,74);}
  else if(key==='B-S4'||code==='B-N2')brace();
  else if(key==='B-S5'){for(let i=0;i<3;i++){ring(31+i*48,52,19,BLUE);for(let j=0;j<=i;j++)dot(31+i*48+(j-i/2)*9,52,3,GOLD);}person(127,10,RED);}
  else if(key==='C-S1'){goal();line(101,32,117,32,GOLD);line(109,24,109,40,GOLD);for(let i=0;i<5;i++)rect(141,18+i*13,9,13,[RED,GOLD,'#5ca680',GOLD,RED][i]);arrow(126,49,146,49);}
  else if(key==='C-S2'){grid();rect(101,18,32,18,GOLD);person(84,57,BLUE,12);}
  else if(key==='C-S3'){grid();rect(26,18,108,18,'#b49b61');rect(63,18,34,18,GOLD);ring(80,48,39,GOLD);}
  else if(key==='C-S4'){dot(75,61,22,INK);dot(75,61,16,'#fff');star(75,19,14);dot(120,65,9,GREY);dot(140,65,9,GREY);}
  else if(key==='C-S5'){for(let i=0;i<4;i++)person(27+i*33,49,RED);arrow(25,86,139,86);}
  ctx.restore();
}
