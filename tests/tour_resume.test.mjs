import test from 'node:test';
import assert from 'node:assert/strict';
import {resumeSceneAction} from '../tools/qa/tour_resume.mjs';
test('restart resumes the not-yet-started next scene through its ordinary Next control',()=>{
 assert.equal(resumeSceneAction({questId:'story.2.3',status:'claimed'},'story.3.1'),'next');
 assert.equal(resumeSceneAction({questId:'story.3.1',status:'available'},'story.3.1'),null);
 assert.equal(resumeSceneAction({questId:'story.3.1',status:'active'},'story.3.1'),null);
});
test('restart helper refuses unrelated, active or missing progress rather than manufacturing a resume',()=>{
 for(const state of [null,{}, {questId:'story.2.3',status:'active'},{questId:'story.2.2',status:'claimed'},{questId:'story.6.3',status:'claimed'}])assert.throws(()=>resumeSceneAction(state,'story.3.1'));
 assert.throws(()=>resumeSceneAction({questId:'story.1.1',status:'claimed'},'story.1.1.invalid'));
});
