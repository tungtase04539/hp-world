const bad = () => Object.freeze({ok:false,code:'invalid_station_camera'});
const finite = n => Number.isFinite(n);

// anchor is the work-surface centre in the host's local room, yaw in radians.
// Include the nearest edge's depth before the specified 1.08 fit margin.
export function stationCamera(input) {
  const {station,anchor={},aspect,reducedMotion=false}=input||{};
  const rect=station?.workRect;
  if(!Array.isArray(rect)||rect.length!==2||!rect.every(n=>finite(n)&&n>0)||!finite(station.surfaceH)||!finite(aspect)||aspect<=0)return bad();
  if(!anchor||typeof anchor!=='object')return bad();
  const {x=0,y=0,z=0,yaw=0}=anchor;
  if(![x,y,z,yaw].every(finite))return bad();
  const fovV=station.camera?.fovV??40,pitchDeg=(typeof station.note==='string'&&station.note.includes('−62'))||(Array.isArray(station.dynamic)&&station.dynamic.includes('crab_pot'))?-62:(station.camera?.pitchDeg??-55);
  if(!finite(fovV)||fovV<=0||fovV>=150||!finite(pitchDeg)||pitchDeg>=0||pitchDeg<=-90)return bad();
  const pitch=-pitchDeg*Math.PI/180,tanV=Math.tan(fovV*Math.PI/360),tanH=tanV*aspect;
  const depth=rect[1]/2*Math.cos(pitch);
  const distance=Math.max(rect[1]*Math.sin(pitch)/2/tanV+depth,rect[0]/2/tanH+depth)*1.08;
  const target=Object.freeze([x,y+station.surfaceH,z]);
  const back=distance*Math.cos(pitch),position=Object.freeze([x+Math.sin(yaw)*back,target[1]+Math.sin(pitch)*distance,z+Math.cos(yaw)*back]);
  return Object.freeze({ok:true,target,position,fit:Object.freeze({width:rect[0],height:rect[1],distance,aspect,fovV,pitchDeg,margin:1.08}),
    transition:Object.freeze({durationMs:reducedMotion?0:300,easing:Object.freeze([0.45,0,0.2,1])})});
}
