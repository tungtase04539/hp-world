import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css=fs.readFileSync(new URL('../css/ui3/board3d.css',import.meta.url),'utf8');
test('G5 short landscape options use the available height and an explicit vertical scroll area',()=>{
  const start=css.indexOf('@media(orientation:landscape) and (max-height:500px)'),open=css.indexOf('{',start);let depth=1,end=open+1;
  for(;depth&&end<css.length;end++){if(css[end]==='{')depth++;if(css[end]==='}')depth--;}
  const media=css.slice(open+1,end-1),options=media.match(/\.b3-options\{([^}]+)\}/)?.[1]||'',row=media.match(/\.b3-option\{([^}]+)\}/)?.[1]||'';
  assert.match(options,/top:12px/);assert.match(options,/max-height:calc\(100dvh - 24px\)/);assert.match(options,/overflow-y:auto/);
  assert.match(row,/display:grid/);assert.match(row,/grid-template-columns:76px 1fr/);
});
