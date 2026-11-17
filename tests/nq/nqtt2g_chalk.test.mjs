await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createHash}=await import('node:crypto');
const THREE=await import('three');
const {createBlackboard}=await import('../../js/nq/tex/blackboard.js');
const {createYardDecor}=await import('../../js/nq/yard/decor.js');
const {SITE}=await import('../../js/nq/site.js');
const tables=await import('../../js/nq/glue/content.js');
const {feedBoardLines}=await import('../../js/nq/glue/feeds.js');
const {contentTable,contentText,uiFormat}=await import('../../js/shared/ui_text.js');
const {readFileSync}=await import('node:fs');
const vase=contentTable(JSON.parse(readFileSync(new URL('../../content/nq/vase.json',import.meta.url))),'content/nq/vase.json');
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
// Recorded on dispatch BASE aaf1e418: includes every draw/set operation, even colour.
const PINS={
  low:{vi:'4de5aeda42ead96118b3b0d72a7f1ff33526ce6d873f52de3d626d6301a3ac11',en:'d9296cc2bc9df5b3dd52db576d7a902820e858c135bc0077663b3e55e58e4992'},
  high:{vi:'1d90e8207db1fe85f87b7290e4ea117c987e023ae0169023ebe82b4d28882c4d',en:'9ed5fb64fbc0c9c3f493179c25965567c076fc8443e8cefef2133fc7daa78d07'}
};

function canvas() {
  const ops=[],ctx=new Proxy({}, {
    get(target,key){
      if(key in target)return target[key];
      if(key==='measureText')return text=>({width:[...text].length*Number(/([\d.]+)px/.exec(target.font)?.[1]??18)*.52});
      return (...args)=>ops.push([key,...args]);
    },
    set(target,key,value){ops.push(['set',key,value]);target[key]=value;return true;}
  });
  return {width:0,height:0,ops,getContext:()=>ctx};
}

test('NQTT2G all tiers retain the BASE chalk operations, dimensions and yard face geometry',async t=>{
  const original=document.createElement;document.createElement=canvas;
  try {
    for(const tier of [0,1,2,3])for(const lang of ['vi','en']) {
      const chalk=createBlackboard({tier,lang});await chalk.ready;
      chalk.canvas.ops.length=0;
      chalk.update(feedBoardLines({seed:tables.board_seed,templates:tables.board_templates,lang}),
        {header:uiFormat(contentText(vase,'yardLine',lang),{n:18,m:12})});
      const snapshot={width:chalk.canvas.width,height:chalk.canvas.height,ops:chalk.canvas.ops};
      t.diagnostic(`NQTT2G_LAYOUT T${tier} ${lang} ${hash(snapshot)}`);
      assert.equal(hash(snapshot),PINS[tier<2?'low':'high'][lang],'no position, size, wrap, text or paint change');
      chalk.dispose();
      const decor=createYardDecor({tier,site:SITE,canvas,boardTexture:new THREE.Texture(),lang});
      const board=decor.group.getObjectByName('nq_yard_messages');
      const geometry=Object.fromEntries(['position','normal','uv','color'].map(key=>[key,Array.from(board.geometry.attributes[key].array)]));
      t.diagnostic(`NQTT2G_GEOMETRY T${tier} ${lang} ${hash(geometry)}`);
      assert.equal(hash(geometry),'f1f0b3e207a5620542f0fd5ac16d930fe360bfc8fc1b28c5caba3eaab607bc9b');
      decor.dispose();
    }
  } finally {document.createElement=original;}
});

test('NQTT2G borrowed chalk is self-lit, dark-green preserving and capped below the night bloom threshold',()=>{
  for(const tier of [0,1,2,3]) {
    const texture=new THREE.CanvasTexture(canvas());let disposed=0;texture.addEventListener('dispose',()=>disposed++);
    const decor=createYardDecor({tier,site:SITE,canvas,boardTexture:texture,lang:'vi'});
    try {
      const board=decor.group.getObjectByName('nq_yard_messages'),sign=decor.group.getObjectByName('nq_yard_atlas');
      assert.equal(board.material.map,texture);
      assert.equal(board.material.emissiveMap,texture,'chalk must survive the unlit/shaded side at every tier');
      assert.equal(board.material.emissive.getHex(),0xffffff);
      assert.equal(board.material.color.getHex(),0,'no time-dependent diffuse term lifts the dark green');
      assert.ok(board.material.emissiveIntensity>=.4&&board.material.emissiveIntensity<=.45,
        'bounded SDR contribution, using the shared display-referred emissive pipeline');
      const shader={fragmentShader:'#include <emissivemap_fragment>'};board.material.onBeforeCompile(shader);
      assert.match(shader.fragmentShader,/#include <emissivemap_fragment>/,'retain shared night-exposure compensation');
      assert.match(shader.fragmentShader,/smoothstep/,'dark-paper transfer preserves the texture and its strokes');
      assert.equal(board.material.customProgramCacheKey(),'nq_yard_chalk_v2');
      assert.equal(texture.colorSpace,THREE.SRGBColorSpace);
      assert.equal(texture.minFilter,THREE.LinearMipmapLinearFilter);assert.equal(texture.magFilter,THREE.LinearFilter);
      assert.equal(texture.generateMipmaps,true,'integrate thin stroke coverage before applying the contrast curve');
      assert.equal(texture.anisotropy,tier<2?2:4);
      let lights=0;decor.group.traverse(o=>{if(o.isLight)lights++;});assert.equal(lights,0);
      assert.equal(sign.material.emissiveIntensity,.55,'existing yard signs retain their brightness');
    } finally {decor.dispose();decor.dispose();assert.equal(disposed,0,'decor does not own the shared chalk texture');texture.dispose();}
  }
});
