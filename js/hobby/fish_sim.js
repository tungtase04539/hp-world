// Allocation-free kinematics. All coordinates are metres; +Z is the actor's forward.
export const PHASE_END=Object.freeze({ready:0,casting:.55,floating:0,nibble:0,bite:0,hooked:0,reeling:0,settling:0,result:1.2,returning:.6,expired:0});
export const floatReadabilityScale=distance=>Math.max(1,Math.min(3.5,distance/7));
// Optical sprite size compensates for its parent's physical readability scale.
export const floatGlowScale=scale=>Math.min(.012,.0165/scale);
export const floatGlowEnergy=tier=>tier>=2?1.6:3;
// @frame
export function reelFloatPosition(out,spot,tip,surface,progress){
 const p=Math.max(0,Math.min(1,progress)),lift=Math.max(0,(p-.85)/.15);
 out.set(spot.cx+(tip.x-spot.cx)*p,p===1?tip.y:surface+.01+(tip.y-surface-.01)*lift,spot.cz+(tip.z-spot.cz)*p);
 return out;
}
// @endframe
export class FishKinematics {
 constructor(){this.pitch=70;this.buttX=-.1;this.buttY=1;this.buttZ=-.05;this.direction=[0,1,0];this.right=[0,0,0];this.left=[0,0,0];this.tip=[0,0,0];this.grip=1;}
 // @frame
 step(phase,elapsed,tension,dt=0){
  let pitch=20;
  if(phase==='ready')pitch=70;
  else if(phase==='casting'){
   if(elapsed<.35){const t=elapsed/.35;pitch=70+40*t*t*(3-2*t);}
   else if(elapsed<.55){const t=(elapsed-.35)/.2;pitch=110-90*t*t*(3-2*t);}
  }else if(phase==='reeling'||phase==='hooked')pitch=30+25*tension;
  else if(phase==='result')pitch=65;
  this.pitch=phase==='casting'||!dt?pitch:this.pitch+(pitch-this.pitch)*(1-Math.exp(-12*dt));
  const a=this.pitch*Math.PI/180,sy=Math.sin(a),cs=Math.cos(a),sx=.5*cs*cs,sz=Math.sign(cs)*Math.sqrt(Math.max(0,cs*cs-sx*sx));
  this.direction[0]=sx;this.direction[1]=sy;this.direction[2]=sz;
  this.right[0]=this.buttX+.15*sx;this.right[1]=this.buttY+.15*sy;this.right[2]=this.buttZ+.15*sz;
  this.left[0]=this.buttX+.6*sx;this.left[1]=this.buttY+.6*sy;this.left[2]=this.buttZ+.6*sz;
  this.tip[0]=this.buttX+3.6*sx;this.tip[1]=this.buttY+3.6*sy;this.tip[2]=this.buttZ+3.6*sz;
 }
 // @endframe
}
