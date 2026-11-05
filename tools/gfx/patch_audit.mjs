// Offline AST/data-flow audit. Uses an installed Acorn, or Node's bundled Acorn
// without copying dependency code into the repository (Node 20+).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const require=createRequire(import.meta.url);
let parser;try{parser=require('acorn');}catch{const exports={};vm.runInNewContext(process.binding('natives')['internal/deps/acorn/acorn/dist/acorn'],{exports,module:{exports}});parser=exports;}
export const parse=(source)=>parser.parse(source,{ecmaVersion:'latest',sourceType:'module',locations:true,allowHashBang:true});
export function walk(node,fn,parent=null){if(!node||typeof node!=='object')return;if(node.type)fn(node,parent);for(const [k,v]of Object.entries(node)){if(k==='loc')continue;if(Array.isArray(v))v.forEach(x=>walk(x,fn,node));else if(v&&typeof v==='object')walk(v,fn,node);}}
export function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):/\.[cm]?js$/.test(e.name)?[path.join(dir,e.name)]:[]);}
const prop=n=>n?.computed?(n.property.value??null):n?.property?.name;
export function extract(source,file='<fixture>'){
 if(!/vertexShader|fragmentShader|ShaderChunk|ShaderLib/.test(source))return [];
 const ast=parse(source),nodes=[],parents=new Map(),defs=new Map(),taint=new Set(),strings=[];
 walk(ast,(n,p)=>{nodes.push(n);parents.set(n,p);if(n.type==='VariableDeclarator'&&n.id.type==='Identifier'&&n.init){if(!defs.has(n.id.name))defs.set(n.id.name,[]);defs.get(n.id.name).push(n.init);}if(n.type==='AssignmentExpression'&&n.left.type==='Identifier'){if(!defs.has(n.left.name))defs.set(n.left.name,[]);defs.get(n.left.name).push(n.right);}if(n.type==='Literal'&&typeof n.value==='string')strings.push(n);if(n.type==='TemplateElement')strings.push({...n,value:n.value.cooked});});
 const isShader=(n,seen=new Set())=>{
  if(seen.size>12)return false;
  if(!n)return false;
  if(n.type==='Identifier'){return taint.has(n.name);}
  if(n.type==='MemberExpression')return /^(vertexShader|fragmentShader|ShaderChunk|ShaderLib)$/.test(prop(n))||isShader(n.object,seen);
  if(n.type==='Literal')return typeof n.value==='string'&&/#include\s+<|gl_Position|gl_FragColor|void main\s*\(|\b(?:vec[234]|float|varying|uniform)\s+[A-Za-z_]/.test(n.value);
  if(n.type==='TemplateLiteral')return n.quasis.some(q=>/#include\s+<|gl_Position|gl_FragColor|void main\s*\(|\b(?:vec[234]|float|varying|uniform)\s+[A-Za-z_]/.test(q.value.cooked||''));
  if(n.type==='CallExpression')return isShader(n.callee,seen)||n.arguments.some(a=>isShader(a,new Set(seen)));
  if(n.type==='BinaryExpression'||n.type==='LogicalExpression')return isShader(n.left,new Set(seen))||isShader(n.right,new Set(seen));
  if(n.type==='ConditionalExpression')return isShader(n.consequent,new Set(seen))||isShader(n.alternate,new Set(seen));
  return false;
 };
 for(let pass=0;pass<6;pass++)for(const [name,values]of defs)if(values.some(v=>isShader(v)))taint.add(name);
 // Shader transformer parameters (e.g. chunk.replace in a project GLSL helper).
 for(const n of nodes)if(n.type==='CallExpression'&&n.callee.type==='Identifier'&&n.arguments.some(a=>isShader(a))){for(const f of nodes){const name=f.id?.name||(parents.get(f)?.type==='VariableDeclarator'?parents.get(f).id.name:null);if(name===n.callee.name&&f.params)n.arguments.forEach((a,i)=>{if(isShader(a)&&f.params[i]?.type==='Identifier')taint.add(f.params[i].name);});}}
 const isGlobal=(n,seen=new Set())=>{if(!n)return false;if(n.type==='MemberExpression')return /^(ShaderChunk|ShaderLib)$/.test(prop(n))||isGlobal(n.object,seen);if(n.type==='Identifier'&&!seen.has(n.name)){seen.add(n.name);return (defs.get(n.name)||[]).some(v=>isGlobal(v,seen));}return false;};
 const nameOf=n=>{let binding=null;for(let p=n;p;p=parents.get(p)){if(p.type==='FunctionDeclaration'&&p.id)return p.id.name;if(p.type==='VariableDeclarator'){if(['ArrowFunctionExpression','FunctionExpression'].includes(p.init?.type))return p.id.name||'<function>';binding??=p.id.name;}if(p.type==='AssignmentExpression'&&prop(p.left)==='onBeforeCompile')return source.slice(p.left.start,p.left.end);}return binding||'<module>';};
 const result=[];
 for(const n of nodes){
  const method=n.type==='CallExpression'&&n.callee.type==='MemberExpression'?prop(n.callee):null;
  if(['replace','replaceAll','split'].includes(method)&&isShader(n.callee.object)){
   if(method==='split'&&!(parents.get(n)?.type==='MemberExpression'&&prop(parents.get(n))==='join'))continue;
   let a=n.arguments[0];if(!a)continue;const argSource=a;
   if(a.type==='Identifier'&&defs.get(a.name)?.length===1){const d=defs.get(a.name)[0];if(d.type==='Literal'||d.type==='TemplateLiteral'&&!d.expressions.length)a=d;}
   let kind='dynamic',target=null,regex=null;
   if(a.type==='Literal'){kind='literal';if(a.regex)regex=a.regex;else if(typeof a.value==='string')target=a.value;else kind='dynamic';}
   if(a.type==='TemplateLiteral'&&!a.expressions.length){kind='literal';target=a.quasis[0].value.cooked;}
   // Only replacements earlier in this file may introduce a self marker. Never
   // whitelist a missing built-in include just because it is copied elsewhere.
   if(target&&!/^#include\s+</.test(target)&&nodes.some(p=>p.type==='CallExpression'&&p.end<n.start&&['replace','replaceAll'].includes(prop(p.callee))&&p.arguments[1]&&source.slice(p.arguments[1].start,p.arguments[1].end).includes(target)))kind='self';
   result.push({file,line:n.callee.property.loc.start.line,name:nameOf(n),kind,target,regex,expression:source.slice(argSource.start,argSource.end),receiver:source.slice(n.callee.object.start,n.callee.object.end).slice(0,180),offset:n.start,operation:method});
  }
  if(n.type==='AssignmentExpression'&&n.left.type==='MemberExpression'&&isGlobal(n.left)){
   result.push({file,line:n.loc.start.line,name:nameOf(n),kind:'dynamic',target:null,expression:source.slice(n.left.start,n.left.end),operation:'assignment',offset:n.start});
  }
 }
 return result.sort((a,b)=>a.offset-b.offset);
}
function fuzzy(target,texts){const lines=target.split('\n').map(s=>s.trim()).filter(Boolean),needle=lines.sort((a,b)=>b.length-a.length)[0]||target;const words=new Set(needle.match(/[A-Za-z_]+/g)||[]);let best='',score=-1;for(const text of texts)for(const line of text.split('\n')){const w=new Set(line.match(/[A-Za-z_]+/g)||[]);let overlap=0;for(const v of words)if(w.has(v))overlap++;const s=2*overlap/(words.size+w.size||1);if(s>score){score=s;best=line;}}return best.trim();}
export function insertedTexts(source,file){const parts=[];walk(parse(source),(n)=>{if(n.type==='CallExpression'&&['replace','replaceAll'].includes(prop(n.callee))&&n.arguments[1])walk(n.arguments[1],x=>{if(x.type==='Literal'&&typeof x.value==='string')parts.push({file,line:x.loc.start.line,text:x.value});if(x.type==='TemplateLiteral')parts.push({file,line:x.loc.start.line,text:x.quasis.map(q=>q.value.cooked||'').join('HP_EXPRESSION')});});});return parts;}
export function checkTargets(targets,three,inserted=[]){const texts=[...Object.values(three.ShaderChunk),...Object.values(three.ShaderLib).flatMap(s=>[s.vertexShader,s.fragmentShader])].filter(s=>typeof s==='string');return targets.map(t=>{if(t.kind==='dynamic')return {...t,status:t.kind};const found=texts.some(s=>t.regex?new RegExp(t.regex.pattern,t.regex.flags).test(s):s.includes(t.target));const self=!found&&!(t.target&&/^#include\s+</.test(t.target))&&inserted.find(p=>t.regex?new RegExp(t.regex.pattern,t.regex.flags).test(p.text):p.text.includes(t.target));return {...t,kind:found?'literal':self?'self':t.kind,status:found?'found':self?'self':'missing',...(self?{insertedBy:{file:self.file,line:self.line}}:{}),...(!found&&!self?{hint:fuzzy(t.target||t.regex.pattern,texts)}:{})};});}
export async function audit({three,tree=process.cwd()}){const build=await import(pathToFileURL(path.resolve(three)).href);const targets=files(path.join(tree,'js')).flatMap(f=>extract(fs.readFileSync(f,'utf8'),path.relative(tree,f)));const inserted=files(path.join(tree,'js')).filter(f=>/vertexShader|fragmentShader|ShaderChunk|ShaderLib/.test(fs.readFileSync(f,'utf8'))).flatMap(f=>insertedTexts(fs.readFileSync(f,'utf8'),path.relative(tree,f)));const checked=checkTargets(targets,build,inserted);return {revision:build.REVISION,counts:Object.fromEntries(['found','missing','dynamic','self'].map(k=>[k,checked.filter(t=>t.status===k).length])),targets:checked};}
export function webgl1Matches(source){
 if(!/isWebGL2|LuminanceFormat|derivatives|webgl|gl1|GL1/.test(source))return [];
 const matches=[];
 walk(parse(source),(n,p)=>{
  let hit=false;
  if(n.type==='Identifier')hit=/^(isWebGL2|LuminanceFormat)$/.test(n.name)||/gl1|GL1_/.test(n.name)||/GL1$/.test(n.name);
  if(n.type==='Property'&&prop({computed:n.computed,property:n.key})==='derivatives'&&n.value.value===true)hit=true;
  if(n.type==='MemberExpression'&&prop(n)==='derivatives'&&prop(n.object)==='extensions')hit=true;
  if(n.type==='MemberExpression'&&prop(n)==='webgl1'&&prop(n.object)==='userData')hit=true;
  if(n.type==='CallExpression'&&prop(n.callee)==='getContext'&&n.arguments[0]?.value==='webgl')hit=true;
  if(n.type==='Literal'&&n.value==='fabric_gmod_gl1')hit=true;
  if(hit)matches.push({text:source.slice(n.start,n.end),line:n.loc.start.line,offset:n.start});
 });return matches;
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(new URL(import.meta.url).pathname)){const a=process.argv.slice(2),val=k=>a[a.indexOf('--'+k)+1];if(!a.includes('--three'))throw Error('--three required');const r=await audit({three:val('three')});if(a.includes('--json'))fs.writeFileSync(val('json'),JSON.stringify(r,null,2));console.log(JSON.stringify({revision:r.revision,...r.counts}));for(const t of r.targets.filter(t=>t.status==='missing'))console.log(`${t.file}:${t.line} ${t.expression} -> ${t.hint}`);process.exitCode=r.counts.missing?1:0;}
