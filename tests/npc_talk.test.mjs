import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {TALK_ROLES} from '../js/npc_talk_data.js';
test('NPC talk catalog bindings are present',()=>{const c=JSON.parse(fs.readFileSync('content/npc4/expand.json','utf8'));for(const role of c.roles)assert.ok(TALK_ROLES[role.id]);});
test('talk lines are bilingual and unique',()=>{for(const lines of Object.values(TALK_ROLES)){assert.ok(lines.every(l=>l.vi&&l.en));assert.equal(new Set(lines.map(l=>l.id)).size,lines.length);}});
