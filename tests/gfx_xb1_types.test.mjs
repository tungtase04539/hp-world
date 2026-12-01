import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {classify,legacyRS,matches,rules} from '../js/gfx/kits/types.js';
import {loadCore,loadCityx,loadKits} from '../tools/gfx/xb1_lib/data.mjs';
import {STYLE,FP_ENUMS} from '../js/buildings_data.js';
const core=loadCore();
test('XB1 predicates and rule source provenance',()=>{
 const r={id:'fixture',n:5,t:'Đình',nested:{v:'x'}};
 for(const p of [{eq:['n',5]},{in:['n',[1,5]]},{lt:['n',6]},{lte:['n',5]},{gt:['n',4]},{gte:['n',5]},{between:['n',[4,6]]},{re:['t','^đình']},{and:[{eq:['n',5]},{eq:['nested.v','x']}]},{or:[{eq:['n',0]},{eq:['n',5]}]},{not:{eq:['n',4]}}])assert.equal(matches(p,r),true,JSON.stringify(p));
 for(const p of [{eq:['n',4]},{in:['n',[1,4]]},{lt:['n',5]},{lte:['n',4]},{gt:['n',5]},{gte:['n',6]},{between:['n',[6,7]]},{re:['t','^chùa']},{and:[{eq:['n',5]},{eq:['nested.v','y']}]},{or:[{eq:['n',0]},{eq:['n',4]}]},{not:{eq:['n',5]}},{lte:['missing',3]},{share:{p:0,salt:'zero'}}])assert.equal(matches(p,r),false,JSON.stringify(p));
 assert.equal(matches({re:['t','^đình']},{t:'Đình'.normalize('NFD')}),true);assert.equal(matches({share:{p:1,salt:'one'}},r),true);
 for(let i=0;i<100;i++)assert.equal(matches({share:{p:.4,salt:'test'}},{id:String(i)}),matches({share:{p:.4,salt:'test'}},{id:String(i)}));
 assert.doesNotMatch(fs.readFileSync(new URL('../js/gfx/kits/types.js',import.meta.url),'utf8'),/eval\s*\(|Function\s*\(/);
 for(const r of [...rules.rules,...rules.tubeGenerations]){assert.ok(r.source);if(r.source==='E6.md item 4')continue;const [file,field]=r.source.split('#');const d=JSON.parse(fs.readFileSync(new URL('../content/gfx/kits/'+file,import.meta.url)));assert.notEqual(field.split('.').reduce((o,k)=>o?.[k],d),undefined,r.source);}
});
test('XB1 core legacy parity against citygen text, full fingerprints',()=>{
 const text=fs.readFileSync(new URL('../js/citygen.js',import.meta.url),'utf8');const RS=new Function('return '+text.match(/const RS = (\{[^;]+\})/)[1])();
 const start=text.indexOf('function fpRenderStyle('),open=text.indexOf('{',start);let depth=1,end=open+1;while(depth){if(text[end]==='{')depth++;if(text[end]==='}')depth--;end++;}
 const FPV=Object.fromEntries([['st','style'],['bal','balcony'],['win','windows'],['gnd','ground'],['size','size'],['awn','awning']].map(([a,b])=>[a,Object.fromEntries(FP_ENUMS[b].map((x,i)=>[x,i]))]));
 const fn=new Function('STYLE','RS','FPV',text.slice(start,end)+';return fpRenderStyle;')(STYLE,RS,FPV), names=Object.fromEntries(Object.entries({...STYLE,...RS}).map(([k,v])=>[v,k]));
 let checked=0;for(const rec of core.records){const e=core.D.fpE?.[rec.index]??-1;let expected=rec.rb.styleName;if(e>=0){const value=fn(core.D,e,rec.floors,rec.legacyFrontage,rec.area);if(value>=0)expected=names[value];checked++;}assert.equal(legacyRS(rec),expected,rec.id);}assert.equal(checked,core.D.fp.n);
});
test('XB1 core coverage and CIVIC precedence',()=>{
 for(const rec of core.records){const t=classify(rec);assert.ok(t.family&&t.rule);if(rec.lm)assert.equal(t.kitted,false);else if(rec.rb.styleName==='CIVIC')assert.equal(t.family,'civic');}
});
test('XB1 HLOD/ring fixture contract',()=>{
 const rec={src:'ring',id:'fixture',area:120,width:6,rectFill:.95,longSide:20,cx:5000,cz:0,ring:'ringB',floors:1,height:3.9,tags:null,rb:null,streetClass:'r',streetName:'',lm:false,landuse:null,rowInfo:null};
 assert.equal(classify({...rec,src:'hlod',tags:{class:'school'}}).sub,'civic.school');
 assert.equal(classify(rec).family,'f10_suburban');assert.equal(classify({...rec,area:1500,width:30,longSide:50}).family,'port_warehouse');
 assert.ok(['collective_old','highrise_new'].includes(classify({...rec,area:600,width:20,ring:'cityx',streetClass:'p',frontDistance:5}).family));
 assert.equal(classify({...rec,area:10,landuse:'sidewalk'}).family,'f12_roadside');
 const generator=fs.readFileSync(new URL('../tools/gen_cityx.mjs',import.meta.url),'utf8');
 const mallId=generator.match(/const retailId='([^']+)'/)[1];
 const mall=classify({...rec,src:'cityx',ring:'cityx',id:mallId,area:18000,width:100,longSide:180,tags:{class:'commercial'}});
 assert.equal(mall.rule,'cityx_mall');assert.equal(mall.legacy.cityxCode,7);
});
test('XB1 CITYX CSV coverage and legal legacy names',{skip:!process.env.XB1_CSV},()=>{
 const cx=loadCityx(process.env.XB1_CSV,core);assert.ok(cx.join.rate>=.99,JSON.stringify(cx.join));assert.equal(cx.sourceCoverage.religious.misses,0);assert.equal(cx.sourceCoverage.market.misses,0);
 const text=fs.readFileSync(new URL('../js/citygen.js',import.meta.url),'utf8'),renderStyles=new Function('return '+text.match(/const RS = (\{[^;]+\})/)[1])(),allowed=Object.keys({...STYLE,...renderStyles});
 for(const r of cx.records){const t=classify(r);assert.ok(allowed.includes(t.legacy.rsName));if(r.src==='band')continue;assert.ok([0,2,3,5,6,7].includes(t.legacy.cityxCode));if(!r.tags?.class&&!r.tags?.subtype)assert.ok(!['VILLA','COL'].includes(t.legacy.rsName));if(r.lm)continue;if(r.tags?.subtype==='religious')assert.equal(t.family,'temple');if(/^(marketplace|market)$/.test(r.tags?.class||'')||/^Chợ /iu.test((r.tags?.name||'').normalize('NFC')))assert.equal(t.family,'market');}
});
test('XB1 geometry helper ports and D65 colour reference pairs',async()=>{
 const {shape,overlapArea,landmarkTest}=await import('../tools/gfx/xb1_lib/geometry.mjs');const {deltaE,lab}=await import('../tools/gfx/xb1_lib/colour.mjs');const {csvLine}=await import('../tools/gfx/xb1_lib/data.mjs');
 const text=fs.readFileSync(new URL('../tools/gen_cityx.mjs',import.meta.url),'utf8');
 function extract(name){const start=text.indexOf('function '+name+'('),open=text.indexOf('{',start);let n=1,end=open+1;while(n){if(text[end]==='{')n++;if(text[end]==='}')n--;end++;}return new Function(text.slice(start,end)+';return '+name)();}
 const width=extract('footprintWidth'),csv=extract('csvLine');
 for(const r of core.records)assert.ok(Math.abs(shape(r.footprint).width-width(r.footprint))<1e-7,r.id);
 for(const row of ['a,"b,c",d','"a""b",,123','"multi,part","0.0",last'])assert.deepEqual(csvLine(row),csv(row));
 assert.ok(Math.abs(deltaE([50,2.6772,-79.7751],[50,0,-82.7485])-2.0425)<.0001);assert.ok(Math.abs(lab('#ffffff')[0]-100)<.001);
 const P=[[0,0],[10,0],[10,10],[0,10]],Q=[[5.1,-2],[12,-2],[12,12],[5.1,12]];assert.ok(Math.abs(overlapArea(P,Q)-49)<1e-7);assert.equal(landmarkTest(P,{half:Q}),null);assert.equal(landmarkTest(P,{inside:[[1,1],[9,1],[9,9],[1,9]]}),'inside');
});
