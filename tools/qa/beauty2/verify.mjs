// Capture acceptance, independent of game logic. Run against capture.json and selection.json.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

export function verifyPhoto(shot) {
  assert.match(shot.file, /^\d+_[a-z0-9_]+\.jpg$/);
  assert.ok(shot.bytes > 10000 && shot.bytes <= 3000000, 'JPG size');
  assert.ok([[1920,1080],[1080,1350]].some(([w,h]) => shot.viewport?.width === w && shot.viewport?.height === h), 'requested dimensions');
  assert.equal(shot.remote?.errors ?? 0, 0, 'remote renderer errors');
  assert.ok(shot.avatars?.length >= 2, 'player cast exists');
  for (const actor of shot.avatars) {
    assert.ok(actor.n1 && actor.status?.loaded && !actor.status.loading && !actor.status.compatibility && !actor.status.fallback, 'complete player model: ' + actor.netId);
    assert.equal(actor.status.lod, 'full', 'full LOD: ' + actor.netId);
    if (actor.look !== 'none') {
      assert.equal(actor.school.look, actor.look);
      assert.equal(actor.school.dressed, true, 'school outfit is rendered');
    }
  }
}

export function verifySelection(capture, selection) {
  assert.equal(capture.tier, 3);
  assert.equal(capture.quality, 90);
  assert.equal(capture.server, 'off');
  assert.match(capture.gpu, /Apple.*Metal|Metal.*Apple/i);
  assert.doesNotMatch(capture.gpu, /SwiftShader|software|llvmpipe/i);
  assert.deepEqual(capture.pageErrors, []);
  assert.deepEqual(capture.errors, [], 'browser console errors');
  assert.deepEqual(capture.httpErrors, [], 'failed HTTP responses');
  assert.equal(capture.fatal, undefined, 'capture completed');
  assert.ok(capture.shots.length >= 25, 'at least 25 candidates');
  assert.ok(selection.length >= 12 && selection.length <= 16, '12-16 chosen photos');
  assert.equal(new Set(selection.map(row => row.source)).size, selection.length);
  assert.equal(new Set(selection.map(row => row.file)).size, selection.length);
  const seen = new Map();
  for (const row of selection) {
    assert.ok(row.caption?.trim(), 'Vietnamese caption');
    const shot = capture.shots.find(s => s.file === row.source);
    assert.ok(shot, 'selected photo has a GPU receipt');
    verifyPhoto(shot);
    for (const actor of shot.avatars) {
      if (!seen.has(actor.look)) seen.set(actor.look, new Set());
      seen.get(actor.look).add(actor.netId);
    }
  }
  for (const look of ['hs','hs_bow','hsw','cn','le','none']) assert.ok(seen.get(look)?.size >= 2, 'two distinct actors wearing ' + look);
  return {chosen: selection.length, candidates: capture.shots.length, looks: Object.fromEntries([...seen].map(([key,ids]) => [key, ids.size]))};
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const capture = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const selection = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
  console.log('BEAUTY2_VERIFY ' + JSON.stringify(verifySelection(capture, selection)));
}
