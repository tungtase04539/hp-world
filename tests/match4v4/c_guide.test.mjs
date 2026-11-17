await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {content}=await import('../../js/match4v4/content.js');
const {contentText,uiPlain}=await import('../../js/shared/ui_text.js');
const {paintPictogram}=await import('../../js/match4v4/pictograms.js');
const {paintGuideAtlas}=await import('../../js/match4v4/stage.js');
test('full long guide, every card/tutorial/stand code, HUD and quick phrases are present in both languages',()=>{
 for(const mode of 'ABC')for(const lang of ['vi','en']){
  for(const section of ['goal','play','rules','tips','faq']){
    const leaf=section==='play'?'pc':'text';assert.ok(uiPlain(contentText(content.guide,['modes',mode,'sections',section,leaf],lang)).length>25);
    if(section==='play')assert.ok(uiPlain(contentText(content.guide,['modes',mode,'sections',section,'phone'],lang)).length>25);
  }
  for(const [type,count]of [['S',5],['T',3],['N',3]])for(let n=1;n<=count;n++)for(const key of ['title','text','pc','phone'])assert.ok(uiPlain(contentText(content.cards,['rows',mode+'-'+type+n,key],lang)).trim());
 }
 for(const row of Object.values(content.hud.strings))assert.ok(row.vi&&row.en);
 assert.ok(content.quick.phrases.every(p=>p.vi&&p.en));assert.equal(Object.keys(content.cards.rows).length,33);
 const rules=content.guide.modes.B.sections.rules.text.vi;assert.match(rules,/1 m/);assert.doesNotMatch(rules,/còn 3 m|650/);assert.match(rules,/nhả Ghì/);assert.match(content.guide.modes.A.sections.rules.text.vi,/2 người thật mỗi đội/);
 assert.match(content.guide.modes.C.sections.faq.text.vi,/ngay khi rớt mạng/);assert.equal(content.hud.strings['m4.tab.B'].en,'Rope Pull');
});
test('all 33 pictograms draw shapes with zero text calls, atlas titles only use UiText',()=>{
 let texts=0,shapes=0;const ctx=new Proxy({fillText(){texts++;},strokeText(){assert.fail('text in pictogram');}}, {get:(t,k)=>k in t?t[k]:(...args)=>{shapes++;},set:(t,k,v)=>(t[k]=v,true)});
 for(const code of Object.keys(content.cards.rows))paintPictogram(ctx,code);assert.equal(texts,0);assert.ok(shapes>300);
 for(const tier of [1,3]){const canvas={getContext:()=>ctx};paintGuideAtlas(canvas,{...content,tier,penalty:false});assert.equal(canvas.width,tier===1?512:1024);}
 assert.equal(texts,4);
});
test('every new client source passes TEXT RULE under releaseText and the real content gate',async()=>{
 const {compileRules,checkContent,releaseText}=await import('../../tools/build_pages.mjs');const rules=compileRules(JSON.parse(fs.readFileSync(new URL('../../tools/pages_manifest.json',import.meta.url))));
 const root=new URL('../../js/match4v4/',import.meta.url);
 for(const name of fs.readdirSync(root,{recursive:true}).filter(n=>n.endsWith('.js'))){const file='js/match4v4/'+name,src=fs.readFileSync(new URL(name,root),'utf8');assert.deepEqual(checkContent(file,releaseText(file,src).check,rules,src).errors,[],file);}
});
