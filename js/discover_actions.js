// Consume first-visit state only after delivering the notification.
export function greetNearby({s,distance,greeted,enabled,now,lastToast,send,save}) {
 if(distance>60||greeted.has(s.id)||!enabled||now-lastToast<180000)return;
 send();greeted.add(s.id);save(now);
}
export function openJobExperience(doc,unavailable) {
 const button=doc.getElementById('btnQuest3');
 if(button)button.click();else unavailable();
}

// Providers own their range/facing rules. Resolve from a fresh interaction list,
// preferring the exact source over another nearby activity of the same kind.
export function experienceAction(spot,{entries=[],online=false,canPhoto=false}={}) {
 const photo=spot.kind==='photographer'&&canPhoto;
 if(spot.online&&!online&&!photo)return {type:'hidden'};
 const sameSource=entries.filter(e=>e.experienceSource===spot.source);
 const candidates=sameSource.length?sameSource:entries.filter(e=>e.experienceKind===spot.kind);
 const entry=candidates.reduce((best,e)=>!best||e.d<best.d?e:best,null);
 if(!entry)return {type:'approach'};
 if(photo)return {type:'photo'};
 if(spot.online)return {type:'job',jobId:spot.kind};
 return {type:'run',entry};
}

// The map route takes precedence over the current quest, matching the HUD line.
export function worldWaypoint(destination,objective){
 const point=destination||objective;
 return point&&Number.isFinite(point.x)&&Number.isFinite(point.z)?point:null;
}
// Untracked POIs are local labels, never directional waypoints.
export function shouldShowExperienceLabel({enabled=true,hasDestination=false,distance=Infinity,shown=0,phoneOpen=false,inInterior=false,inHome=false,hidden=false}={}){
 return enabled&&!hasDestination&&distance<=20&&shown<1&&!phoneOpen&&!inInterior&&!inHome&&!hidden;
}

// Compatibility for existing clients and tests; shipped callers use the label API.
export const shouldShowExperienceSign = shouldShowExperienceLabel;
