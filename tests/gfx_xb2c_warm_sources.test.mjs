import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source=fs.readFileSync(process.env.XB2CHF_NPC_SOURCE??new URL('../js/npc4.js',import.meta.url),'utf8');
// Execute the real controller closures with only the loader/actor boundaries
// stubbed. No GL/DOM is needed to observe ImageBitmap lifetime across owners.
const prefetch=source.slice(source.indexOf('  let warmSources;'),source.indexOf('  const controller = { update,'));
const start=source.indexOf('    async warmupVariants(');
const warm=source.slice(start,source.indexOf('\n    },',start)+7);
function controller({failFirst=false}={}){
 let loads=0,closed=0;const used=[],templates=new Map();
 const decoder={async loadAsync(){const n=loads++;if(failFirst&&n===1)throw Error('optional warm source missing');
  return {scene:{image:{width:16,height:16,close(){this.width=this.height=0;closed++;}}}};
 }};
 const setModel=a=>{
  const source=templates.get('P1:0:0:1');used.push(source.scene.image.width);
  a.ownedGeometries=[];a.model={userData:{},position:{set(){}},updateMatrixWorld(){},removeFromParent(){},traverse(){}};
 };
 const api=new Function('deps',`const {decoder,assetURL,disposeTemplate,templates,setModel}=deps;const roles=[],tier=1,dead=false;
 ${prefetch}
 return {${warm}};`)({decoder,assetURL:x=>x,disposeTemplate:scene=>scene.image.close(),templates,setModel});
 return {api,used,get loads(){return loads;},get closed(){return closed;}};
}

test('cancelled core warm-up cannot hand closed ImageBitmaps to the kit warm-up',async()=>{
 const c=controller();
 assert.deepEqual(await c.api.warmupVariants({signal:{aborted:true}}),[]);
 assert.equal(c.closed,2);
 const groups=await c.api.warmupVariants({frame:async()=>{}});
 assert.ok(groups.length>0);assert.equal(c.loads,4,'the released prefetch must be decoded again');
 assert.ok(c.used.every(width=>width>0),'a detached/zero-sized bitmap reached the next owner');
});

test('a failed optional source releases its twin and invalidates that prefetch before retry',async()=>{
 const c=controller({failFirst:true});
 await assert.rejects(c.api.warmupVariants(),/optional warm source missing/);
 assert.equal(c.closed,1);
 const groups=await c.api.warmupVariants({frame:async()=>{}});
 assert.ok(groups.length>0);assert.equal(c.loads,4);assert.ok(c.used.every(width=>width>0));
});
