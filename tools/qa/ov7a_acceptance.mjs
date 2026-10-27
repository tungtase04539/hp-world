import assert from 'node:assert/strict';

// The release verdict checks independent durable evidence as well as a driver
// exit code. A complete-looking screen alone cannot certify all seven stops.
export function certifyTour({tour,progress,compose,browser,device}){
 assert.equal(compose.status,'PASS');assert.equal(compose.cleaned,true);
 assert.equal(compose.capacity,100);assert.equal(compose.checks.connected100,true);
 assert.ok(compose.checks.person101Queued);assert.equal(compose.checks.person101Admitted,true);
 assert.equal(compose.checks.accountsSurviveRestart,101);
 assert.equal(tour.complete,true);assert.equal(tour.online,true);
 assert.equal(tour.fixture,false);assert.equal(tour.fast,false);
 assert.equal(tour.mobile,device==='phone');assert.equal(tour.input,device==='phone'?'touch':'keyboard');
 assert.equal(tour.failure,undefined);assert.deepEqual(tour.errors,[]);
 assert.ok(Number.isFinite(tour.seconds)&&tour.seconds>=0&&tour.seconds<=33*60,'complete TOUR must take at most 33 real minutes');
 const ids=Array.from({length:18},(_,i)=>`story.${Math.floor(i/3)+1}.${i%3+1}`);
 assert.deepEqual(tour.chapters.map(c=>c.id),ids);
 assert.equal(tour.postcardSaved,true);assert.equal(progress.readOnly,true);assert.equal(progress.complete,true);
 assert.deepEqual(progress.quests.filter(q=>q.status==='claimed').map(q=>q.quest_id).sort(),[...ids].sort());
 assert.deepEqual([...progress.stamps].sort(),['stamp.opera','stamp.breakfast','stamp.quanhoa','stamp.lechan','stamp.tambac','stamp.chosat','stamp.port'].sort());
 const actor=browser.find(row=>row.mobile===(device==='phone')&&row.midTourRestart);
 assert.ok(actor,'actual TOUR actor must retain progress after a mid-tour server restart and reload');
 assert.equal(actor.midTourRestart.questId,'story.3.1');assert.equal(actor.midTourRestart.reloaded,true);
 assert.ok(browser.some(row=>row.reconnected&&row.reloadOnline));
 for(const row of browser){assert.equal(row.connected,true);assert.deepEqual(row.errors,[]);}
 if(device==='phone'){
  assert.equal(browser.length,4);assert.equal(browser.filter(row=>row.mobile).length,2);
  assert.ok(browser.some(row=>row.rotatedResponseDropped),'phone replay must cover lost refresh response');
 }
 return {device,seconds:tour.seconds,minutes:tour.seconds/60,scenes:18,stamps:7,postcard:true,restart:true,capacity:100,queue101:true,status:'PASS'};
}
