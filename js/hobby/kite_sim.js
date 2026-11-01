import {kiteEquilibrium,KITE_WMIN} from '../shared/kite.js';
export function createKiteState(){
  return {mode:'ready',launchFailed:false,L:5,theta:.3,phi:0,time:0,lowTime:0,stallTime:0,reelSpeed:0,W:0,windTrend:0,windWarning:false,warningAge:0,warningTheta:0,windSample:false,
    x:0,y:0,z:0,altitude:0,best:0,highTime:0,experience:false,tension:0};
}
export function launchKite(s){
  s.mode='launch';s.launchFailed=false;s.L=5;s.theta=.3;s.phi=0;s.time=0;s.lowTime=0;s.stallTime=0;
  s.reelSpeed=0;s.W=0;s.windTrend=0;s.windWarning=false;s.warningAge=0;s.warningTheta=0;s.windSample=false;s.best=0;s.highTime=0;s.experience=false;s.tension=0;
  return s;
}
// Positive lineInput pays out, negative reels in. Public steps are bounded to 50 ms by the session.
// @frame
export function stepKite(s,dt,ms,steer,lineInput){
  if(s.mode==='ready'||s.mode==='landed'||s.mode==='tangled')return s;
  dt=Math.max(0,Math.min(.05,dt));if(!dt)return s;
  steer=Math.max(-1,Math.min(1,steer));lineInput=Math.max(-1,Math.min(1,lineInput));
  const old=s.L;
  s.L=Math.max(3,Math.min(60,s.L+lineInput*(lineInput>0?3:2.5)*dt));
  const previousWind=s.W;
  s.reelSpeed=(old-s.L)/dt;s.W=Math.max(0,ms)+Math.max(0,s.reelSpeed);s.time+=dt;
  const trend=s.windSample?(s.W-previousWind)/dt:0;s.windSample=true;
  s.windTrend+=(trend-s.windTrend)*(1-Math.exp(-dt*4));
  const risk=s.W<KITE_WMIN*1.15&&(s.windTrend<-.001||s.W<KITE_WMIN);
  if(risk&&!s.windWarning){s.windWarning=true;s.warningAge=0;s.warningTheta=Math.max(0,s.theta);}
  if(s.W>=KITE_WMIN*1.15){s.windWarning=false;s.warningAge=0;}
  if(s.windWarning)s.warningAge+=dt;
  s.phi=Math.max(-1.25,Math.min(1.25,s.phi+(steer*(.6+.15*s.W)-.25*Math.sin(s.phi)+.025*Math.sin(s.time*1.7))*dt));
  if(s.W<KITE_WMIN){
    s.lowTime+=dt;
    if(s.lowTime>=1.2){
      s.stallTime+=dt;s.mode=s.stallTime<.35?'stall':'falling';
    }
  }else{
    s.lowTime=0;s.stallTime=0;
    if((s.mode==='stall'||s.mode==='falling')&&(!s.launchFailed||kiteEquilibrium(s.W,s.phi)>.34)){s.mode='flying';s.launchFailed=false;}
  }
  if(s.mode==='stall'||s.mode==='falling')s.theta-=(.35+.2*s.theta)*dt;
  else s.theta+=.8*(kiteEquilibrium(s.W,s.phi)-s.theta)*dt;
  s.theta-=.15*Math.abs(steer)*dt;
  if(s.reelSpeed<0)s.theta-=.008*(-s.reelSpeed)*dt;
  // A sudden lull otherwise touches down in <2 s. Spend the remaining lift in a
  // short glide, giving the predictive notice a real 3 s response window (+HUD cadence).
  // Reeling still restores lift immediately; obstacles remain authoritative.
  if(s.windWarning&&s.warningAge<3.25&&s.W<KITE_WMIN)s.theta=Math.max(s.theta,s.warningTheta*(1-s.warningAge/3.25));
  s.theta=Math.max(-.5,Math.min(1.35,s.theta));
  if(s.mode==='launch'&&s.time>=3){s.launchFailed=s.theta<=.34;s.mode=s.launchFailed?'falling':'flying';}
  s.tension=Math.max(0,Math.min(1,(s.W-1)/8))*Math.max(0,Math.cos(s.phi));
  return s;
}
// @endframe
// @frame
export function kitePosition(s,wind,hand){
  const c=Math.cos(s.phi),sn=Math.sin(s.phi),d=s.L*Math.cos(s.theta);
  s.x=hand.x+d*(wind.dx*c-wind.dz*sn);
  s.z=hand.z+d*(wind.dz*c+wind.dx*sn);
  s.y=hand.y+s.L*Math.sin(s.theta)*.92;
  return s;
}
// @endframe
// obstacleTop is absolute world Y, zero/no obstacle is represented by -Infinity.
// @frame
export function resolveKite(s,dt,ground,obstacleTop){
  if(s.mode==='ready'||s.mode==='landed'||s.mode==='tangled')return s;
  s.altitude=s.y-ground;s.best=Math.max(s.best,s.altitude);
  if(s.altitude<.8)s.mode='landed';
  else if(s.y<obstacleTop+.6)s.mode='tangled';
  if(s.mode==='landed'||s.mode==='tangled'){s.highTime=0;return s;}
  s.highTime=s.altitude>=10?s.highTime+dt:0;
  if(s.highTime>=8)s.experience=true;
  return s;
}
// @endframe
