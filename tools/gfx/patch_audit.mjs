// Offline AST/data-flow audit. Uses an installed Acorn, or Node's bundled Acorn
// without copying dependency code into the repository (Node 20+).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
const require=createRequire(import.meta.url);
let parser;try{parser=require('acorn');}catch{const exports={};vm.runInNewContext(process.binding('natives')['internal/deps/acorn/acorn/dist/acorn'],{exports,module:{exports}});parser=exports;}
export const parse=(source)=>parser.parse(source,{ecmaVersion:'latest',sourceType:'module',locations:true,allowHashBang:true});
export function walk(node,fn,parent=null){if(!node||typeof node!=='object')return;if(node.type)fn(node,parent);for(const [k,v]of Object.entries(node)){if(k==='loc')continue;if(Array.isArray(v))v.forEach(x=>walk(x,fn,node));else if(v&&typeof v==='object')walk(v,fn,node);}}
export function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):/\.[cm]?js$/.test(e.name)?[path.join(dir,e.name)]:[]);}
const prop=n=>n?.computed?(n.property.value??null):n?.property?.name;
// A bounded source interpreter, not a runtime shader loader. Unknown expressions
// are holes: fixed target tokens cannot come from a hole or the current output.
const PROOF=Symbol('shader source proof'),TYPE_PROOF=Symbol('string alphabet proof');
const LIMIT={depth:48,steps:6000,variants:32,text:500000,modules:128};
const fnNode=n=>/^(?:FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(n?.type);
const threeTexts=three=>[...Object.values(three.ShaderChunk||{}),...Object.values(three.ShaderLib||{}).flatMap(s=>[s.vertexShader,s.fragmentShader])].filter(s=>typeof s==='string');
const matches=(t,s)=>t.regex?new RegExp(t.regex.pattern,t.regex.flags).test(s):typeof t.target==='string'&&s.includes(t.target);
// These assertions observe an unknown neighbor or the full string bounds.
// A known fragment alone cannot prove that such a replacement succeeds.
const needsWholeRegex=t=>!!t.regex&&(/[\^$]/.test(t.regex.pattern.replace(/\[(?:\\.|[^\]\\])*\]|\\./g,''))||/\\[1-9]|\\k<|\(\?(?:!|<[=!])/.test(t.regex.pattern));
const safeBoundary=(t,hit,text,partial)=>!partial||!t.regex||!/\\[bB]/.test(t.regex.pattern)||hit.index>0&&hit.index+hit[0].length<text.length;
const hole=(model,node,reason)=>({op:'hole',anchor:{file:model.file,line:node?.loc?.start.line||1,reason}});
const literal=(text,model,node)=>({op:'text',text:String(text),origins:[{file:model.file,line:node.loc.start.line,offset:node.start,role:'source'}]});
const choice=values=>values.length===1?values[0]:{op:'choice',values};
const concat=parts=>({op:'concat',parts});
const includes=t=>[...(t.target??t.regex?.pattern?.replace(/\\s[+*?]?/g,' ')??'').matchAll(/#include\s*<([\w]+)>/g)].map(m=>m[1]);
const includeOnly=t=>/^\s*#include\s+<\w+>\s*$/.test(t.target??t.regex?.pattern?.replace(/\\s[+*?]?/g,' ').replace(/^\^|\$$/g,'')??'');
const spans=p=>p.spans||[{start:0,end:p.text.length,origins:p.origins||[]}];
const originsAt=(p,start,end)=>spans(p).filter(s=>s.end>start&&s.start<end).flatMap(s=>s.origins);
function sliceText(p,start,end=p.text.length){
 const selected=spans(p).filter(s=>s.end>start&&s.start<end).map(s=>({...s,start:Math.max(s.start,start)-start,end:Math.min(s.end,end)-start}));
 return {...p,text:p.text.slice(start,end),spans:selected,origins:selected.flatMap(s=>s.origins)};
}
function addOrigins(p,origins,text=p.text){return text===p.text?{...p,origins:[...origins,...(p.origins||[])],spans:spans(p).map(s=>({...s,origins:[...origins,...s.origins]}))}:{text,origins:[...origins,...(p.origins||[])]};}
function matchedOrigins(t,p,partial=false){const hits=t.regex?[...p.text.matchAll(new RegExp(t.regex.pattern,t.regex.flags.replace(/[gy]/g,'')+'g'))]:[Object.assign([t.target],{index:p.text.indexOf(t.target)})];const hit=hits.find(h=>h.index>=0&&safeBoundary(t,h,p.text,partial));return hit?originsAt(p,hit.index,hit.index+hit[0].length):[];}
function substitution(template,hit,input){
 return template.replace(/\$([$&`']|\d{1,2}|<([^>]+)>)/g,(token,key,name)=>{
  if(key==='$')return '$';if(key==='&')return hit[0];if(key==='`')return input.slice(0,hit.index);if(key==="'")return input.slice(hit.index+hit[0].length);
  if(name!==undefined)return hit.groups?hit.groups[name]??'':token;
  const i=Number(key);if(i>0&&i<hit.length)return hit[i]??'';
  const first=Number(key[0]);return key.length===2&&first>0&&first<hit.length?(hit[first]??'')+key[1]:token;
 });
}
function regexBridge(target,parts,engine) {
 if(!target.regex||/\\[1-9]|\\k<|\(\?<|\(\?!/.test(target.regex.pattern)||!parts.some(p=>p.unknown))return null;
 const sentinel='\ue000';if(parts.some(p=>p.text?.includes(sentinel)))return null;
 const holes=[],known=[];let text='';
 for(const p of parts){if(p.text!==undefined){known.push({part:p,offset:text.length});text+=p.text;}else{holes.push({index:text.length,safe:p.noNewline,ref:p[TYPE_PROOF]});text+=sentinel;}}
 // A trailing positive lookahead may inspect the next known segment, but may
 // not use a placeholder outside the matched range to prove its assertion.
 let assertion=null,body=target.regex.pattern;const look=body.indexOf('(?=');
 if(look>=0){if(!body.endsWith(')')||body.indexOf('(?=',look+3)>=0)return null;assertion=body.slice(look+3,-1);body=body.slice(0,look);}
 let count=0;const wildcards=[];
 const pattern=body.replace(/\[\^\\n\]([*+])|\[\\s\\S\]([*+])/g,(token,one,all)=>{const name='nx14Wildcard'+count++;wildcards.push({name,line:!!one,plus:(one||all)==='+'});return `(?<${name}>${token})`;})+(assertion===null?'':`(?=${assertion})`);
 if(!count)return null;
 const re=new RegExp(pattern,target.regex.flags.replace(/[gyd]/g,'')+'d'),match=re.exec(text);if(!match)return null;
 if(assertion!==null){const suffix=text.slice(match.index+match[0].length).split(sentinel)[0];if(!new RegExp('^(?:'+assertion+')',target.regex.flags.replace(/[gyd]/g,'')).test(suffix))return null;}
 const used=holes.filter(h=>h.index>=match.index&&h.index<match.index+match[0].length);
 if(!used.length)return null;
 for(const h of used){const group=wildcards.find(w=>{const r=match.indices.groups[w.name];return r&&h.index>=r[0]&&h.index<r[1]&&(!w.line||h.safe||h.ref&&engine.lineSafe(h.ref.node,h.ref.model,h.ref.env))&&(!w.plus||text.slice(...r).replaceAll(sentinel,'').length>0);});if(!group)return null;}
 return known.flatMap(({part,offset})=>originsAt(part,Math.max(0,match.index-offset),Math.min(part.text.length,match.index+match[0].length-offset)));
}
class SourceProof {
 constructor(sources=new Map()) {this.sources=sources;this.models=new Map();this.active=new Set();this.steps=0;this.depth=0;this.callCache=new Map();}
 module(file,source=this.sources.get(file)) {
  if(this.models.has(file))return this.models.get(file);
  if(source===undefined||this.models.size>=LIMIT.modules)return null;
  const model={proof:this,file,source,ast:parse(source),nodes:[],parents:new Map(),scopes:new Map(),bindings:new Map(),functions:[],calls:[],owners:new Map(),byOwner:new Map(),identifierWrites:[],memberWrites:[],terminators:new Map()};
  this.models.set(file,model);
  walk(model.ast,(n,p)=>{model.nodes.push(n);model.parents.set(n,p);const owner=fnNode(n)||n.type==='Program'?n:model.owners.get(p);model.owners.set(n,owner);if(!model.byOwner.has(owner))model.byOwner.set(owner,[]);model.byOwner.get(owner).push(n);if(fnNode(n))model.functions.push(n);if(n.type==='CallExpression')model.calls.push(n);if(n.type==='AssignmentExpression'){if(n.left.type==='Identifier')model.identifierWrites.push(n);if(n.left.type==='MemberExpression')model.memberWrites.push(n);}});
  const scope=n=>{for(let p=model.parents.get(n);p;p=model.parents.get(p))if(fnNode(p)||p.type==='Program'||p.type==='BlockStatement')return p;return model.ast;};
  for(const n of model.nodes)model.scopes.set(n,scope(n));
  const bind=(id,value,at,kind)=>{if(id?.type==='Identifier'){const s=model.scopes.get(at)||model.ast;const key=s.start+':'+s.end+':'+id.name;if(!model.bindings.has(key))model.bindings.set(key,[]);model.bindings.get(key).push({id,value,at,kind,scope:s});}};
  for(const n of model.nodes){
   if(n.type==='VariableDeclarator'){
    const loop=model.parents.get(model.parents.get(n));
    if(loop?.type==='ForOfStatement'&&!n.init)this.pattern(n.id,(id,keys)=>bind(id,{pattern:loop.right,keys},n,'loop'));
    else if(n.id.type==='Identifier')bind(n.id,n.init,n,'variable');
    else this.pattern(n.id,(id,keys)=>bind(id,{pattern:n.init,keys},n,'pattern'));
   }
   if(n.type==='FunctionDeclaration')bind(n.id,n,n,'function');
   if(n.type==='ImportDeclaration')for(const s of n.specifiers)bind(s.local,{import:n.source.value,name:s.imported?.name||s.imported?.value||(s.type==='ImportDefaultSpecifier'?'default':'*')},n,'import');
  }
  return model;
 }
 pattern(n,fn,keys=[]) {
  if(!n)return;if(n.type==='Identifier')fn(n,keys);
  else if(n.type==='AssignmentPattern')this.pattern(n.left,fn,keys);
  else if(n.type==='ObjectPattern'){for(const p of n.properties)if(p.type==='Property')this.pattern(p.value,fn,[...keys,p.key.name??p.key.value]);}
  else if(n.type==='ArrayPattern')n.elements.forEach((e,i)=>this.pattern(e,fn,[...keys,i]));
 }
 anchor(n,m,role='transform'){
  const conditions=[];
  for(let child=n,p=m.parents.get(child);p;child=p,p=m.parents.get(p)){
   if(fnNode(p))break;
   if((p.type==='IfStatement'||p.type==='ConditionalExpression')&&(child===p.consequent||child===p.alternate))conditions.push({file:m.file,line:p.test.loc.start.line,expression:m.source.slice(p.test.start,p.test.end),branch:child===p.consequent});
  }
  return {file:m.file,line:n.callee?.property?.loc.start.line??n.loc.start.line,offset:n.start,role,
   ...(n.callee?.object?{receiver:m.source.slice(n.callee.object.start,n.callee.object.end).slice(0,180)}:{}),...(conditions.length?{conditions}:{})};
 }
 guard(node,model,env,at) {
  for(let n=node,p=model.parents.get(n);p;n=p,p=model.parents.get(p)){
   if(p.type==='IfStatement'||p.type==='ConditionalExpression'){
    const inYes=n===p.consequent,inNo=n===p.alternate;
    if(!inYes&&!inNo)continue;
    const v=env.intrinsicOnly?(p.test.type==='Literal'?p.test.value:undefined):this.scalar(p.test,model,env);
    if(v!==undefined&&!!v!==inYes)return false;
    if(v===undefined&&this.contradicts(p.test,inYes,at,model))return false;
   }
   if(p.type==='WhileStatement'||p.type==='ForStatement'){
    const value=p.test&&this.scalar(p.test,model,env);if(value!==undefined&&!value)return false;
   }
   if(p.type==='ForOfStatement'&&p.right.type==='ArrayExpression'&&!p.right.elements.length)return false;
   if(p.type==='BlockStatement'||p.type==='Program'){
    if(!model.terminators.has(p))model.terminators.set(p,p.body.filter(s=>this.terminates(s,model,env)));
    if(model.terminators.get(p).some(s=>s!==n&&s.end<=n.start))return false;
   }
   if(fnNode(p))break;
  }return true;
 }
 predicate(n,m){if(n.type==='UnaryExpression'&&n.operator==='!'){const [key,yes]=this.predicate(n.argument,m);return [key,!yes];}return [this.key(n,m)||m.file+':'+m.source.slice(n.start,n.end),true];}
 contradicts(test,branch,at,m){
  const [key,yes]=this.predicate(test,m);
  for(let n=at,p=m.parents.get(n);p;n=p,p=m.parents.get(p)){
   if(fnNode(p))break;
   if((p.type==='IfStatement'||p.type==='ConditionalExpression')&&(n===p.consequent||n===p.alternate)){
    const [other,polarity]=this.predicate(p.test,m);if(key===other&&((n===p.consequent)===polarity)!==(branch===yes))return true;
   }
  }return false;
 }
 terminates(n,m,env){
  if(['ReturnStatement','ThrowStatement','ContinueStatement','BreakStatement'].includes(n.type))return true;
  if(n.type==='BlockStatement')return n.body.some(s=>this.terminates(s,m,env));
  if(n.type==='IfStatement'){const v=n.test.type==='Literal'?n.test.value:undefined;return v===undefined?!!n.alternate&&this.terminates(n.consequent,m,env)&&this.terminates(n.alternate,m,env):!!(v?n.consequent:n.alternate)&&this.terminates(v?n.consequent:n.alternate,m,env);}
  return false;
 }
 binding(name,node,model) {
  for(let p=node;p;p=model.parents.get(p)){
   if(fnNode(p))for(let i=0;i<p.params.length;i++){let found;this.pattern(p.params[i],(id,keys)=>{if(id.name===name)found={kind:'param',fn:p,index:i,keys,id};});if(found)return found;}
   const key=p.start+':'+p.end+':'+name;if(model.bindings.has(key))return {kind:'defs',defs:model.bindings.get(key),scope:p,name};
  }return null;
 }
 ref(node,model,env={}) {return {node,model,env};}
 key(node,model) {
  if(node?.type==='Identifier'){const b=this.binding(node.name,node,model);return model.file+':'+(b?.id?.start??b?.scope?.start??'global')+':'+node.name;}
  if(node?.type==='MemberExpression'){const p=prop(node);return p==null?null:this.key(node.object,model)+'.'+p;}
  return null;
 }
 same(a,b,model){const x=this.key(a,model);return x!==null&&x===this.key(b,model);}
 receiverKey(n,m,env={},seen=new Set()){
  if(!n||seen.has(n)||seen.size>24)return null;const next=new Set(seen).add(n);
  if(n.type==='Identifier'){
   const b=this.binding(n.name,n,m),bound=env[this.key(n,m)];
   if(bound?.node)return this.receiverKey(bound.node,bound.model,bound.env,next);
   if(b?.kind==='defs'){
    const writes=m.identifierWrites.filter(a=>this.same(a.left,n,m)&&a.end<n.start&&this.owner(a,m)===this.owner(n,m)&&this.guard(a,m,env,n));
    const value=writes.at(-1)?.right||b.defs.at(-1)?.value;
    if(value?.type)return this.receiverKey(value,m,env,next);
    if(value?.import){const ref=this.importRef(value.import,value.name,m);if(ref?.node)return this.receiverKey(ref.node,ref.model,ref.env,next);}
   }
   return this.key(n,m);
  }
  if(n.type==='MemberExpression'){const base=this.receiverKey(n.object,m,env,next),key=prop(n);return base&&key!==null?base+'.'+key:null;}
  return m.file+':object:'+n.start+':'+n.end;
 }
 sameReceiver(a,b,m,env){const key=this.receiverKey(a,m,env);return key!==null&&key===this.receiverKey(b,m,env);}
 rootName(n){while(n?.type==='MemberExpression')n=n.object;return n?.type==='Identifier'?n.name:null;}
 aliases(names,m){
  const result=new Set(names);
  for(let pass=0;pass<8;pass++){const before=result.size;for(const defs of m.bindings.values())for(const d of defs)if(d.kind==='variable'&&result.has(this.rootName(d.value)))result.add(d.id.name);if(result.size===before)break;}
  return result;
 }
 owner(node,model){if(model.owners.has(node))return model.owners.get(node);for(let p=node;p;p=model.parents.get(p))if(fnNode(p)||p.type==='Program')return p;return model.ast;}
 importRef(spec,name,model) {
  if(!spec.startsWith('.'))return null;
  const file=path.posix.normalize(path.posix.join(path.posix.dirname(model.file),spec));const m=this.module(file);if(!m)return null;
  if(name==='*')return {namespace:m};
  for(const e of m.ast.body){
   if(!this.guard(e,m,{intrinsicOnly:true},e))continue;
   if(e.type==='ExportNamedDeclaration'){
    const d=e.declaration;
    if(d?.id?.name===name)return this.ref(d,m);
    if(d?.type==='VariableDeclaration'){const v=d.declarations.find(v=>v.id.name===name);if(v){
     const writes=m.identifierWrites.filter(a=>this.same(a.left,v.id,m));
     if(writes.some(a=>this.owner(a,m).type!=='Program'))return null;
     const last=writes.at(-1);return last?this.guard(last,m,{},m.ast)?this.ref(last.right,m):null:this.ref(v.init,m);
    }}
    const s=e.specifiers.find(s=>(s.exported.name??s.exported.value)===name);if(s)return e.source?this.importRef(e.source.value,s.local.name,m):this.ref(s.local,m);
   }
   if(e.type==='ExportDefaultDeclaration'&&name==='default')return this.ref(e.declaration,m);
  }return null;
 }
 definitions(node,model,env) {
  const b=this.binding(node.name,node,model);if(!b)return [];
  const bound=env[this.key(node,model)];if(bound)return [bound];
  if(b.kind==='param')return this.arguments(b.fn,b.index,model,env).map(r=>this.select(r,b.keys));
  const writes=model.identifierWrites.filter(n=>this.same(node,n.left,model)&&n.end<=node.start&&this.owner(n,model)===this.owner(node,model)&&this.guard(n,model,env,node));
  if(writes.length)return [this.ref(writes.at(-1).right,model,env)];
  // A closure may overwrite a captured value. A connected write in this
  // invocation wins; otherwise its declaration cannot prove the old literal.
  if(model.identifierWrites.some(a=>this.same(a.left,node,model)&&this.owner(a,model)!==this.owner(b.defs[0].at,model)))return [];
  const defs=b.defs.filter(d=>(d.kind==='function'||d.at.end<=node.start||this.owner(d.at,model)!==this.owner(node,model))&&this.guard(d.at,model,env,node));
  if(!defs.length)return [];
  const d=defs.at(-1);
  if(d.kind==='import'){const r=this.importRef(d.value.import,d.value.name,model);return r?[r]:[];}
  if(d.kind==='loop')return this.deref(this.ref(d.value.pattern,model,env)).filter(r=>r.node.type==='ArrayExpression').flatMap(r=>r.node.elements.filter(Boolean).map(e=>this.select(this.ref(e,r.model,r.env),d.value.keys)));
  if(d.kind==='pattern')return [this.select(this.ref(d.value.pattern,model,env),d.value.keys)];
  return d.value?[this.ref(d.value,model,env)]:[];
 }
 select(ref,keys){for(const k of keys)ref={select:ref,key:k};return ref;}
 deref(ref,seen=new Set()) {
  if(!ref)return [];
  const tag='resolve:'+ref.model?.file+':'+ref.node?.start+':'+ref.node?.end+':'+(ref.key??'')+':'+Object.keys(ref.env||{}).join(',');
  if(this.active.has(tag)||this.depth>=LIMIT.depth||this.steps++>=LIMIT.steps)return [];
  this.active.add(tag);this.depth++;try{return this.derefNode(ref,seen);}finally{this.active.delete(tag);this.depth--;}
 }
 derefNode(ref,seen=new Set()) {
  if(!ref||seen.size>LIMIT.depth)return [];
  if(ref.namespace)return [ref];
  if(ref.select)return this.member(ref.select,ref.key,seen).flatMap(r=>this.deref(r,seen));
  const {node:n,model:m,env}=ref;if(!n)return [];
  const id=m.file+':'+n.start+':'+n.end;if(seen.has(id))return [];const next=new Set(seen).add(id);
  if(n.type==='Identifier')return this.definitions(n,m,env).flatMap(r=>this.deref(r,next));
  if(n.type==='MemberExpression')return this.member(this.ref(n.object,m,env),prop(n),next).flatMap(r=>this.deref(r,next));
  if(n.type==='ChainExpression')return this.deref(this.ref(n.expression,m,env),next);
  if(n.type==='AwaitExpression')return this.deref(this.ref(n.argument,m,env),next);
  if(n.type==='ImportExpression'&&typeof n.source.value==='string'){const r=this.importRef(n.source.value,'*',m);return r?[r]:[];}
  if(n.type==='ConditionalExpression'){const v=this.scalar(n.test,m,env);return (v===undefined?[n.consequent,n.alternate]:[v?n.consequent:n.alternate]).flatMap(x=>this.deref(this.ref(x,m,env),next));}
  if(n.type==='LogicalExpression')return [n.left,n.right].flatMap(x=>this.deref(this.ref(x,m,env),next));
  if(n.type==='CallExpression'&&n.callee.type==='MemberExpression'&&this.key(n.callee.object,m)?.endsWith(':Object')&&['freeze','seal'].includes(prop(n.callee)))return this.deref(this.ref(n.arguments[0],m,env),next);
  if(n.type==='CallExpression')return this.functions(n.callee,m,env).flatMap(f=>this.returns(f,n.arguments.map(a=>this.ref(a,m,env)),next)).flatMap(r=>this.deref(r,next));
  return [ref];
 }
 member(ref,key,seen=new Set()) {
  if(!ref||key==null||seen.size>LIMIT.depth)return [];
  if(ref.namespace){const r=this.importRef('./'+path.posix.basename(ref.namespace.file),key,ref.namespace);return r?[r]:[];}
  if(ref.select)return this.member(ref.select,ref.key,seen).flatMap(r=>this.member(r,key,seen));
  const {node:n,model:m,env}=ref;if(!n)return [];
  const tag='member:'+m.file+':'+n.start+':'+n.end+':'+key;
  if(seen.has(tag))return [];const next=new Set(seen).add(tag);
  const candidates=m.memberWrites.filter(a=>prop(a.left)===key&&a.end<=n.start&&this.owner(a,m)===this.owner(n,m));
  const writes=candidates.filter(a=>this.sameReceiver(a.left.object,n,m,env)&&this.guard(a,m,env,n));
  if(writes.length)return this.deref(this.ref(writes.at(-1).right,m,env));
  if(n.type==='Identifier')return this.definitions(n,m,env).flatMap(r=>this.member(r,key,next));
  if(n.type==='MemberExpression')return this.member(this.ref(n.object,m,env),prop(n),next).flatMap(r=>this.member(r,key,next));
  if(n.type==='ChainExpression')return this.member(this.ref(n.expression,m,env),key,next);
  if(n.type==='AwaitExpression'||n.type==='ImportExpression')return this.deref(ref).flatMap(r=>this.member(r,key,next));
  if(n.type==='ConditionalExpression'||n.type==='LogicalExpression')return [n.consequent||n.left,n.alternate||n.right].flatMap(x=>this.member(this.ref(x,m,env),key,next));
  if(n.type==='ObjectExpression'){for(const p of n.properties.toReversed()){if(p.type==='Property'&&(p.key.name??p.key.value)===key)return p.kind==='get'?this.returns(this.ref(p.value,m,env),[]):[this.ref(p.value,m,env)];if(p.type==='SpreadElement'){const values=this.member(this.ref(p.argument,m,env),key,next);if(values.length)return values;}}return [];}
  if(n.type==='ArrayExpression')return n.elements[key]?[this.ref(n.elements[key],m,env)]:[];
  if(n.type==='NewExpression'&&n.arguments[0])return this.member(this.ref(n.arguments[0],m,env),key,next);
  if(n.type==='CallExpression')return this.functions(n.callee,m,env).flatMap(f=>this.returns(f,n.arguments.map(a=>this.ref(a,m,env)))).flatMap(r=>this.member(r,key,next));
  return [];
 }
 functions(node,model,env={}) {return this.deref(this.ref(node,model,env)).filter(r=>fnNode(r.node));}
 callers(fn,model) {
  if(this.callCache.has(fn))return this.callCache.get(fn);
  const parent=model.parents.get(fn),names=new Set();if(fn.id)names.add(fn.id.name);if(parent?.type==='VariableDeclarator')names.add(parent.id.name);if(parent?.type==='Property')names.add(parent.key.name??parent.key.value);if(fn.id){for(const m of this.models.values())for(const n of m.nodes)if(n.type==='Property'&&n.value.type==='Identifier'&&n.value.name===fn.id.name)names.add(n.key.name??n.key.value);}
  const candidates=[];
  // Named local/imported functions. Verify every candidate's resolved identity.
  for(const [file,source]of this.sources)if([...names].some(name=>source.includes(name)))this.module(file);
  for(const m of this.models.values())for(const call of m.calls){
   if(call.callee.type==='Identifier'&&names.has(call.callee.name))candidates.push({call,model:m});
   else if(call.callee.type==='MemberExpression'&&names.has(prop(call.callee)))candidates.push({call,model:m});
   else if(call.callee.type==='Identifier'){
    const b=this.binding(call.callee.name,call,m);if(b?.kind==='defs'&&b.defs.some(d=>d.kind==='import'&&names.has(d.value.name)))candidates.push({call,model:m});
   }
  }
  if(parent?.type==='CallExpression'){
   const index=parent.arguments.indexOf(fn);
   for(const f of this.functions(parent.callee,model)){
    const p=f.node.params[index];if(p?.type!=='Identifier')continue;
    for(const c of f.model.calls)if(c.callee.type==='Identifier'&&c.callee.name===p.name)candidates.push({call:c,model:f.model,forwarded:{outer:parent,index,model}});
   }
  }
  const result=candidates.filter(({call,model:m,forwarded})=>this.guard(call,m,{intrinsicOnly:true},call)&&(!forwarded||this.guard(forwarded.outer,forwarded.model,{intrinsicOnly:true},forwarded.outer))&&(forwarded||this.functions(call.callee,m).some(f=>f.node===fn&&f.model===model)));this.callCache.set(fn,result);return result;
 }
 arguments(fn,index,model,env={}) {
  const tag='args:'+model.file+':'+fn.start+':'+index;if(this.active.has(tag))return [];
  this.active.add(tag);try{return this.callers(fn,model).flatMap(({call,model:m})=>call.arguments[index]?[this.ref(call.arguments[index],m,env)]:[]);}finally{this.active.delete(tag);}
 }
 bindCall(f,args) {
  const env={...f.env};f.node.params.forEach((p,i)=>this.pattern(p,(id,keys)=>{if(args[i])env[this.key(id,f.model)]=this.select(args[i],keys);}));return env;
 }
 returns(f,args,seen) {
  const env=this.bindCall(f,args),n=f.node;
  if(n.body.type!=='BlockStatement')return [this.ref(n.body,f.model,env)];
  return f.model.nodes.filter(r=>r.type==='ReturnStatement'&&r.argument&&this.owner(r,f.model)===n&&this.guard(r,f.model,env,r)).map(r=>this.ref(r.argument,f.model,env));
 }
 // This small type proof only describes the alphabet of generated text. It
 // never supplies literal GLSL. Regex wildcards may bridge a proven single-line
 // fragment; fixed target text must still come from the receiver's input.
 lineSafe(n,m,env={},seen=new Set()) {
  if(!n||seen.size>40)return false;const tag=m.file+':'+n.start+':'+n.end;if(seen.has(tag))return false;const next=new Set(seen).add(tag);
  if(n.type==='Literal')return !n.regex&&!/[\r\n\u2028\u2029]/.test(String(n.value));
  if(n.type==='UnaryExpression')return true;
  if(n.type==='BinaryExpression')return n.operator!=='+'||this.lineSafe(n.left,m,env,next)&&this.lineSafe(n.right,m,env,next);
  if(n.type==='TemplateLiteral')return n.quasis.every(q=>!/[\r\n\u2028\u2029]/.test(q.value.cooked||''))&&n.expressions.every(e=>this.lineSafe(e,m,env,next));
  if(n.type==='ConditionalExpression'||n.type==='LogicalExpression')return [n.consequent||n.left,n.alternate||n.right].every(e=>this.lineSafe(e,m,env,next));
  if(n.type==='ArrayExpression')return n.elements.filter(Boolean).every(e=>e.type==='SpreadElement'?this.elementsSafe(e.argument,m,env,[],next):this.lineSafe(e,m,env,next));
  if(n.type==='Identifier'){
   const b=this.binding(n.name,n,m);
   if(b?.kind==='defs'&&b.defs.some(d=>d.kind==='loop'))return b.defs.filter(d=>d.kind==='loop').every(d=>this.elementsSafe(d.value.pattern,m,env,d.value.keys,next));
   if(b?.kind==='param'){
    const parent=m.parents.get(b.fn);
    if(parent?.type==='CallExpression'&&['map','filter','sort'].includes(prop(parent.callee)))return b.index===1||this.elementsSafe(parent.callee.object,m,env,b.keys,next);
   }
   const defs=this.definitions(n,m,env);return defs.length>0&&defs.every(r=>this.safeRef(r,next));
  }
  if(n.type==='MemberExpression'){
   if(prop(n)==='length')return this.deref(this.ref(n.object,m,env)).some(r=>r.node.type==='ArrayExpression'||r.node.type==='Literal'&&typeof r.node.value==='string');
   const values=this.member(this.ref(n.object,m,env),prop(n));if(values.length)return values.every(r=>this.safeRef(r,next));
   return this.objectValuesSafe(n.object,m,env,1,next);
  }
  if(n.type==='CallExpression'){
   const method=prop(n.callee);
   if(method==='toFixed')return ['BinaryExpression','UnaryExpression'].includes(n.callee.object.type)||typeof this.scalar(n.callee.object,m,env)==='number';
   if(method==='join')return n.arguments.every(a=>this.lineSafe(a,m,env,next))&&this.elementsSafe(n.callee.object,m,env,[],next);
   const returns=this.functions(n.callee,m,env).flatMap(f=>this.returns(f,n.arguments.map(a=>this.ref(a,m,env))));return returns.length>0&&returns.every(r=>this.safeRef(r,next));
  }return false;
 }
 safeRef(r,seen){if(r.select){const values=this.member(r.select,r.key);return values.length>0&&values.every(v=>this.safeRef(v,seen));}return !!r.node&&this.lineSafe(r.node,r.model,r.env,seen);}
 objectValuesSafe(n,m,env,index,seen) {
  const refs=this.deref(this.ref(n,m,env));if(!refs.length)return false;
  return refs.every(r=>{
   if(r.node.type!=='ObjectExpression')return false;
   if(r.node.properties.some(p=>p.type!=='Property'||p.kind!=='init'))return false;
   const values=r.node.properties.map(p=>index===0?p.key:p.value);
   const decl=r.model.parents.get(r.node),id=decl?.type==='VariableDeclarator'?decl.id:null;
   const ownAliases=id?this.aliases([id.name],r.model):new Set();
   if(id)for(const a of r.model.memberWrites)if(ownAliases.has(this.rootName(a.left.object))&&this.sameReceiver(a.left.object,id,r.model,r.env)){
    // Copying another cell of the same map preserves the alphabet invariant.
    if(index===1&&a.right.type==='MemberExpression'&&this.same(a.right.object,id,r.model))continue;
    values.push(index===0?a.left.property:a.right);
   }
   if(id&&r.model.parents.get(r.model.parents.get(decl))?.type==='ExportNamedDeclaration'){
    for(const other of this.models.values())if(other!==r.model){
     const imports=[...other.bindings.values()].flat().filter(d=>d.kind==='import'&&(d.value.name===id.name||d.value.name==='*')&&d.value.import.startsWith('.')&&path.posix.normalize(path.posix.join(path.posix.dirname(other.file),d.value.import))===r.model.file);
     if(!imports.length)continue;
     const aliases=this.aliases(imports.map(d=>d.id.name),other);
     for(const a of other.memberWrites){
      if(!aliases.has(this.rootName(a.left.object)))continue;
      const object=a.left.object,connected=imports.some(d=>d.value.name===id.name&&this.sameReceiver(object,d.id,other,env)||d.value.name==='*'&&this.receiverKey(object,other,env)===this.receiverKey(d.id,other,env)+'.'+id.name);
      if(connected&&!this.lineSafe(index===0?a.left.property:a.right,other,env,seen))return false;
     }
    }
   }
   return values.length>0&&values.every(v=>this.lineSafe(v,r.model,r.env,seen));
  });
 }
 elementsSafe(n,m,env,keys=[],seen=new Set()) {
  if(!n||seen.size>40)return false;const tag='elements:'+m.file+':'+n.start+':'+n.end+':'+keys.join('.');if(seen.has(tag))return false;const next=new Set(seen).add(tag);
  if(n.type==='Identifier'){
   const defs=this.definitions(n,m,env);if(!defs.length)return false;
   const safe=defs.every(r=>r.node&&this.elementsSafe(r.node,r.model,r.env,keys,next));
   const aliases=this.aliases([n.name],m);
   const mutations=m.calls.filter(c=>['push','unshift','splice'].includes(prop(c.callee))&&aliases.has(this.rootName(c.callee.object))&&this.sameReceiver(c.callee.object,n,m,env));
   const writes=m.memberWrites.filter(a=>aliases.has(this.rootName(a.left.object))&&this.sameReceiver(a.left.object,n,m,env));
   return safe&&mutations.every(c=>c.arguments.slice(prop(c.callee)==='splice'?2:0).every(a=>{if(!keys.length)return this.lineSafe(a,m,env,next);const values=this.member(this.ref(a,m,env),keys[0]);return values.length>0&&values.every(r=>this.safeRef(r,next));}))&&writes.every(a=>prop(a.left)==='length'||this.lineSafe(a.right,m,env,next));
  }
  if(n.type==='ArrayExpression')return this.arrayMutations(this.ref(n,m,env)).every(({node:a,model,env:bound})=>{
   if(a.type==='AssignmentExpression')return prop(a.left)==='length'||this.lineSafe(a.right,model,bound,next);
   const method=prop(a.callee);if(['pop','shift','copyWithin','sort','reverse'].includes(method))return true;
   return a.arguments.slice(method==='splice'?2:0,method==='fill'?1:undefined).every(v=>this.lineSafe(v,model,bound,next));
  })&&n.elements.filter(Boolean).every(e=>{
   if(e.type==='SpreadElement')return this.elementsSafe(e.argument,m,env,keys,next);
   if(keys.length){const vs=this.member(this.ref(e,m,env),keys[0]);return vs.length>0&&vs.every(r=>this.safeRef(r,next));}
   return this.lineSafe(e,m,env,next);
  });
  if(n.type==='NewExpression'&&n.callee.name==='Set')return this.elementsSafe(n.arguments[0],m,env,keys,next);
  if(n.type==='CallExpression'){
   const method=prop(n.callee);
   if(['sort','filter','slice'].includes(method))return this.elementsSafe(n.callee.object,m,env,keys,next);
   if(method==='map'){
    const fs=this.functions(n.arguments[0],m,env);return fs.length>0&&fs.every(f=>{
     const rs=this.returns(f,[]);return rs.length>0&&rs.every(r=>this.safeRef(r,next));
    });
   }
   if(['entries','values','keys'].includes(method)&&n.callee.object.name==='Object'){
    const which=method==='keys'?0:method==='values'?1:keys[0];
    return which===undefined?[0,1].every(i=>this.objectValuesSafe(n.arguments[0],m,env,i,next)):this.objectValuesSafe(n.arguments[0],m,env,which,next);
   }
  }return false;
 }
 scalar(n,m,env={},seen=new Set()) {
  if(!n||this.steps++>=LIMIT.steps)return undefined;
  const tag='scalar:'+m.file+':'+n.start+':'+n.end;
  if(this.active.has(tag))return undefined;
  this.active.add(tag);try{return this.scalarNode(n,m,env,seen);}finally{this.active.delete(tag);}
 }
 scalarNode(n,m,env={},seen=new Set()) {
  if(!n||seen.size>16)return undefined;
  const tag=m.file+':'+n.start+':'+n.end;if(seen.has(tag))return undefined;const next=new Set(seen).add(tag);
  if(n.type==='Literal'&&!n.regex)return n.value;
  if(n.type==='Identifier'){
   const values=this.definitions(n,m,env);const scalars=values.map(r=>this.scalarRef(r,next));
   if(scalars.length&&scalars.every(v=>v!==undefined&&v===scalars[0]))return scalars[0];
  }
  if(n.type==='MemberExpression'){
   const scalars=this.member(this.ref(n.object,m,env),prop(n)).map(r=>this.scalarRef(r,next));
   if(scalars.length&&scalars.every(v=>v!==undefined&&v===scalars[0]))return scalars[0];
  }
  if(n.type==='UnaryExpression'){const v=this.scalar(n.argument,m,env,next);if(v!==undefined){if(n.operator==='!')return !v;if(n.operator==='-')return -v;if(n.operator==='+')return +v;}}
  if(n.type==='BinaryExpression'){
   const a=this.scalar(n.left,m,env,next),b=this.scalar(n.right,m,env,next);if(a!==undefined&&b!==undefined){
    switch(n.operator){case '+':return a+b;case '-':return a-b;case '*':return a*b;case '/':return a/b;case '===':return a===b;case '!==':return a!==b;case '>':return a>b;case '<':return a<b;case '>=':return a>=b;case '<=':return a<=b;}
   }
  }
  return undefined;
 }
 scalarRef(r,seen=new Set()) {
  if(r.select){const vs=this.member(r.select,r.key);const values=vs.map(v=>this.scalarRef(v,seen));return values.length&&values.every(v=>v===values[0])?values[0]:undefined;}
  return r.node?this.scalar(r.node,r.model,r.env,seen):undefined;
 }
 text(node,model,env={}) {
  if(!node)return hole(model,node,'missing source');
  if(this.depth++>=LIMIT.depth||this.steps++>=LIMIT.steps){this.depth--;return hole(model,node,'bounded source evaluation limit');}
  const tag=model.file+':'+node.start+':'+node.end+':'+Object.keys(env).join(',');
  if(this.active.has(tag)){this.depth--;return hole(model,node,'recursive source flow');}this.active.add(tag);
  let result;try{result=this.textNode(node,model,env);if(result.op==='hole'&&!result[TYPE_PROOF])Object.defineProperty(result,TYPE_PROOF,{value:this.ref(node,model,env)});}finally{this.active.delete(tag);this.depth--;}return result;
 }
 textNode(n,m,env) {
  if(n.type==='Literal'&&!n.regex)return literal(n.value,m,n);
  if(n.type==='TemplateLiteral')return concat(n.quasis.flatMap((q,i)=>[literal(q.value.cooked||'',m,q),...(n.expressions[i]?[this.text(n.expressions[i],m,env)]:[])]));
  if(n.type==='BinaryExpression'&&n.operator==='+')return concat([this.text(n.left,m,env),this.text(n.right,m,env)]);
  if(n.type==='ConditionalExpression'){const v=this.scalar(n.test,m,env);return choice((v===undefined?[n.consequent,n.alternate]:[v?n.consequent:n.alternate]).map(x=>this.text(x,m,env)));}
  if(n.type==='LogicalExpression')return choice([this.text(n.left,m,env),this.text(n.right,m,env)]);
  if(n.type==='Identifier'){
   const values=this.definitions(n,m,env);return values.length?choice(values.map(r=>this.textRef(r))):hole(m,n,'unresolved binding '+n.name);
  }
  if(n.type==='MemberExpression'){
   const key=prop(n);
   if(['vertexShader','fragmentShader'].includes(key))return this.readShader(n.object,key,n,m,env);
   if(prop(n.object)==='ShaderChunk'&&key)return {op:'builtin',chunk:key};
   const values=this.member(this.ref(n.object,m,env),key);return values.length?choice(values.map(r=>this.textRef(r))):hole(m,n,'unresolved property '+key);
  }
  if(n.type==='CallExpression'){
   const method=prop(n.callee);
   if(method==='toFixed'){
    const value=this.scalar(n.callee.object,m,env),digits=n.arguments[0]?this.scalar(n.arguments[0],m,env):0;
    if(typeof value==='number'&&Number.isInteger(digits)&&digits>=0&&digits<=100)return literal(value.toFixed(digits),m,n);
   }
   if(method==='join'&&prop(n.callee.object?.callee)!=='split'){
    const separator=n.arguments[0]?this.scalar(n.arguments[0],m,env):',';
    const arrays=this.deref(this.ref(n.callee.object,m,env));
    if(typeof separator==='string'&&arrays.length&&arrays.every(r=>r.node?.type==='ArrayExpression'&&r.node.elements.length<=128&&!r.node.elements.some(e=>e?.type==='SpreadElement')&&!this.arrayChanged(r)))
     return choice(arrays.map(r=>concat(r.node.elements.flatMap((e,i)=>[...(i?[literal(separator,m,n)]:[]),e?this.text(e,r.model,r.env):literal('',m,n)]))));
   }
   if(['replace','replaceAll'].includes(method)){
    const input=this.text(n.callee.object,m,env),target=this.search(n.arguments[0],m,env);
    return {op:'replace',input,target,replacement:this.text(n.arguments[1],m,env),all:method==='replaceAll',producer:this.anchor(n,m)};
   }
   if(method==='join'&&prop(n.callee.object?.callee)==='split'){
    const split=n.callee.object;return {op:'replace',input:this.text(split.callee.object,m,env),target:this.search(split.arguments[0],m,env),replacement:this.text(n.arguments[0],m,env),all:true,split:true,producer:this.anchor(n,m)};
   }
   if(method==='slice')return {op:'slice',input:this.text(n.callee.object,m,env),start:this.bound(n.arguments[0],m,env),end:this.bound(n.arguments[1],m,env),anchor:this.anchor(n,m)};
   const fns=this.functions(n.callee,m,env),values=fns.flatMap(f=>this.returns(f,n.arguments.map(a=>this.ref(a,m,env)))).map(r=>this.textRef(r));
   return values.length?choice(values):hole(m,n,'unresolved call '+m.source.slice(n.callee.start,n.callee.end));
  }
  if(n.type==='ChainExpression')return this.text(n.expression,m,env);
  return hole(m,n,'unsupported '+n.type);
 }
 textRef(ref){if(ref.select){const vs=this.member(ref.select,ref.key);return vs.length?choice(vs.map(r=>this.textRef(r))):hole(ref.select.model||{file:'<source>'},ref.select.node,'unresolved destructuring');}if(ref.graph)return ref.graph;return this.text(ref.node,ref.model,ref.env);}
 arrayMutations(r){
  const decl=r.model.parents.get(r.node),id=decl?.type==='VariableDeclarator'?decl.id:null;if(!id)return [];
  const exported=[];
  for(const e of r.model.ast.body)if(e.type==='ExportNamedDeclaration'){
   if(e.declaration?.type==='VariableDeclaration'&&e.declaration.declarations.some(d=>d.id.name===id.name))exported.push(id.name);
   if(!e.source)for(const s of e.specifiers||[])if(s.local.name===id.name)exported.push(s.exported.name??s.exported.value);
  }
  const uses=[{model:r.model,names:[id.name],connected:object=>this.sameReceiver(object,id,r.model,r.env)}];
  for(const other of this.models.values())if(other!==r.model&&exported.length){
   const imports=[...other.bindings.values()].flat().filter(d=>d.kind==='import'&&(exported.includes(d.value.name)||d.value.name==='*')&&d.value.import.startsWith('.')&&path.posix.normalize(path.posix.join(path.posix.dirname(other.file),d.value.import))===r.model.file);
   if(imports.length)uses.push({model:other,names:imports.map(d=>d.id.name),connected:object=>imports.some(d=>d.value.name==='*'?exported.some(name=>this.receiverKey(object,other,{})===this.receiverKey(d.id,other,{})+'.'+name):this.sameReceiver(object,d.id,other,{}))});
  }
  return uses.flatMap(({model,names,connected})=>{
   const aliases=this.aliases(names,model),matches=object=>aliases.has(this.rootName(object))&&connected(object);
   return [...model.memberWrites.filter(a=>matches(a.left.object)),...model.calls.filter(c=>['push','pop','shift','unshift','splice','fill','copyWithin','sort','reverse'].includes(prop(c.callee))&&matches(c.callee.object))].map(node=>({node,model,env:r.env}));
  });
 }
 arrayChanged(r){return this.arrayMutations(r).length>0;}
 search(n,m,env) {
  if(n?.regex)return {regex:n.regex};
  const refs=n?.type==='Identifier'?this.definitions(n,m,env):[];
  if(refs.length===1)return this.search(refs[0].node,refs[0].model,refs[0].env);
  if(n?.type==='Literal'&&typeof n.value==='string')return {target:n.value};
  if(n?.type==='TemplateLiteral'&&!n.expressions.length)return {target:n.quasis[0].value.cooked};
  return null;
 }
 bound(n,m,env,seen=new Set()) {
  if(!n)return undefined;const value=this.scalar(n,m,env);if(value!==undefined)return value;
  if(seen.has(n))return null;seen.add(n);
  if(n.type==='Identifier'){const ds=this.definitions(n,m,env);if(ds.length===1)return this.bound(ds[0].node,ds[0].model,ds[0].env,seen);}
  if(n.type==='CallExpression'&&prop(n.callee)==='indexOf'){
   const search=this.search(n.arguments[0],m,env);if(search?.target)return {needle:search.target,input:this.text(n.callee.object,m,env)};
  }return null;
 }
 input(n,m,env) {this.steps=0;return this.text(n.callee.object,m,env);}
 libraryIDs(n,m,env={},seen=new Set()) {
  if(!n||seen.size>24)return [];const tag=m.file+':'+n.start+':'+n.end;if(seen.has(tag))return [];const next=new Set(seen).add(tag);
  if(n.type==='Identifier')return this.definitions(n,m,env).flatMap(r=>r.node?this.libraryIDs(r.node,r.model,r.env,next):[]);
  if(n.type==='MemberExpression'&&prop(n.object)==='ShaderLib'){
   const value=n.computed?this.scalar(n.property,m,env):prop(n);
   const key=value!==undefined?[value]:this.definitions(n.property,m,env).map(r=>this.scalarRef(r));
   return key.filter(x=>typeof x==='string');
  }return [];
 }
 materialIDs(ref,seen=new Set()) {
  if(!ref?.node||seen.size>24)return [];const {node:n,model:m,env}=ref,tag=m.file+':'+n.start+':'+n.end;if(seen.has(tag))return [];const next=new Set(seen).add(tag);
  if(n.type==='Identifier')return this.definitions(n,m,env).flatMap(r=>this.materialIDs(r,next));
  if(n.type==='NewExpression'){const id=this.shaderIDs?.[prop(n.callee)||n.callee.name];return id?[id]:[];}
  if(n.type==='CallExpression'&&prop(n.callee)==='clone')return this.materialIDs(this.ref(n.callee.object,m,env),next);
  if(n.type==='ConditionalExpression'||n.type==='LogicalExpression')return [n.consequent||n.left,n.alternate||n.right].flatMap(x=>this.materialIDs(this.ref(x,m,env),next));
  if(n.type==='CallExpression')return this.functions(n.callee,m,env).flatMap(f=>this.returns(f,n.arguments.map(a=>this.ref(a,m,env)))).flatMap(r=>this.materialIDs(r,next));
  return [];
 }
 topCalls(fn,m,seen=new Set(),activation=false) {
  if(seen.has(fn)||seen.size>12)return [];const next=new Set(seen).add(fn);
  const enclosing=this.owner(m.parents.get(fn),m);
  if(activation&&enclosing.type!=='Program')return this.topCalls(enclosing,m,next,true);
  return this.callers(fn,m).flatMap(({call,model})=>{
   if(!this.guard(call,model,{},call))return [];
   const owner=this.owner(call,model);
   const edge=this.anchor(call,model,'invocation');
   return owner.type==='Program'?[{...edge,role:'module initialization',path:[edge]}]:this.topCalls(owner,model,next,activation).map(root=>({...root,path:[...(root.path||[]),edge]}));
  });
 }
 initialLibrary(object,stage,at,m,env) {
  if(!this.shaderIDs)return null;
  const owner=this.owner(object,m),ids=[];
  for(const a of m.nodes)if(a.type==='AssignmentExpression'&&prop(a.left)==='onBeforeCompile'){
   const parent=m.parents.get(owner),name=owner.id?.name||(parent?.type==='VariableDeclarator'?parent.id.name:null);
   if(a.right===owner||a.right.type==='Identifier'&&a.right.name===name&&this.functions(a.right,m,env).some(f=>f.node===owner))ids.push(...this.materialIDs(this.ref(a.left.object,m,env)));
  }
  if(!ids.length)return null;
  // Global library edits are potential inputs even when they are installed
  // outside the consumer's direct call chain. Load those producers explicitly.
  for(const [file,source]of this.sources)if(source.includes('ShaderLib'))this.module(file);
  const activated=this.topCalls(owner,m,new Set(),true);if(!activated.length)return null;
  const graphs=[];
  for(const model of [...this.models.values()])for(const a of model.nodes){
   if(a.type!=='AssignmentExpression'||prop(a.left)!==stage)continue;
   if(!this.guard(a,model,{intrinsicOnly:true},a))continue;
   const library=this.libraryIDs(a.left.object,model);if(!library.some(id=>ids.includes(id)))continue;
   const fn=this.owner(a,model),installed=fn.type==='Program'?[this.anchor(a,model,'module initialization')]:this.topCalls(fn,model);
   const earlier=installed.filter(i=>activated.some(c=>i.file===c.file&&i.offset<c.offset));
   if(!earlier.length)continue;
   const graph=this.text(a.right,model,env);graphs.push({op:'installed',input:graph,installation:earlier,activation:activated,receiver:library.filter(id=>ids.includes(id)).map(id=>'ShaderLib.'+id+'.'+stage)});
  }
  return graphs.length?choice(graphs):null;
 }
 readShader(object,stage,at,m,env) {
  // Latest connected write in the same invocation. Strings are values: aliases
  // snapshot earlier state; discarded replace() calls never mutate their input.
  const scope=this.owner(object,m),events=(m.byOwner.get(scope)||[]).filter(n=>n.end<=at.start&&(
   n.type==='AssignmentExpression'&&n.left.type==='MemberExpression'&&prop(n.left)===stage&&this.sameReceiver(n.left.object,object,m,env)||
   n.type==='CallExpression'&&n.arguments.some(a=>this.sameReceiver(a,object,m,env)))&&this.guard(n,m,env,at));
  for(const event of events.toReversed()){
   if(event.type==='AssignmentExpression')return this.text(event.right,m,env);
   const applied=this.callTransform(event,object,stage,m,env);if(applied)return applied;
  }
  if(object.type==='Identifier'){const bound=env[this.key(object,m)];if(bound?.stages)return bound.stages[stage];}
  const values=this.member(this.ref(object,m,env),stage);if(values.length)return choice(values.map(r=>this.textRef(r)));
  const library=this.enableLibrary&&this.initialLibrary(object,stage,at,m,env);if(library)return library;
  if(object.type==='Identifier'){
   const b=this.binding(object.name,object,m);
   if(b?.kind==='param'){
    const callers=this.arguments(b.fn,b.index,m,env);if(callers.length)return choice(callers.map(r=>this.shaderRef(r,stage)));
   }
  }
  const ids=this.libraryIDs(object,m,env);if(ids.length)return {op:'library',ids,stage};
  return {op:'initial',stage,anchor:this.anchor(at,m,'initial shader')};
 }
 shaderRef(r,stage){
  if(r.select){const values=this.member(r.select,r.key);return values.length?choice(values.map(v=>this.shaderRef(v,stage))):hole(r.select.model||{file:'<source>'},r.select.node,'unresolved shader argument');}
  if(r.stages)return r.stages[stage];
  return this.readShader(r.node,stage,r.node,r.model,r.env);
 }
 callTransform(call,object,stage,m,env) {
  let callee=call.callee,args=call.arguments.map(a=>this.ref(a,m,env)),offset=0;
  if(prop(callee)==='call'){callee=callee.object;args=args.slice(1);offset=1;}
  const index=call.arguments.findIndex((a,i)=>i>=offset&&this.sameReceiver(a,object,m,env))-offset;
  if(index<0)return null;
  const fns=this.functions(callee,m,env);const transforms=[];
  for(const f of fns){
   const p=f.node.params[index];if(p?.type!=='Identifier')continue;
   const writes=f.model.nodes.filter(n=>n.type==='AssignmentExpression'&&prop(n.left)===stage&&this.owner(n,f.model)===f.node);
   const calls=f.model.calls.filter(c=>c.arguments.some(a=>a.type==='Identifier'&&a.name===p.name)&&this.owner(c,f.model)===f.node);
   if(!writes.length&&!calls.length)continue;
   const before={...call,start:call.start,end:call.start};const incoming=this.readShader(object,stage,before,m,env);
   const bound=this.bindCall(f,args);bound[this.key(p,f.model)]={stages:{[stage]:incoming}};
   const end={...p,start:f.node.end,end:f.node.end};transforms.push({op:'applied',input:this.readShader(p,stage,end,f.model,bound),call:{...this.anchor(call,m,'hook call'),receiver:m.source.slice(object.start,object.end)+'.'+stage}});
  }
  return transforms.length?choice(transforms):null;
 }
 localCalls(fn,m) {
  const parent=m.parents.get(fn),name=fn.id?.name||(parent?.type==='VariableDeclarator'?parent.id.name:null);
  if(!name)return [];
  return m.calls.flatMap(call=>{
   // Resolve only named candidates; unrelated runtime callees can otherwise
   // traverse the whole caller-owned library while looking for authored text.
   if(call.callee.type!=='Identifier'||call.callee.name!==name)return [];
   this.steps=0;
   const f=this.functions(call.callee,m).find(f=>f.node===fn&&f.model===m);
   return f&&this.guard(call,m,{intrinsicOnly:true},call)?[{call,env:this.bindCall(f,call.arguments.map(a=>this.ref(a,m)))}]:[];
  });
 }
 throwGuard(n,m,target) {
  // Deliberately recognize the straight-line helper only. A conditional,
  // caught, late or mutating check cannot establish this runtime contract.
  const source=n.callee.object,pattern=n.arguments[0],fn=this.owner(n,m);
  if(source?.type!=='Identifier'||pattern?.type!=='Identifier'||fn.body?.type!=='BlockStatement')return null;
  const input=this.binding(source.name,source,m),anchor=this.binding(pattern.name,pattern,m);
  if(input?.kind!=='param'||anchor?.kind!=='param'||input.fn!==fn||anchor.fn!==fn||input.keys.length||anchor.keys.length||input.index===anchor.index)return null;
  const [guard,ret,...rest]=fn.body.body;
  if(rest.length||guard?.type!=='IfStatement'||guard.alternate||ret?.type!=='ReturnStatement'||ret.argument!==n)return null;
  const thrown=guard.consequent.type==='BlockStatement'&&guard.consequent.body.length===1?guard.consequent.body[0]:guard.consequent;
  if(thrown.type!=='ThrowStatement')return null;
  const lookup=(x,method)=>x?.type==='CallExpression'&&!x.optional&&x.callee.type==='MemberExpression'&&!x.callee.optional&&prop(x.callee)===method&&this.same(x.callee.object,source,m)&&x.arguments.length===1&&this.same(x.arguments[0],pattern,m);
  const absent=x=>x?.type==='BinaryExpression'&&x.operator==='<'&&lookup(x.left,'indexOf')&&x.right.type==='Literal'&&x.right.value===0;
  const ambiguous=x=>x?.type==='BinaryExpression'&&x.operator==='!=='&&lookup(x.left,'indexOf')&&lookup(x.right,'lastIndexOf');
  const test=guard.test;
  if(test.type!=='LogicalExpression'||test.operator!=='||'||!(absent(test.left)&&ambiguous(test.right)||ambiguous(test.left)&&absent(test.right)))return null;
  // The extractor's literal must also be an actual, scoped helper argument.
  const called=this.localCalls(fn,m).some(({call,env})=>{
   const value=call.arguments[anchor.index],shader=call.arguments[input.index];this.steps=0;
   return shader?.type==='MemberExpression'&&['vertexShader','fragmentShader'].includes(prop(shader))&&this.search(value,m,env)?.target===target;
  });
  return called?{file:m.file,line:guard.loc.start.line}:null;
 }
 authoredProducers(target,consumer,three) {
  const producers=[];
  for(const [file,source]of this.sources){
   if(file===consumer||!/^js\/.*\.js$/.test(file)||path.posix.normalize(file)!==file||!source.includes(target))continue;
   const m=this.module(file,source);if(!m)continue;
   for(const t of extract(source,file,this)){
    if(!['replace','replaceAll','split'].includes(t.operation))continue;
    const n=t[PROOF].node;if(!n||!this.guard(n,m,{intrinsicOnly:true},n))continue;
    const replacement=t.operation==='split'?m.parents.get(m.parents.get(n))?.arguments?.[0]:n.arguments[1];
    if(!replacement)continue;
    const calls=this.localCalls(this.owner(n,m),m);
    for(const {call,env}of calls.length?calls:[{call:n,env:{}}]){
     // A consumer re-emitting its own pattern is never an independent author,
     // including through a parameter, alias, regex or split/join wrapper.
     this.steps=0;const search=this.search(n.arguments[0],m,env);
     if(search?.regex){if(new RegExp(search.regex.pattern,search.regex.flags).test(target))continue;}
     else{
      this.steps=0;const patterns=this.render(this.text(n.arguments[0],m,env),three);
      if(!patterns.length||patterns.some(parts=>parts.some(p=>p.text===undefined)||!parts.map(p=>p.text).join('')||parts.map(p=>p.text).join('')===target))continue;
     }
     this.steps=0;
     const values=this.render(this.text(replacement,m,env),three);
     const origins=values.flat().filter(p=>p.text?.includes(target)).flatMap(p=>matchedOrigins({target},p));
     const authored=[];
     for(const origin of origins){
      if(origin.role!=='source'||origin.file!==file)continue;
      const text=m.nodes.find(n=>n.start===origin.offset&&['Literal','TemplateElement'].includes(n.type));
      if(!text)continue;
      const index=source.slice(text.start,text.end).indexOf(target);if(index<0)continue;
      const offset=text.start+index;
      authored.push({file,line:source.slice(0,offset).split('\n').length,offset,role:'source'});
     }
     if(authored.length){
      const b=n.callee.object.type==='Identifier'?this.binding(n.callee.object.name,n.callee.object,m):null;
      const input=call===n?n.callee.object:b?.kind==='param'?call.arguments[b.index]:null;
      producers.push(...authored,{...this.anchor(call,m),...(input?{receiver:source.slice(input.start,input.end).slice(0,180)}:{})});
     }
    }
   }
  }
  return [...new Map(producers.map(p=>[JSON.stringify(p),p])).values()];
 }
 render(graph,three,cache=new Map()) {
  if(cache.has(graph))return cache.get(graph);
  const join=parts=>{const out=[];for(const p of parts){const last=out.at(-1);if(last?.text!==undefined&&p.text!==undefined)out[out.length-1]={text:last.text+p.text,origins:[...(last.origins||[]),...(p.origins||[])],spans:[...spans(last),...spans(p).map(s=>({...s,start:s.start+last.text.length,end:s.end+last.text.length}))]};else out.push(p);}return out;};
  const product=(a,b)=>a.flatMap(x=>b.map(y=>join([...x,...y]))).slice(0,LIMIT.variants);
  let values;
  if(!graph||graph.op==='hole')values=[[{unknown:graph?.anchor,noNewline:graph?.noNewline,[TYPE_PROOF]:graph?.[TYPE_PROOF]}]];
  else if(graph.op==='text')values=[[{text:graph.text,origins:graph.origins}]];
  else if(graph.op==='builtin')values=[[{text:three.ShaderChunk?.[graph.chunk]||'',origins:[]}]];
  else if(graph.op==='library')values=graph.ids.map(id=>[{text:three.ShaderLib?.[id]?.[graph.stage]||'',origins:[]}]);
  else if(graph.op==='applied')values=this.render(graph.input,three,cache).map(parts=>parts.map(p=>p.text===undefined?p:addOrigins(p,[graph.call])));
  else if(graph.op==='installed')values=this.render(graph.input,three,cache).map(parts=>parts.map(p=>p.text===undefined?p:addOrigins(p,graph.installation.map(a=>({...a,receiver:graph.receiver,activation:graph.activation})))));
  else if(graph.op==='initial')values=[[{unknown:graph.anchor,removed:[]}]];
  else if(graph.op==='choice')values=graph.values.flatMap(g=>this.render(g,three,cache)).slice(0,LIMIT.variants);
  else if(graph.op==='concat')values=graph.parts.reduce((a,g)=>product(a,this.render(g,three,cache)),[[]]);
  else if(graph.op==='slice')values=this.render(graph.input,three,cache).map(parts=>{
   const signature=v=>JSON.stringify(v.map(p=>p.text===undefined?{unknown:p.unknown}:p.text));
   const locate=bound=>{
    if(bound===undefined)return [parts.length,0];
    if(bound===0)return [0,0];
    if(typeof bound==='number'&&parts.every(p=>p.text!==undefined)){const total=parts.map(p=>p.text).join('');return [0,bound<0?Math.max(0,total.length+bound):Math.min(total.length,bound)];}
    if(bound?.needle&&this.render(bound.input,three,cache).some(v=>signature(v)===signature(parts))){
     for(let i=0;i<parts.length;i++){const j=parts[i].text?.indexOf(bound.needle);if(j>=0)return [i,j];}
    }return null;
   };
   const start=locate(graph.start),end=locate(graph.end);if(!start||!end)return [{unknown:graph.anchor}];
   const out=parts.slice(start[0],end[0]+1).map(p=>({...p}));
   if(out[0]?.text!==undefined)out[0]=sliceText(out[0],start[1]);
   if(end[0]<parts.length&&out.at(-1)?.text!==undefined)out[out.length-1]=sliceText(out.at(-1),0,end[1]-(start[0]===end[0]?start[1]:0));
   return out;
  });
  else if(graph.op==='replace'){
   const input=this.render(graph.input,three,cache),replacement=this.render(graph.replacement,three,cache);
   values=[];
   for(const parts of input)for(const repl of replacement){
    const search=graph.target;
    let consumed=false,known=false;const out=[];
    for(const part of parts){
     if(part.text===undefined||!search||needsWholeRegex(search)&&parts.some(p=>p.unknown)){out.push(part);continue;}
     const re=search.regex?new RegExp(search.regex.pattern,search.regex.flags):null;
     const positions=(re?[...part.text.matchAll(new RegExp(re.source,re.flags.includes('g')?re.flags:re.flags+'g'))]:[...part.text.matchAll(new RegExp(search.target.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'))]).filter(hit=>safeBoundary(search,hit,part.text,parts.some(p=>p.unknown)));
     if(!positions.length||consumed&&!graph.all&&!re?.global){out.push(part);continue;}
     known=true;let from=0;
     for(const hit of positions){if(consumed&&!graph.all&&!re?.global)break;
      out.push(sliceText(part,from,hit.index));
      for(const r of repl)out.push(r.text===undefined?r:!graph.split&&/\$[`']/.test(r.text)&&parts.some(p=>p.unknown)?{unknown:graph.producer}:addOrigins(r,[graph.producer],graph.split?r.text:substitution(r.text,hit,part.text)));
      from=hit.index+hit[0].length;consumed=true;
     }out.push(sliceText(part,from));
    }
    // An initial Three shader is a known corpus for target existence, but the
    // particular material is not guessed. A built-in anchor can produce text;
    // unknown project targets cannot produce their own evidence.
    const initial=parts.find(p=>p.unknown?.role==='initial shader');
    const original=initial&&search&&threeTexts(three).map(s=>(initial.removed||[]).reduce((v,t)=>v.replace(t.regex?new RegExp(t.regex.pattern,t.regex.flags):t.target,''),s)).find(s=>matches(search,s));
    if(!known&&original){
     const hit=search.regex?new RegExp(search.regex.pattern,search.regex.flags.replace(/[gy]/g,'')).exec(original):Object.assign([search.target],{index:original.indexOf(search.target)});
     out.push({unknown:graph.producer},...repl.map(r=>r.text===undefined?r:!graph.split&&/\$[`']/.test(r.text)?{unknown:graph.producer}:addOrigins(r,[graph.producer],graph.split?r.text:substitution(r.text,hit,original))));
    }
    if(search)for(let i=0;i<out.length;i++)if(out[i].unknown?.role==='initial shader')out[i]={...out[i],removed:[...(out[i].removed||[]),search]};
    values.push(join(out));if(values.length>=LIMIT.variants)break;
   }
  }else values=[[{unknown:{reason:'unsupported source graph'}}]];
  if(values.some(v=>v.reduce((n,p)=>n+(p.text?.length||0),0)>LIMIT.text))values=[[{unknown:{reason:'bounded text limit'}}]];
  cache.set(graph,values);return values;
 }
}
export function extract(source,file='<fixture>',context=null){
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
   result.push({file,line:n.callee.property.loc.start.line,name:nameOf(n),kind,target,regex,expression:source.slice(argSource.start,argSource.end),receiver:source.slice(n.callee.object.start,n.callee.object.end).slice(0,180),offset:n.start,callEnd:n.end,operation:method});
  }
  if(n.type==='AssignmentExpression'&&n.left.type==='MemberExpression'&&isGlobal(n.left)){
   result.push({file,line:n.loc.start.line,name:nameOf(n),kind:'dynamic',target:null,expression:source.slice(n.left.start,n.left.end),operation:'assignment',offset:n.start});
  }
 }
 const model=(context instanceof SourceProof?context:new SourceProof(context?.sources)).module(file,source);
 for(const t of result){const n=model.nodes.find(n=>n.start===t.offset&&(t.callEnd===undefined||n.end===t.callEnd)&&n.type===(t.operation==='assignment'?'AssignmentExpression':'CallExpression')&& (t.operation==='assignment'||n.callee.property.loc.start.line===t.line));Object.defineProperty(t,PROOF,{value:{model,node:n}});}
 return result.sort((a,b)=>a.offset-b.offset||(a.callEnd??a.offset)-(b.callEnd??b.offset));
}
function fuzzy(target,texts){const lines=target.split('\n').map(s=>s.trim()).filter(Boolean),needle=lines.sort((a,b)=>b.length-a.length)[0]||target;const words=new Set(needle.match(/[A-Za-z_]+/g)||[]);let best='',score=-1;for(const text of texts)for(const line of text.split('\n')){const w=new Set(line.match(/[A-Za-z_]+/g)||[]);let overlap=0;for(const v of words)if(w.has(v))overlap++;const s=2*overlap/(words.size+w.size||1);if(s>score){score=s;best=line;}}return best.trim();}
export function insertedTexts(source,file='<fixture>',context=null){
 const proof=context instanceof SourceProof?context:new SourceProof(context?.sources),model=proof.module(file,source),parts=[];
 for(const n of model.nodes)if(n.type==='CallExpression'&&['replace','replaceAll','split'].includes(prop(n.callee))){
  const replacement=prop(n.callee)==='split'?model.parents.get(model.parents.get(n))?.arguments?.[0]:n.arguments[1];
  if(!replacement)continue;
  const graph=proof.text(replacement,model,{}),values=proof.render(graph,{ShaderChunk:{},ShaderLib:{}});
  for(const v of values)for(const part of v)if(part.text)parts.push({file,line:replacement.loc.start.line,text:part.text,receiver:source.slice(n.callee.object.start,n.callee.object.end),offset:n.start,origins:part.origins});
 }return parts;
}
function guardedEvidence(t,ref,three){
 if(!ref?.node||t.operation!=='replace'||t.regex||!t.target||/#include\s*</.test(t.target))return null;
 // Keep the connected-source proof and its budgets/cache independent of the
 // guarded fallback. This status makes no assertion about the caller's input.
 const proof=new SourceProof(ref.model.proof.sources),m=proof.module(t.file,ref.model.source);
 const n=m.nodes.find(n=>n.type==='CallExpression'&&n.start===ref.node.start&&n.end===ref.node.end);
 const guard=n&&proof.throwGuard(n,m,t.target);if(!guard)return null;
 const producers=proof.authoredProducers(t.target,t.file,three);if(!producers.length)return null;
 return {producers,consumer:{file:t.file,line:t.line,receiver:t.receiver},guard,ordering:'runtime guard before replace; independent authored shader text',scope:'caller input not statically connected; absence or ambiguity throws before replacement'};
}
export function checkTargets(targets,three,inserted=[],context=null){
 const texts=threeTexts(three),cache=new Map();
 return targets.map(t=>{
  if(t.kind==='dynamic')return {...t,status:'dynamic'};
  const found=texts.some(s=>matches(t,s));
  if(found)return {...t,kind:'literal',status:'found'};
  const ref=t[PROOF];let proofs=[],unresolved=[];
  // Unrelated extraction-cache entries must not consume this proof's module
  // budget before its connected callers/producers are visited.
  if(ref?.node){const base=context instanceof SourceProof?context:ref.model.proof,engine=new SourceProof(base.sources);engine.models.set(ref.model.file,ref.model);engine.shaderIDs=base.shaderIDs;
   const prove=()=>{if(!engine.guard(ref.node,ref.model,{intrinsicOnly:true},ref.node))return [];const graph=engine.input(ref.node,ref.model,{});const values=engine.render(graph,three,cache);
    unresolved=values.flatMap(parts=>parts.filter(p=>p.unknown?.reason).map(p=>p.unknown));
    return values.map(parts=>{const partial=parts.some(p=>p.unknown),whole=needsWholeRegex(t)&&partial;if(whole)unresolved.push({file:t.file,line:t.line,reason:'regex assertion requires the unresolved full input'});const direct=whole?[]:parts.filter(p=>p.text&&matches(t,p.text)).map(p=>({origins:matchedOrigins(t,p,partial)})).filter(p=>p.origins.length);const bridged=direct.length||whole?null:regexBridge(t,parts,engine);return bridged?.length?[{origins:bridged}]:direct;});};
   proofs=prove();
   if(!proofs.some(p=>p.length)&&engine.shaderIDs){engine.enableLibrary=true;engine.callCache.clear();try{proofs=prove();}finally{engine.enableLibrary=false;engine.callCache.clear();}}
  }
  const include=includeOnly(t)||includes(t).some(name=>!Object.hasOwn(three.ShaderChunk||{},name));
  const self=!found&&!include&&proofs.some(p=>p.length);
  const origins=self?proofs.filter(p=>p.length).flat().flatMap(p=>p.origins):[];
  const unique=[...new Map(origins.map(p=>[JSON.stringify(p),p])).values()];
  const guarded=!self&&!include?guardedEvidence(t,ref,three):null;
  return {...t,kind:found?'literal':self?'self':t.kind,status:found?'found':self?'self':guarded?'guarded':'missing',
   ...(self?{insertedBy:{file:unique.find(p=>p.role==='transform')?.file||unique[0].file,line:unique.find(p=>p.role==='transform')?.line||unique[0].line},provenance:{producers:unique,consumer:{file:t.file,line:t.line,receiver:t.receiver},ordering:'input before consumer; connected assignments/calls only',scope:'reachable source path; conditions recorded, not exhaustive runtime coverage'}}:{}),
   ...(guarded?{provenance:guarded}:{}),
   ...(!found&&!self&&!guarded?{hint:fuzzy(t.target||t.regex.pattern,texts),resolution:{state:unresolved.length?'unresolved':'missing',anchors:unresolved.length?[...new Map(unresolved.map(a=>[JSON.stringify(a),a])).values()]:[{file:t.file,line:t.line,reason:'no connected earlier producer proves this target'}]}}:{})};
 });
}
export async function audit({three,tree=process.cwd()}){
 const build=await import(pathToFileURL(path.resolve(three)).href),sources=new Map(files(path.join(tree,'js')).map(f=>[path.relative(tree,f).split(path.sep).join('/'),fs.readFileSync(f,'utf8')]));
 const context=new SourceProof(sources);
 const vendor=fs.readFileSync(path.resolve(three),'utf8');
 walk(parse(vendor),n=>{if(n.type==='VariableDeclarator'&&n.id.name==='shaderIDs'&&n.init?.type==='ObjectExpression')context.shaderIDs=Object.fromEntries(n.init.properties.filter(p=>p.value.type==='Literal').map(p=>[p.key.name??p.key.value,p.value.value]));});
 const targets=[...sources].flatMap(([f,s])=>extract(s,f,context));
 const checked=checkTargets(targets,build,[],context);
 const unresolved=checked.filter(t=>t.status==='missing'&&t.resolution?.state==='unresolved').map(t=>({file:t.file,line:t.line,receiver:t.receiver,anchors:t.resolution.anchors}));
 return {revision:build.REVISION,counts:Object.fromEntries(['found','missing','dynamic','self','guarded'].map(k=>[k,checked.filter(t=>t.status===k).length])),targets:checked,resolution:unresolved.length?'PARTIAL':'complete',unresolved};
}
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
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(fileURLToPath(import.meta.url))){const a=process.argv.slice(2),val=k=>a[a.indexOf('--'+k)+1];if(!a.includes('--three'))throw Error('--three required');const r=await audit({three:val('three')});if(a.includes('--json'))fs.writeFileSync(val('json'),JSON.stringify(r,null,2));console.log(JSON.stringify({revision:r.revision,...r.counts}));for(const t of r.targets.filter(t=>t.status==='missing'||t.status==='guarded'))console.log(t.status==='guarded'?`${t.file}:${t.line} ${t.expression} -> guarded; authored ${t.provenance.producers.filter(p=>p.role==='source').map(p=>p.file+':'+p.line).join(', ')}; guard ${t.provenance.guard.file}:${t.provenance.guard.line}`:`${t.file}:${t.line} ${t.expression} -> ${t.hint}`);process.exitCode=r.counts.missing?1:0;}
