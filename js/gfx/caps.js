// This module is loaded by prepareKits only after the kits flag is accepted.
// The generated ledger is the source of truth for admission, including flags.
import budget from '../../docs/gfx/sampler_budget.json' with {type:'json'};
const contexts=new WeakMap();
const shaderCounts=new WeakMap();
const watched=new WeakSet();
function rememberShader(gl,shader){
 let counts=shaderCounts.get(gl);if(!counts)shaderCounts.set(gl,counts=new WeakMap());
 try{counts.set(shader,shaderInventory(gl,shader));}catch{}
}
/** Preparation precedes core warm-up, including shared library programs. */
export function trackSamplerShaders(){
 const proto=globalThis.WebGL2RenderingContext?.prototype;if(!proto||watched.has(proto))return;
 const remove=proto.deleteShader;
 proto.deleteShader=function(shader){rememberShader(this,shader);return remove.call(this,shader);};watched.add(proto);
}
export function readSamplerCaps(gl){
 if(!contexts.has(gl)){
  contexts.set(gl,Object.freeze({frag:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),vert:gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS),combined:gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)}));
  // Three discards shader handles on first use. Keep only their small sampler
  // inventories, while the source is still available, for later cell checks.
  if(typeof gl.deleteShader==='function'&&typeof gl.getShaderSource==='function'&&!watched.has(Object.getPrototypeOf(gl))){
   const remove=gl.deleteShader;
   gl.deleteShader=function(shader){rememberShader(this,shader);return remove.call(this,shader);};
  }
 }
 return contexts.get(gl);
}
export function samplerNeed(family,profile,{banks=4,patches=true}={}){
 const flags=patches===true?['sky','light','weather']:patches===false?[]:patches.flags??patches;
 const selected=new Set(flags),key=['sky','light','weather'].filter(f=>selected.has(f)).join(',')||'off';
 const row=budget.variants[key]?.[family]?.[profile]?.[banks];
 if(!row)throw Error('Unbudgeted sampler program '+family+'/'+profile+'/'+banks+'/'+key);
 // Devices unable to pack the static atlas retain the measured separate maps.
 const extra=patches?.atlas===false&&selected.has('light')?budget.atlasSavings[family][profile]:{};
 return Object.fromEntries(['vertex','fragment','combined'].map(stage=>[stage,row[stage]+(extra[stage]??0)]));
}
export function pickKitBanks(caps,profile,patches=true){
 for(const banks of [4,2,1]){
  const need=samplerNeed('card',profile,{banks,patches});
  if(need.fragment<=caps.frag-budget.headroom&&need.vertex<=caps.vert&&need.combined<=caps.combined)return banks;
 }
 return 0;
}
/** Three's expanded GLSL still contains light loops and conditional branches. */
function diagnosticPreprocess(source){
 const macros=new Map(),stack=[];let active=true;
 const expand=text=>{for(let i=0;i<20;i++){const next=text.replace(/\b[A-Za-z_]\w*\b/g,id=>macros.get(id)??id);if(next===text)return text;text=next;}return text;};
 const expression=text=>{text=text.replace(/defined\s*\(\s*(\w+)\s*\)|defined\s+(\w+)/g,(_,a,b)=>macros.has(a??b)?'1':'0');text=expand(text).replace(/\b[A-Za-z_]\w*\b/g,'0');if(!/^[\d\s()+\-*/%<>=!&|~^?:.]+$/.test(text))throw Error('Unsupported GLSL condition '+text);return !!Function('return Number('+text+')')();};
 // Match r186's unroll_loop implementation; light numbers are expanded first.
 source=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'');
 const lines=[];
 for(const line of source.split('\n')){
  const directive=/^\s*#\s*(\w+)\s*(.*)$/.exec(line);
  if(!directive){if(active)lines.push(expand(line));continue;}
  const [,op,arg]=directive;
  if(['if','ifdef','ifndef'].includes(op)){const yes=op==='if'?active&&expression(arg):op==='ifdef'?macros.has(arg.trim()):!macros.has(arg.trim());stack.push({parent:active,taken:!!yes});active=active&&!!yes;}
  else if(op==='elif'){const top=stack.at(-1);if(!top)throw Error('Unmatched #elif');active=top.parent&&!top.taken&&expression(arg);top.taken||=active;}
  else if(op==='else'){const top=stack.at(-1);if(!top)throw Error('Unmatched #else');active=top.parent&&!top.taken;top.taken=true;}
  else if(op==='endif'){const top=stack.pop();if(!top)throw Error('Unmatched #endif');active=top.parent;}
  else if(active&&op==='define'){const m=/^(\w+)(\s+.*)?$/.exec(arg);if(m)macros.set(m[1],m[2]?.trim()||'1');}
  else if(active&&op==='undef')macros.delete(arg.trim());
  else if(active&&op==='pragma')lines.push('#pragma '+arg);
 }
 if(stack.length)throw Error('Unclosed GLSL conditional');
 return lines.join('\n');
}
function diagnosticSamplers(source){
 // MSL entry-point texture attributes enumerate the translated active bindings.
 const metal=[...String(source).matchAll(/\b(?:depth|texture)(?:1d|2d|3d|cube)(?:_array)?\s*<[^>]+>[^;{}\n]*?\[\[texture\((\d+)\)\]\]/g)];
 if(metal.length||String(source).includes('#include <metal_stdlib>'))return [...new Set(metal.map(m=>m[1]))].map(name=>({name,size:1}));
 const hlsl=[...String(source).matchAll(/\bTexture(?:1D|2D|3D|Cube)(?:Array)?(?:\s*<[^>]+>)?\s+\w+\s*(?:\[\s*(\d+)\s*\])?\s*:\s*register\(\s*t(\d+)\s*\)/g)];
 if(hlsl.length)return hlsl.map(m=>({name:'t'+m[2],size:Number(m[1]??1)}));
 let text=String(source??'');
 // Preprocess twice: Three unrolls before GLSL #if evaluation. Numeric light
 // defines are read here only to expand the loop bounds before that pass.
 const numbers=new Map([...text.matchAll(/^\s*#define\s+(\w+)\s+(\d+)\s*$/gm)].map(m=>[m[1],m[2]]));
 text=text.replace(/#pragma unroll_loop_start\s+for\s*\(\s*int i\s*=\s*(\w+)\s*;\s*i\s*<\s*(\w+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s*#pragma unroll_loop_end/g,(_,start,end,body)=>{
  const bounds=start+'..'+end;start=Number(numbers.get(start)??start);end=Number(numbers.get(end)??end);if(!Number.isInteger(start)||!Number.isInteger(end)||end>100)throw Error('Unknown unroll bound '+bounds);
  return Array.from({length:Math.max(0,end-start)},(_,n)=>body.replace(/\[\s*i\s*\]/g,'[ '+(start+n)+' ]').replaceAll('UNROLLED_LOOP_INDEX',String(start+n))).join('\n');
 });
 text=diagnosticPreprocess(text);
 // ANGLE folds numeric ternaries before allocating samplers. Resolve the same
 // constant expressions after light unrolling and macro expansion, including
 // the old sun-shadow expression used by the pinned-base control.
 const condition=/\(\s*(-?\d+)\s*(==|!=|<=|>=|<|>)\s*(-?\d+)\s*\?/g;
 for(let match; (match=condition.exec(text));){
  let depth=1,nested=0,colon=-1,end=match.index+match[0].length;
  for(;end<text.length;end++){const c=text[end];if(c==='(')depth++;else if(c===')'&&--depth===0)break;else if(depth===1&&c==='?')nested++;else if(depth===1&&c===':'){if(nested)nested--;else if(colon<0)colon=end;}}
  if(colon<0||depth!==0)continue;
  const a=Number(match[1]),b=Number(match[3]),yes=({ '==':a===b,'!=':a!==b,'<=':a<=b,'>=':a>=b,'<':a<b,'>':a>b })[match[2]],branch=yes?text.slice(match.index+match[0].length,colon):text.slice(colon+1,end);
  text=text.slice(0,match.index)+'('+branch+')'+text.slice(end+1);condition.lastIndex=0;
 }
 const functions=new Map();
 const pattern=/\b(?:void|bool|float|int|uint|[biu]?vec[234]|mat[234]|[A-Z]\w*)\s+(\w+)\s*\([^;{}]*\)\s*\{/g;
 for(const match of text.matchAll(pattern)){let end=match.index+match[0].length,depth=1;for(;end<text.length&&depth;end++){if(text[end]==='{')depth++;else if(text[end]==='}')depth--;}const body=text.slice(match.index+match[0].length,end-1);functions.set(match[1],(functions.get(match[1])??'')+'\n'+body);}
 if(!functions.has('main'))throw Error('Shader has no main');
 const reached=new Set(),queue=['main'];let body='';
 while(queue.length){const name=queue.pop();if(reached.has(name))continue;reached.add(name);const code=functions.get(name)??'';body+='\n'+code;for(const call of code.matchAll(/\b(\w+)\s*\(/g))if(functions.has(call[1])&&!reached.has(call[1]))queue.push(call[1]);}
 const samplers=[];
 for(const declaration of text.matchAll(/\buniform\s+(?:(?:lowp|mediump|highp)\s+)?[iu]?sampler\w+\s+([^;]+);/g))for(const item of declaration[1].split(',')){
  const m=/^\s*(\w+)\s*(?:\[\s*(\d+)\s*\])?\s*$/.exec(item);if(!m)throw Error('Unsupported sampler declaration '+item);
  if(new RegExp('\\b'+m[1]+'\\b').test(body))samplers.push({name:m[1],size:Number(m[2]??1)});
 }
 return samplers;
}
/** Preserve stage counts before Three deletes shader handles on first use. */
function shaderInventory(gl,shader){
 if(gl.isShader&&!gl.isShader(shader))throw Error('Sampler source was discarded before admission');
 if(gl.DELETE_STATUS!==undefined&&gl.getShaderParameter?.(shader,gl.DELETE_STATUS))throw Error('Sampler source was discarded before admission');
 const translated=gl.getExtension?.('WEBGL_debug_shaders')?.getTranslatedShaderSource(shader)||'',source=translated||gl.getShaderSource(shader)||'';
 const uniforms=diagnosticSamplers(source);return {count:uniforms.reduce((n,u)=>n+u.size,0),uniforms};
}
export function programSamplerStages(gl,program){
 const stage=shader=>shaderCounts.get(gl)?.get(shader)??shaderInventory(gl,shader);
 const vertex=stage(program.vertexShader),fragment=stage(program.fragmentShader);
 return {vertex:vertex.count,fragment:fragment.count,combined:vertex.count+fragment.count,uniforms:{vertex:vertex.uniforms,fragment:fragment.uniforms}};
}
