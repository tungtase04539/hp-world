// Self-made rod finishes. Painters are shared by local maps and the remote atlas.
export const ROD_IDS=Object.freeze(['life2_rod','life2_rod_son','life2_rod_mun','life2_rod_soi','life2_rod_xacu']);
export const ROD_ACCENTS=Object.freeze(['#CFB36B','#B3261E','#3B2A20','#141414','#EDE6F2']);
export function rodLookIndex(id){const i=ROD_IDS.indexOf(id);return i<0?0:i;}
export function paintRodLook(c,w,h,id){
 const look=rodLookIndex(id);c.save();c.scale(w/64,h/256);
 if(look<=1){
  const g=c.createLinearGradient(0,0,64,0);g.addColorStop(0,'#725329');g.addColorStop(.28,'#cfb36b');g.addColorStop(.55,'#ead398');g.addColorStop(1,'#9b783d');c.fillStyle=g;c.fillRect(0,0,64,256);
  for(let x=0;x<64;x+=3){c.fillStyle=x%2?'#ffffff18':'#4c401d20';c.fillRect(x,0,1,256);}
  for(let i=1;i<=7;i++){const y=Math.round(i*256/8);c.fillStyle='#695128';c.fillRect(0,y,64,2);c.fillStyle='#e6d39a';c.fillRect(0,y+2,64,2);c.fillStyle='#88733d';c.fillRect(0,y-2,64,1);}
  c.fillStyle='#5d4028';c.fillRect(0,244,64,12);for(let y=244;y<256;y+=2){c.fillStyle='#d8b578';c.fillRect(0,y,64,1);}
  // Broad lacquer bands remain red when the held shaft is only a few pixels wide.
  if(look===1)for(let i=1;i<=7;i++){const y=Math.round(i*256/8);c.fillStyle='#B3261E';c.fillRect(0,y-9,64,18);c.fillStyle='#e06643';c.fillRect(0,y-8,64,2);}
 }else{
  const g=c.createLinearGradient(0,0,64,0);
  const colors=look===2?['#2B1D16','#4A3426','#2B1D16']:look===3?['#141414','#2A2A2A','#141414']:['#210806','#3A0F0C','#210806'];
  g.addColorStop(0,colors[0]);g.addColorStop(.38,colors[1]);g.addColorStop(1,colors[2]);c.fillStyle=g;c.fillRect(0,0,64,256);
  if(look===2){
   for(let i=0;i<16;i++){c.strokeStyle=i%2?'#71503b66':'#1a110d99';c.lineWidth=.7;c.beginPath();c.moveTo(i*4,0);c.bezierCurveTo(i*4+6,80,i*4-5,160,i*4+2,256);c.stroke();}
   c.fillStyle='#E4C997';c.fillRect(0,231,64,25);
   for(let i=0;i<64;i++){c.fillStyle=i%2?'#98744766':'#fff0cf77';c.fillRect((i*17)%64,232+(i*7)%23,1+(i%3),1);}
  }else if(look===3){
   c.fillStyle='#ffffff0b';c.fillRect(22,0,2,256);c.fillStyle='#242424';c.fillRect(0,235,64,21);
   for(let y=236;y<256;y+=3){c.fillStyle='#454545';c.fillRect(0,y,64,1);}
   // Silver grip wraps stay distinct from the ebony rod's warm cork in a full frame.
   c.fillStyle='#DCE7EC';c.fillRect(0,235,64,5);c.fillRect(0,250,64,5);
  }else{
   // More pale inlay over the exposed height survives minification on the
   // tapered cylinder; the dark lacquer remains visible between flecks.
   for(let y=6;y<240;y+=6)for(let x=4;x<64;x+=16){const xx=x+(y%12?4:0);c.fillStyle=(x+y)%3?'#F6EEF8':'#DDEFF2';c.beginPath();c.moveTo(xx,y-2.2);c.lineTo(xx+10,y);c.lineTo(xx,y+2.2);c.lineTo(xx-10,y);c.closePath();c.fill();}
  }
  const count=look===3?5:4;for(let i=0;i<count;i++){c.fillStyle=look===3?'#DCE7EC':'#E3BE5A';c.fillRect(0,22+i*54,64,look===3?4:6);}
 }
 c.restore();
}
// Build once per look; callers own all returned resources. No THREE dependency at import time.
export function rodFittings(T,merge,id,tier){
 const look=rodLookIndex(id);if(tier===0||look===0)return null;
 const pieces=[],segments=tier===1?8:12;
 function piece(g,color,x=0,y=0,z=0){
  g.translate(x,y,z);const col=new T.Color(color),p=g.attributes.position,colors=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){colors[i*3]=col.r;colors[i*3+1]=col.g;colors[i*3+2]=col.b;}
  g.setAttribute('color',new T.BufferAttribute(colors,3));pieces.push(g);
 }
 function ring(y,color){const r=.025+(.012-.025)*y/3.6+.003,g=new T.TorusGeometry(r,.0025,3,segments);g.rotateX(Math.PI/2);piece(g,color,0,y);}
 if(look===1)ring(3.57,'#E3BE5A');
 else if(look===2||look===4){for(const y of [.12,.35,1.15,2.9])ring(y,'#E3BE5A');}
 else{
  for(const y of [.75,1.35,2,2.7,3.45]){
   piece(new T.BoxGeometry(.006,.006,.025),'#C5D5DD',0,y,.018);
   piece(new T.TorusGeometry(.014,.0025,3,segments),'#E3EEF1',0,y,.041);
  }
  // T1 reel spool/handle stay at eight radial segments; T2/3 use twelve.
  const spool=new T.CylinderGeometry(.032,.032,.045,segments,1);spool.rotateX(Math.PI/2);piece(spool,'#E3EEF1',0,.45,.075);
  piece(new T.BoxGeometry(.015,.06,.015),'#9AAEBB',0,.45,.035);
  piece(new T.BoxGeometry(.055,.008,.008),'#E3EEF1',.025,.43,.105);
  piece(new T.CylinderGeometry(.01,.01,.027,segments,1),'#312820',.054,.43,.105);
 }
 const geometry=merge(pieces);for(const g of pieces)g.dispose();return geometry;
}
