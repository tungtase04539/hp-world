import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('D4 keeps tour metadata, GROUP tickets, and FPV camera selection in one show contract',()=>{
  const source=fs.readFileSync(new URL('../../../js/ui/photo4.js',import.meta.url),'utf8');
  assert.match(source,/groupCapture=options\.groupCapture/);
  assert.match(source,/tourTag=Array\.isArray\(options\.tags\)/);
  assert.match(source,/ctx\.fpv\.copyEyeCamera\(camera\)/);
  assert.match(source,/camera\.userData\.fpv=true/);
  assert.match(source,/ctx\.net\.platform\('photos','POST'/);
});
