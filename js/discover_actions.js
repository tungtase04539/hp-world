// Consume first-visit state only after delivering the notification.
export function greetNearby({s,distance,greeted,enabled,now,lastToast,send,save}) {
 if(distance>60||greeted.has(s.id)||!enabled||now-lastToast<180000)return;
 send();greeted.add(s.id);save(now);
}
export function openJobExperience(doc,unavailable) {
 const button=doc.getElementById('btnQuest3');
 if(button)button.click();else unavailable();
}

// The map route takes precedence over the current quest, matching the HUD line.
export function worldWaypoint(destination,objective){
 const point=destination||objective;
 return point&&Number.isFinite(point.x)&&Number.isFinite(point.z)?point:null;
}
// Untracked POIs are local labels, never directional waypoints.
export function shouldShowExperienceLabel({enabled=true,hasDestination=false,distance=Infinity,shown=0,phoneOpen=false,inInterior=false,inHome=false}={}){
 return enabled&&!hasDestination&&distance<=20&&shown<1&&!phoneOpen&&!inInterior&&!inHome;
}

// Compatibility for existing clients and tests; shipped callers use the label API.
export const shouldShowExperienceSign = shouldShowExperienceLabel;
