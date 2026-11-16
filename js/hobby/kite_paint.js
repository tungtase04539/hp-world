// Original procedural paper/ink only: deterministic, no images, writing or logos.
export function paintKiteSkin(c,size,design){
 c.save();c.scale(size/512,size/512);
 c.beginPath();for(let i=0;i<design.outline.length;i++){const p=design.outline[i];if(i)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1]);}c.closePath();
 c.fillStyle=design.colors[0];c.fill();c.save();c.clip();
 const line=(color,width,points)=>{c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.beginPath();for(let i=0;i<points.length;i++){if(i)c.lineTo(points[i][0],points[i][1]);else c.moveTo(points[i][0],points[i][1]);}c.stroke();};
 if(design.paint==='river'){
  for(let y=165;y<385;y+=52){c.strokeStyle=y%2?'#b9e3ed':'#8bcbd9';c.lineWidth=16;c.beginPath();c.moveTo(70,y);c.bezierCurveTo(140,y-32,170,y+30,245,y);c.bezierCurveTo(320,y-30,345,y+30,440,y);c.stroke();}
  line('#105c6688',3,[[256,54],[256,416]]);
 }else if(design.paint==='petals'){
  for(const [x,y,a] of [[190,180,.5],[290,230,-.5],[245,315,.3],[330,160,.8]]){
   c.save();c.translate(x,y);c.rotate(a);c.fillStyle='#efb4a0';c.beginPath();c.moveTo(0,-18);c.bezierCurveTo(20,-8,16,12,0,24);c.bezierCurveTo(-12,8,-13,-5,0,-18);c.fill();c.restore();
  }
 }else if(design.paint==='leaf'){
  line('#80563a',5,[[256,45],[256,435]]);
  for(const y of [150,230,310,370]){const dx=y<200?52:y<330?72:48;line('#80563a',3,[[256,y+35],[256-dx,y]]);line('#80563a',3,[[256,y+35],[256+dx,y]]);}
 }else if(design.paint==='cloud'){
  for(const y of [205,240,271]){c.strokeStyle='#a6d8e8';c.lineWidth=6;c.beginPath();c.moveTo(90,y);c.bezierCurveTo(170,y-18,300,y+15,424,y-7);c.stroke();}
 }else if(design.paint==='boat'){
  c.fillStyle='#c8dce1';c.beginPath();c.moveTo(160,277);c.lineTo(352,277);c.lineTo(320,331);c.lineTo(192,331);c.closePath();c.fill();
  line('#567b8c',4,[[160,277],[352,277],[320,331],[192,331],[160,277]]);
  line('#567b8c',4,[[256,160],[256,277],[182,277],[256,160]]);
  line('#9c896a',2,[[70,245],[256,331],[445,245]]);
 }
 // Fine paper fibres are placed arithmetically; each rendering has identical paint operations.
 for(let i=0;i<38;i++){c.fillStyle=design.paint==='paper'||design.paint==='cloud'?'#b4a78c12':'#fff3d812';c.fillRect(40+(i*71)%430,35+(i*103)%440,8+(i%4),.8);}
 c.restore();
 c.beginPath();for(let i=0;i<design.outline.length;i++){const p=design.outline[i];if(i)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1]);}c.closePath();
 c.strokeStyle=design.paint==='leaf'?'#21543d':'#7d6449';c.lineWidth=3;c.stroke();c.restore();
}
