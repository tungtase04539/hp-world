import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../'+p,import.meta.url)));const text=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('G16a D6 source173 unchanged bytes, viewBoxes and forbidden XML',()=>{
 const src=read('tests/v2/fixtures/g16a_sources.json');assert.equal(Object.keys(src.svgs).length,173);
 for(const [p,hash] of Object.entries(src.svgs)){const target=p.replace('assets/','assets/v2/d6/');const svg=text(target);assert.equal(crypto.createHash('sha256').update(svg).digest('hex'),hash,p);assert.doesNotMatch(svg,/<(?:text|tspan|image|script)\b|\bhref\s*=/i);const vb=svg.match(/viewBox="([^"]+)"/)[1];const expected=p.includes('/frames/')?'0 0 240 240':p.includes('/vista/')||p.includes('/elev/')?(p.includes('.tile.')?'0 0 480 480':'0 0 720 480'):p.includes('/plates/')?(p.includes('.tile.')?'0 0 160 160':'0 0 360 240'):p.includes('stamp_moi')?'0 0 96 96':'0 0 358 56';assert.equal(vb,expected,p);}
});
test('G16a D2 D5 ICN1 sprite:196 symbols,198 IDs,all24+13 additions,aliases and presentation',()=>{
 const svg=text('assets/v2/d2-icons.svg'),m=read('assets/v2/d2-icons.json');const ids=[...svg.matchAll(/<symbol\b[^>]*id="([^"]+)"/g)].map(x=>x[1]);assert.equal(ids.length,196);assert.equal(new Set(ids).size,196);for(const symbol of svg.matchAll(/<symbol\b[^>]*>/g))assert.equal(symbol[0].match(/viewBox="([^"]+)"/)[1],'0 0 24 24');assert.equal(m.icons.length,198);assert.equal(new Set(m.icons.map(r=>r.id)).size,198);assert.doesNotMatch(svg,/<(?:text|tspan)\b/i);
 for(const row of m.icons){assert.ok(ids.includes(row.symbol),row.id);assert.equal(row.file,`assets/v2/d2-icons.svg#${row.symbol}`);if(row.aliasOf)assert.equal(row.symbol,m.icons.find(x=>x.id===row.aliasOf).symbol);}
 assert.equal(m.icons.filter(r=>r.source==='D5').length,24);assert.ok(svg.includes('id="d2-kite-con-cua"'));assert.ok(svg.includes('id="d2-dish-mien-ga"'));assert.ok(m.icons.find(r=>r.id==='kite-sao'));assert.notEqual(m.icons.find(r=>r.id==='kite-sao').symbol,m.icons.find(r=>r.id==='kite-sao-cang').symbol);
 assert.equal(m.icons.filter(r=>r.source==='ICN1').length,13);assert.equal(m.icons.filter(r=>r.group==='rare').length,43);assert.equal(m.counts.rare,43);assert.equal(m.ingestion.symbols,196);assert.equal(m.ingestion.ids,198);
});
test('G16a D6 combined catalog: exactly one resolved art per row and0 gaps after ICN1',async()=>{
 const {buildSoCatalog}=await import('../../js/shared/v2/so16/catalog.js');const f=read('tests/v2/fixtures/g16a_content.json');const art=read('content/v2/so16/art.json');const c=buildSoCatalog({index:read('content/v2/so_index.json'),rows16:read('content/v2/so16/rows.json'),overlay:read('content/v2/so16/overlay.json'),missions:f.missions,kites:f.kites,art:{...art,layout:read('content/v2/so16/layout.json'),frames:read('content/v2/so16/frames.json'),rewards:read('content/v2/so16/rewards.json')}});
 assert.equal(c.rows.length,362);assert.deepEqual(art.iconGaps,[]);assert.equal(art.rows.length,296);assert.equal(new Set(art.rows.map(r=>r.soId)).size,296);
 const manifest=read('assets/v2/d2-icons.json');for(const row of c.rows){assert.ok(row.art,row.id);for(const [key,v] of Object.entries(row.art)){if(typeof v==='string'&&v.startsWith('assets/'))assert.ok(fs.existsSync(new URL('../../'+v,import.meta.url)),`${row.id} ${key}`);if(key==='icon')assert.ok(manifest.icons.some(x=>x.id===v));}}
 for(const row of art.rows){assert.equal(Object.hasOwn(row,'fallbackIcon'),false,row.soId);if(row.page==='rare'&&row.art.icon)assert.notEqual(row.art.iconMatch,'gap',row.soId);}
 assert.equal(Object.keys(c.pages.frames.frames).length,12);assert.equal(c.pages.rewards.prints.length,40);assert.ok(c.pages.frames.d3Defaults.khung_ban_go);for(const p of c.pages.rewards.prints)assert.ok(p.scaleBarM>0&&p.dims.src);
});
test('G16a sprite preserves every supplied subtree and root presentation; frame paths and9-slices resolve',()=>{
 const src=read('tests/v2/fixtures/g16a_sources.json'),svg=text('assets/v2/d2-icons.svg'),m=read('assets/v2/d2-icons.json');assert.equal(svg.match(/<svg\b[^>]*>/)[0],src.d2Sprite.match(/<svg\b[^>]*>/)[0]);
 for(const symbol of src.d2Sprite.matchAll(/<symbol\b[\s\S]*?<\/symbol>/g))assert.ok(svg.includes(symbol[0]));
 for(const [path,source]of Object.entries(src.d5Vectors)){const id=path.split('/').at(-1).replace('.svg',''),symbol=svg.match(new RegExp(`<symbol id="d2-${id}"([^>]*)>([\\s\\S]*?)</symbol>`));assert.ok(symbol,id);const [,attrs,inner]=source.match(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/);assert.equal(symbol[2],inner,id);for(const a of attrs.matchAll(/([\w:-]+)="([^"]*)"/g))if(!['xmlns','width','height'].includes(a[1]))assert.ok(symbol[1].includes(a[0]),id+' '+a[1]);}
 // Pin every byte of the 183 original symbol subtrees, independently of fixture updates.
 const oldSymbols=[...svg.matchAll(/<symbol\b[\s\S]*?<\/symbol>/g)].slice(0,183).map(m=>m[0]);assert.equal(oldSymbols.length,183);assert.equal(crypto.createHash('sha256').update(oldSymbols.join('\n')).digest('hex'),'f81bd0852f090aded71dc7a2d45c10f2818d2b1dcfa4547bc8ee63623bc2538d');
 assert.equal(m.sprite,'assets/v2/d2-icons.svg');assert.equal(m.counts.total,198);assert.equal(m.counts.drawn,196);
 const frames=read('content/v2/so16/frames.json');for(const f of Object.values(frames.frames)){assert.equal(f.size,240);assert.equal(f.slice.length,4);assert.deepEqual(f.slice,[f.border.t,f.border.r,f.border.b,f.border.l]);assert.ok(['stretch','round'].includes(f.repeat));assert.equal(f.cssBorderImage.match(/url\(([^)]+)\)/)[1],f.file);assert.ok(fs.existsSync(new URL('../../'+f.file,import.meta.url)));}
 assert.equal(frames.frames.polaroid.vi,'Ảnh lấy liền');
});
test('ICN1F: night D2 ink stays dark on cream art plates under the document theme',()=>{
 const css=text('css/v2/so.css');
 assert.match(css,/\[data-theme=night\]\s+\.so16-art\s*>\s*\.so16-d2\s*\{\s*color:\s*#2A1B17\s*;?\s*\}/i);
 assert.match(css,/\.so16-art>\.so16-d2\{[^}]*color:var\(--ink,#352f29\)/,'day ink still follows the existing token');
});
