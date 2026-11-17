await import('./net/register.mjs');
location.search = '?cvh2=1';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {build,budget,partTriangles,bounds,production}=await import('../tools/qa/cvhkhu2/fixture.mjs');
const SELF=fileURLToPath(import.meta.url),ROOT=fileURLToPath(new URL('../',import.meta.url));

function painter() {
  const rects=[],texts=[];
  const g={fillStyle:'',font:'',fillRect(x,y,w,h){rects.push({x,y,w,h,color:this.fillStyle});},
    measureText(text){const font=+this.font.match(/(\d+)px/)[1];return {width:text.length*font*.53,actualBoundingBoxAscent:font*.82,actualBoundingBoxDescent:font*.18};},
    fillText(text,x,y){texts.push({text,color:this.fillStyle,background:rects.findLast(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)?.color});}};
  return {g,texts};
}
function luminance(hex) {
  const c=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return c[0]*.2126+c[1]*.7152+c[2]*.0722;
}
const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);

if(process.argv.includes('--probe')) {
  const c=await build('cvhkhu'),triangles=partTriangles(c,'night-plinth').filter(t=>t.buffer.startsWith('cvh_signs|')).slice(0,2);
  const span=c.info.parts['night-plinth'].find(s=>s.buffer.startsWith('cvh_signs|'));
  const b=c.pend.builders[span.builder].bufs.get(span.buffer),uv=b.i.slice(span.start,span.start+6).map(i=>b.u.slice(i*2,i*2+2));
  const size=process.env.HP_TIER==='1'?1024:2048,h=size/2;
  const module=await production('js/lm/viettiep.js'),diffuse=painter(),emission=painter();
  const ink=module.drawSignAtlas(diffuse.g,size,h).find(s=>s.key==='night');
  module.drawSignAtlas(emission.g,size,h,{emission:true});
  const v0=Math.min(...uv.map(p=>p[1])),v1=Math.max(...uv.map(p=>p[1]));
  const panel=bounds(triangles),glyphHeight=(ink.ink.bottom-ink.ink.top)*panel.size[1]/((v1-v0)*h);
  const referenceGlyphHeight=Math.floor(size/4*.37*.80)*2.12/(h*.21);
  const podium=partTriangles(c,'side-facades').filter(t=>t.p.every(p=>p[1]<=14.41));
  const area=t=>{const a=t.p[0],u=t.p[1].map((v,i)=>v-a[i]),v=t.p[2].map((v,i)=>v-a[i]);return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;};
  const rear=podium.filter(t=>t.p.every(p=>Math.abs(p[2]-11.86)<1e-5&&p[0]<-17));
  console.log('CVHKHU2GFUFU '+JSON.stringify({glyphHeight,referenceGlyphHeight,panel,ink,v0,v1,
    diffuse:diffuse.texts.find(t=>t.text===ink.text),emission:emission.texts.find(t=>t.text===ink.text),
    podium:{triangles:podium.length,rearArea:rear.reduce((n,t)=>n+area(t),0),rearOutward:rear.every(t=>(t.p[1][0]-t.p[0][0])*(t.p[2][1]-t.p[0][1])<0),buckets:[...new Set(podium.map(t=>t.buffer))]},budget:budget(c)}));
} else for(const tier of [1,3]) {
  const r=spawnSync(process.execPath,[SELF,'--probe'],{cwd:ROOT,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:60000,maxBuffer:4<<20});
  assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
  const p=JSON.parse(r.stdout.split('\n').find(s=>s.startsWith('CVHKHU2GFUFU ')).slice(13));
  test(`CVHKHU2GFUFU T${tier}: emitted night glyph height doubles within the low plinth silhouette`,()=>{
    assert.ok(p.glyphHeight>=2*p.referenceGlyphHeight,`glyph height ${p.glyphHeight} must double ${p.referenceGlyphHeight}`);
    assert.ok(p.panel.size[1]>3&&Math.max(p.panel.size[0],p.panel.size[2])<=12);
    assert.ok(p.panel.max[1]<4.5&&p.panel.min[1]>.84,'board stays above the base and below 4.5 m');
    const atlasHeight=(tier===1?1024:2048)/2;
    assert.ok(p.ink.ink.top>=(1-p.v1)*atlasHeight&&p.ink.ink.bottom<=(1-p.v0)*atlasHeight,'diacritics fit the sampled row');
  });
  test(`CVHKHU2GFUFU T${tier}: night ink receives no emission and both painted contrasts exceed 4.5`,()=>{
    assert.equal(p.diffuse.color,'#1b2a3a');assert.equal(p.emission.color,'#000000');
    for(const ink of [p.diffuse,p.emission])assert.ok(contrast(ink.color,ink.background)>=4.5);
  });
  test(`CVHKHU2GFUFU T${tier}: all exposed podium shoulders have outward atlas facades`,()=>{
    assert.ok(p.podium.triangles>=6,'both side faces and the exposed rear face');
    assert.ok(p.podium.rearArea>=230,'cover the complete exposed rear shoulder');
    assert.ok(p.podium.rearOutward,'rear face normal points away from the solid wall');
    assert.deepEqual(p.podium.buckets,['cvh_signs|core']);
    assert.ok(p.budget.calls<=6&&p.budget.triangles<=(tier===1?6500:18000));
  });
}
