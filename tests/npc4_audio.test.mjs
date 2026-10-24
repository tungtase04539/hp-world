import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recordedGreeting,npc4SpokenLine} from '../js/npc4_audio.js';
test('B3 greetings preserve actual age/sex voices and subtitles',()=>{const roles=['V08','V08','V07','V13','V05','V08','V14','V06'];for(let i=0;i<8;i++){const e=recordedGreeting('P'+(i+1));assert.equal(e.role,roles[i]);assert.ok(e.subtitles.vi[0].text);assert.equal(e.kind,'voice');}assert.equal(recordedGreeting('missing'),undefined);assert.notEqual(recordedGreeting('P3',recordedGreeting('P3').id).id,recordedGreeting('P3').id);});
test('unrecorded occupation text remains intact without local audio pilot',()=>{const line={clip:'npc4_future',vi:'Đi đâu đấy?'};assert.equal(npc4SpokenLine(line,'P8'),line);});
