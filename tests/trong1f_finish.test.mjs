await import('./net/register.mjs');
const {default:test}=await import('node:test'),{default:assert}=await import('node:assert/strict');
const {buildLayout}=await import('../tools/qa/nqcampus/layout_probe.mjs');

test('TRONG1F night generation reduces only drum cells by 45 percent and is idempotent',async()=>{
  const create=document.createElement,multiplied=[];
  document.createElement=function(tag,...args){
    const cv=create.call(this,tag,...args);if(tag!=='canvas')return cv;
    const get=cv.getContext.bind(cv);let wrapped;
    cv.getContext=function(...args){if(wrapped)return wrapped;const original=get(...args),stack=[];let state={composite:'source-over',fill:''};
      wrapped=new Proxy(original,{get(g,key){
        if(key==='save')return ()=>{stack.push({...state});g.save();};
        if(key==='restore')return ()=>{state=stack.pop()??state;g.restore();};
        if(key==='fillRect')return (...rect)=>{if(state.composite==='multiply')multiplied.push({cv,rect,fill:state.fill});g.fillRect(...rect);};
        const v=g[key];return typeof v==='function'?v.bind(g):v;
      },set(g,key,v){if(key==='globalCompositeOperation')state.composite=v;if(key==='fillStyle')state.fill=v;g[key]=v;return true;}});return wrapped;
    };return cv;
  };
  try{
    const b=await buildLayout(),material=b.pend.builders[0].custom.get('sign_thptnq').m,map=material.emissiveMap;
    const drum=multiplied.filter(r=>r.fill==='#c4c4c4');assert.equal(drum.length,2,'both existing drum cells need the lower-emission mask');
    assert.deepEqual(drum.map(r=>r.rect.map(v=>v/r.cv.width)),[[.83,1.72,.15,.15],[.83,1.90,.15,.03]]);
    const linear=((196/255+.055)/1.055)**2.4;assert.ok(linear>=.50&&linear<=.60,'40–50 percent reduction after sRGB decode');
    assert.equal(multiplied.length,3,'all existing non-drum atlas cells remain untouched');
    assert.equal(multiplied[2].fill,'#000000');assert.deepEqual(multiplied[2].rect.map(v=>v/multiplied[2].cv.width),[.83,1.94,.15,.03]);
    const count=multiplied.length,version=map.version;await buildLayout();assert.equal(multiplied.length,count);assert.equal(map.version,version,'cached materials are never dimmed twice');
  }finally{document.createElement=create;}
});
