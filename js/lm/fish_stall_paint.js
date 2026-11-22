import * as THREE from 'three';

// The two flank paintings share a sheet with the bamboo weave and the scale dial.
// X runs from the tail stock to the snout. The dorsal edge is at the top.
export function fishStallAtlas(low) {
  const canvas=document.createElement('canvas'), size=low?256:512;
  canvas.width=canvas.height=size;
  const g=canvas.getContext('2d');
  g.scale(size/512,size/512);
  function oval(x,y,rx,ry,fill){
    g.fillStyle=fill;g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*Math.PI);g.fill();
  }
  function stroke(points,color,width){
    g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.lineCap='round';g.beginPath();
    points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();
  }
  for(const [row,red] of [[0,false],[160,true]]){
    g.save();g.translate(0,row);
    const sheen=g.createLinearGradient(0,0,5,155);
    const colors=red?['#7c3134','#d86352','#f29376','#ffdbc3','#c08172']:['#213e4e','#426875','#8dabad','#e4eeee','#889b9e'];
    [0,.19,.43,.72,1].forEach((v,i)=>sheen.addColorStop(v,colors[i]));
    g.fillStyle=sheen;g.fillRect(0,0,512,160);
    // Individual scutes catch light across the lateral line.
    for(let j=0;j<9;j++)for(let i=0;i<28;i++){
      const x=26+i*13+(j%2)*6,y=28+j*11;
      g.strokeStyle=j<3?'#ffffff38':'#25485838';g.lineWidth=1.6;g.beginPath();g.arc(x,y,6,-1.05,1.02);g.stroke();
    }
    for(let i=0;i<13;i++){
      const x=25+i*24,dy=Math.sin(i*1.8)*9;
      stroke([[x,8],[x+3,18],[x-3,30+dy],[x+4,41+dy]],red?'#ae514a':'#284957',red?2:4);
    }
    stroke([[12,77],[95,74],[190,70],[282,75],[333,78]],red?'#f0ad8e':'#d9dfae',3);
    stroke([[352,39],[341,63],[345,88],[366,109]],'#4a5756',4);
    stroke([[358,42],[350,67],[356,92],[372,104]],red?'#ffcdb0':'#ecf3e3',3);
    // Dark pectoral fin, gill cover, iris, pupil, glint and divided lip.
    g.fillStyle=red?'#ae6454':'#577677';g.beginPath();g.moveTo(343,87);g.quadraticCurveTo(316,90,291,111);g.quadraticCurveTo(326,106,343,87);g.fill();
    oval(417,59,23,25,'#24383a');oval(417,59,18,20,red?'#e9b36e':'#e1cc78');
    oval(420,59,12,15,'#102a31');oval(425,52,4.5,5,'#ffffff');
    stroke([[464,84],[490,82],[510,76]],red?'#964f48':'#475d62',3.5);
    g.restore();
  }
  g.fillStyle='#a4743d';g.fillRect(0,320,256,192);
  for(let j=-14;j<32;j++){
    const x=j*13;
    stroke([[x,322],[x+184,510]],'#e1b56f',6);
    stroke([[x,510],[x+184,322]],'#c99253',5);
    stroke([[x+3,510],[x+187,322]],'#76502d',1.5);
  }
  g.fillStyle='#326961';g.fillRect(256,320,256,192);
  oval(384,416,84,86,'#b9c5bb');oval(384,416,78,79,'#f4eed8');
  for(let i=0;i<33;i++){
    const a=Math.PI*.72+i*Math.PI*1.56/32,c=Math.cos(a),s=Math.sin(a),r=i%4?63:55;
    stroke([[384+r*c,416+r*s],[384+71*c,416+71*s]],'#34433d',i%4?2:4);
  }
  stroke([[386,419],[354,368]],'#ad3225',5);oval(384,416,6,6,'#34433d');
  // A narrow plank sample outside the dial. Long grain follows the tabletop.
  g.fillStyle='#ae875f';g.fillRect(474,321,38,191);
  for(let j=0;j<21;j++){
    const x=475+j*1.8;
    stroke([[x,322],[x+.8,352],[x-1,394],[x+1.3,431],[x-.4,465],[x,510]],
      j%3?'#947052':'#c39e77',j%3?.65:1.1);
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

// Canvas pixels to texture coordinates. Inset the occupied regions to avoid atlas bleed.
export const paintUV=(x,y)=>[x/512,1-y/512];
