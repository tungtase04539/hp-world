import test from 'node:test';
import assert from 'node:assert/strict';
import {createResidentCohort} from '../src/game/resident_cohort.js';
test('newcomer cohort requires opt-in, live age-compatible peers at the same stage and no block in either direction',async()=>{
 let time=0;const accounts=new Map(['a','b','c','d'].map(id=>[id,{id,display_name:id,status:'active',age_band:'18+'}]));
 const sessions=new Map([...accounts.keys()].map(id=>[id,{id}])),blocked=new Set(),states=new Map();
 const cohort=createResidentCohort({db:{one:async(_sql,[id])=>accounts.get(id)},progress:{read:async id=>({progress:states.get(id)||{done:{}}})},social:{sessionOf:id=>sessions.get(id),blocked:(a,b)=>blocked.has(a.id+':'+b.id)||blocked.has(b.id+':'+a.id)},now:()=>time});
 assert.deepEqual((await cohort.find('a')).members,[],'online alone is not an opt-in');
 assert.equal((await cohort.find('b')).members[0].id,'a');
 assert.equal((await cohort.find('a')).members[0].id,'b');
 blocked.add('b:a');assert.equal((await cohort.find('a')).npc,true);blocked.clear();
 accounts.get('b').age_band='16-17';assert.equal((await cohort.find('a')).npc,true);accounts.get('b').age_band='18+';
 states.set('b',{done:{linh:'done',walk:'done',camera:'done',run:'done','hud-left':'done','hud-right':'done','hud-top':'done','hud-map':'done','hud-bottom':'done'}});
 assert.equal((await cohort.find('a')).npc,true,'different chapter is not a cohort');states.clear();
 time=120001;assert.equal((await cohort.find('a')).npc,true,'expired consent is not renewed for a peer');
 sessions.delete('a');await assert.rejects(cohort.find('a'),/not_eligible/);
 accounts.get('c').status='deleted';await assert.rejects(cohort.find('c'),/not_eligible/);
 accounts.get('d').age_band='14-15';await assert.rejects(cohort.find('d'),/not_eligible/);
});
