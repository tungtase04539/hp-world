// INT-NIGHT 18/11: Node-only half of intnight_coach_layout (no browser needed).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../../css/nq.css',import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
const rules=[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m=>({selector:m[1].trim(),body:m[2]}));
const hides=(rule,id)=>rule.selector.includes(id)&&/display\s*:\s*none\s*!important/.test(rule.body);

test('INT-NIGHT coach and resident hint are hidden while the class-photo panel or preview is open',()=>{
  const rule=rules.find(r=>/^body:has\(/.test(r.selector)&&r.selector.includes('[data-nq-classphoto]:not([hidden])')&&r.selector.includes('.nq-classphoto-preview:not([hidden])')&&hides(r,'#coach-overlay'));
  assert.ok(rule,'class-photo body:has rule present');
  for(const id of ['#coach-overlay','#resident-coach'])assert.ok(hides(rule,id),id);
  // Same mechanism as the NQFIX3 keepsake rule, which must stay in place.
  assert.ok(rules.some(r=>r.selector.includes('[data-nq-keepsake]:not([hidden])')&&hides(r,'#coach-overlay')),'NQFIX3 keepsake rule kept');
});
