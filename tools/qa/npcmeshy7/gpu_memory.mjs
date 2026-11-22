// Browser init script, before Three constructs a context. Track allocated
// texture storage (including render-target textures) by GL handle and mip.
export function trackTextureStorage(){
  const proto=WebGL2RenderingContext.prototype,states=new WeakMap(),contexts=[];
  function state(gl){
    let s=states.get(gl);if(s)return s;
    s={unit:0,bound:new Map(),textures:new Map(),formats:new Map(),unknown:new Set()};states.set(gl,s);contexts.push(s);
    const groups=[
      [1,'R8 R8I R8UI R8_SNORM RED ALPHA LUMINANCE'],
      [2,'R16F R16I R16UI RG8 RG8I RG8UI RG8_SNORM RGB565 RGB5_A1 RGBA4 DEPTH_COMPONENT16 LUMINANCE_ALPHA'],
      [3,'RGB RGB8 SRGB8 RGB8_SNORM RGB8I RGB8UI DEPTH_COMPONENT24'],
      [4,'RGBA RGBA8 SRGB8_ALPHA8 RGBA8_SNORM RGBA8I RGBA8UI RG16F RG16I RG16UI R32F R32I R32UI RGB10_A2 RGB10_A2UI R11F_G11F_B10F RGB9_E5 DEPTH24_STENCIL8 DEPTH_COMPONENT32F'],
      [6,'RGB16F RGB16I RGB16UI'],[8,'RGBA16F RGBA16I RGBA16UI RG32F RG32I RG32UI DEPTH32F_STENCIL8'],[12,'RGB32F RGB32I RGB32UI'],[16,'RGBA32F RGBA32I RGBA32UI'],
    ];
    for(const [b,names] of groups)for(const k of names.split(' '))if(typeof gl[k]==='number')s.formats.set(gl[k],{b});
    for(const [enums,block] of [[[0x83f0,0x83f1,0x8c4c,0x8c4d,0x9270,0x9271,0x9274,0x9275,0x9276,0x9277,0x8d64],8],
      [[0x83f2,0x83f3,0x8c4e,0x8c4f,0x9272,0x9273,0x9278,0x9279,0x8e8c,0x8e8d,0x8e8e,0x8e8f],16]])
      for(const e of enums)s.formats.set(e,{block,x:4,y:4});
    const footprints=[[4,4],[5,4],[5,5],[6,5],[6,6],[8,5],[8,6],[8,8],[10,5],[10,6],[10,8],[10,10],[12,10],[12,12]];
    footprints.forEach(([x,y],i)=>{for(const first of [0x93b0,0x93d0])s.formats.set(first+i,{block:16,x,y});});
    return s;
  }
  function hook(name,cb){const original=proto[name];if(!original)return;proto[name]=function(...args){const out=original.apply(this,args);cb(state(this),args,this);return out;};}
  const face=t=>t>=0x8515&&t<=0x851a;
  const target=t=>face(t)?0x8513:t;
  const bound=(s,t)=>s.bound.get(s.unit+':'+target(t));
  function bytes(s,f,w,h,d){const fmt=s.formats.get(f);if(!fmt){s.unknown.add(f);return 0;}
    return d*(fmt.block?Math.ceil(w/fmt.x)*Math.ceil(h/fmt.y)*fmt.block:w*h*fmt.b);}
  hook('activeTexture',(s,[unit])=>{s.unit=unit-0x84c0;});
  hook('bindTexture',(s,[t,obj])=>{s.bound.set(s.unit+':'+t,obj);if(obj&&!s.textures.has(obj))s.textures.set(obj,new Map());});
  hook('deleteTexture',(s,[obj])=>s.textures.delete(obj));
  function storage(s,[t,n,f,w,h,d=1]){
    const levels=s.textures.get(bound(s,t));if(!levels)return;levels.clear();
    for(let i=0;i<n;i++){levels.set(i,bytes(s,f,w,h,d)*(t===0x8513?6:1));w=Math.max(1,w>>1);h=Math.max(1,h>>1);if(t===0x806f)d=Math.max(1,d>>1);}
  }
  hook('texStorage2D',storage);hook('texStorage3D',storage);
  function image(s,args){
    const [t,i,f]=args,levels=s.textures.get(bound(s,t));if(!levels)return;
    const explicit=args.length>=9;const w=explicit?args[3]:args[5]?.width,h=explicit?args[4]:args[5]?.height;
    if(Number.isFinite(w)&&Number.isFinite(h))levels.set(face(t)?t+':'+i:i,bytes(s,f,w,h,1));
  }
  hook('texImage2D',image);
  hook('compressedTexImage2D',(s,[t,i,f,w,h])=>{s.textures.get(bound(s,t))?.set(face(t)?t+':'+i:i,bytes(s,f,w,h,1));});
  window.castTextureCensus=()=>({bytes:contexts.reduce((n,s)=>n+[...s.textures.values()].reduce((a,l)=>a+[...l.values()].reduce((x,y)=>x+y,0),0),0),
    unknownFormats:[...new Set(contexts.flatMap(s=>[...s.unknown]))]});
}
