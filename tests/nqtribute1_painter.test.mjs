await import('./net/register.mjs');
const {default:test} = await import('node:test');
const {default:assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {releaseText} = await import('../tools/build_pages.mjs');
const moduleURL = new URL('../js/nq/tex/tribute_faces.js',import.meta.url);
const painter = await import(moduleURL).catch(error=>{
  if(error.code==='ERR_MODULE_NOT_FOUND'&&error.message.includes('js/nq/tex/tribute_faces.js'))return null;
  throw error;
});
const {contentText,contentTable} = await import('../js/shared/ui_text.js');

function context() {
  const calls=[],state={font:'700 10px sans-serif',letterSpacing:'0px'},stack=[];
  const ctx=new Proxy(state,{get(target,key){
    if(key in target)return target[key];
    if(key==='save')return()=>stack.push({...state});
    if(key==='restore')return()=>Object.assign(state,stack.pop());
    if(key==='measureText')return text=>{
      const px=Number(/([\d.]+)px/.exec(state.font)[1]);
      return {width:[...text].length*(px*.62+parseFloat(state.letterSpacing||'0')),actualBoundingBoxAscent:px*.86,actualBoundingBoxDescent:px*.24};
    };
    if(key==='createLinearGradient'||key==='createRadialGradient')return()=>({addColorStop(){}});
    if(key==='fillText')return(...args)=>{assert.equal(typeof args[0],'string');assert.ok(args.slice(1).every(Number.isFinite));calls.push(args);};
    return()=>{};
  }});
  return {ctx,calls,stack};
}
function contract(api,label){
  assert.ok(api,'the supplied tribute painter must be integrated as a real module');
  for(const tier of [0,1,2,3])for(const lang of ['vi','en'])for(const night of [false,true]){
    const [w,h]=api.NQ_TRIBUTE_GEOMETRY.stage.texture[tier];
    for(const variant of ['stage',...Object.keys(api.NQ_TRIBUTE_GEOMETRY.pieces)]){
      const {ctx,calls,stack}=context(),size=variant==='stage'?[w,h]:api.NQ_TRIBUTE_GEOMETRY.pieces[variant].size.map(n=>n*200);
      const options={tier,lang,night,w:size[0],h:size[1],variant,fonts:{title:'missing-tribute-font, sans-serif',text:'missing-tribute-font, sans-serif'}};
      const metrics=variant==='stage'?api.drawStageBackdrop(ctx,options):api.drawGateBanner(ctx,options);
      assert.ok(calls.length>0,label+variant);assert.equal(stack.length,0);
      assert.ok(metrics.px>0&&metrics.lines.length>0);
      assert.ok(metrics.left>=0&&metrics.right<=size[0]+.01&&metrics.top>=0&&metrics.bottom<=size[1]+.01,JSON.stringify({variant,metrics,size}));
    }
    for(const atlasKey of ['thpt_gates','thcs_gates']){
      const {ctx,stack}=context(),out=api.paintTributeAtlas(ctx,atlasKey,{tier,lang,night});
      assert.equal(stack.length,0);assert.ok(out.width*out.height>0);
      for(const variant of Object.keys(api.NQ_TRIBUTE_GEOMETRY.atlases[atlasKey].cells))
        assert.ok(api.tributeCellUV(atlasKey,variant).flat().every(n=>n>=0&&n<=1));
    }
  }
}
test('NQTRIBUTE1 every face, language, night state and tier fits with missing fonts',()=>contract(painter,'source:'));
test('NQTRIBUTE1 releaseText-minified painter has the same runtime contract',async()=>{
  const source=readFileSync(moduleURL,'utf8');
  const minified=releaseText('js/nq/tex/tribute_faces.js',source).out.replace(/from\s*(["'])(\.[^"']+)\1/g,(_,q,p)=>'from '+q+new URL(p,moduleURL).href+q);
  const api=await import('data:text/javascript;base64,'+Buffer.from(minified).toString('base64'));
  contract(api,'release:');
});
test('NQTRIBUTE1 supplied artwork keeps content provenance, bilingual keys and UV rotation',()=>{
  for(const name of ['nq/yard','lm/thcsnq_signs']){
    const path='content/'+name+'.json',raw=JSON.parse(readFileSync(new URL('../'+path,import.meta.url))),table=contentTable(raw,path);
    for(const key of ['tribute_hero','tribute_kicker','tribute_place_date','tribute_motto','tribute_welcome','tribute_day_name','tribute_seal',name.startsWith('lm/')?'school_name_thcs':'school_name'])
      for(const lang of ['vi','en']){assert.equal(typeof raw[key]?.[lang],'string',key+' '+lang);assert.ok(raw[key][lang].trim());assert.doesNotThrow(()=>contentText(table,key,lang));}
  }
  assert.doesNotMatch(readFileSync(moduleURL,'utf8'),/\.(fillText|strokeText|textContent)\s*\(/);
  const {ctx}=context();assert.throws(()=>painter.drawStageBackdrop(ctx,{w:704,h:352,texts:{tribute_hero:'unregistered'}}),/ui_text_untagged/);
  const uv=painter.tributeCellUV('thpt_gates','main-left');assert.equal(uv[0][0],uv[1][0]);assert.ok(uv[2][0]>uv[0][0]);
  assert.deepEqual(painter.tributeCellUV('thcs_gates','thcs-b-left'),painter.tributeCellUV('thcs_gates','thcs-a-left'));
});
