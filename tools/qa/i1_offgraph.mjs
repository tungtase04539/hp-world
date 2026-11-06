import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo=fileURLToPath(new URL('../../',import.meta.url));
const row=(file,specifier,guard,owner,occurrence=0)=>Object.freeze({file,specifier,guard,owner,occurrence});
// Exact edges only. An unverified row is reported AND remains reachable.
export const V2_GATED_EDGES=Object.freeze([
  row('js/main.js','./v2/registry.js',"params.get('v2') === '1'",'if (params.get'),
  row('js/v2/registry.js','./integration/boot.js','registry.enabled()&&contextMissing(gameCtx).length===0&&!ready.has(gameCtx)','export const init='),
  row('js/phone/apps.js','./v2_apps.js','!v2.getV2Enabled()','export function installPhoneApps'),
  row('js/home.js','./phone/house.js','v2()','async function clientV2'),
  row('js/home.js','./phone/house.js','v2()',"registerPhoneApp({id:'home'",1),
  row('js/npcs.js','./npc80/index.js','!rendered||!enabled()||loading',"removers.push(on('frame'"),
  row('js/npc80/index.js','../v2/solo/index.js','online','async function bindAccount'),
  row('js/npc80/index.js','../v2/solo/npc.js','online','async function bindAccount'),
  row('js/dot3q.js','./v2/story_content.js','!v2Enabled','async function prepareV2Story'),
  row('js/dot3q.js','./v2/solo/origin.js','!v2Enabled','async function prepareV2Story'),
  row('js/dot3q.js','./v2/origin.js','!v2Enabled','async function prepareV2Story'),
  row('js/dot3q.js','./v2/story_book.js','v2Enabled','async function openStory'),
  row('js/dot3q.js','./v2/story_book.js','v2Enabled','async function openBook',1),
  row('js/dot3q.js','./v2/origin.js','v2Enabled','if (v2Enabled) (async',1),
  row('js/club_app.js','./v2/cups_tab.js','!cupsEnabled','function renderCups'),
]);
export const OFF_GRAPH_ALLOWED_EDITS=Object.freeze(['js/v2/registry.js','js/shared/v2/shop_sim.js']);

// Node 24 already embeds Acorn for its own JavaScript tooling. Use that parser
// in memory; no dependency install, vendored copy, eval of project code or
// regex-based import discovery. Refuse an unsupported Node runtime explicitly.
const nativeParser=process.binding('natives')['internal/deps/acorn/acorn/dist/acorn'];
if(!nativeParser)throw Error('i1_qa_parser_unavailable:Node_builtin_acorn');
const parserModule={exports:{}};
new Function('exports','module',nativeParser)(parserModule.exports,parserModule);
const parser=parserModule.exports;
const edgeNodes=new WeakMap();
export function moduleEdges(source){
  const ast=parser.parse(source,{ecmaVersion:'latest',sourceType:'module',allowAwaitOutsideFunction:true});
  const edges=[];
  function visit(node,ancestors=[]){
    if(!node||typeof node!=='object')return;
    let edge;
    if(node.type==='ImportExpression'){
      const arg=node.source,literal=arg.type==='Literal'&&typeof arg.value==='string'||arg.type==='TemplateLiteral'&&arg.expressions.length===0;
      const url=arg.type==='MemberExpression'&&!arg.computed&&arg.property.name==='href'&&arg.object.type==='NewExpression'&&
        arg.object.callee.name==='URL'&&arg.object.arguments[0]?.type==='Literal'&&typeof arg.object.arguments[0].value==='string'&&
        source.slice(arg.object.arguments[1]?.start,arg.object.arguments[1]?.end)==='import.meta.url'?arg.object.arguments[0].value:null;
      edge={kind:literal?'dynamic':url?'computed':'unknown',specifier:literal?(arg.value??arg.quasis[0].value.cooked):url,
        expression:source.slice(arg.start,arg.end),at:node.start,end:node.end};
    }else if(['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(node.type)&&node.source){
      edge={kind:'static',specifier:node.source.value,at:node.start,end:node.end};
    }
    if(edge){edges.push(edge);edgeNodes.set(edge,{node,ancestors});}
    for(const [key,value]of Object.entries(node)){
      if(key==='parent')continue;
      if(Array.isArray(value)){for(const child of value)if(child?.type)visit(child,[...ancestors,node]);}
      else if(value?.type)visit(value,[...ancestors,node]);
    }
  }
  visit(ast);return edges.sort((a,b)=>a.at-b.at);
}
const compact=s=>s.replace(/\s+/g,'');
function guardProof(source,edge,rule){
  const owner=source.lastIndexOf(rule.owner,edge.at);
  if(owner<0)return {ok:false,reason:'owner_missing'};
  const {ancestors}=edgeNodes.get(edge),guard=compact(rule.guard);
  const nearestFunction=[...ancestors].reverse().find(node=>/Function/.test(node.type));
  for(const node of ancestors){
    if(node.type==='IfStatement'){
      const expression=compact(source.slice(node.test.start,node.test.end));
      if(expression===guard||(guard==='v2Enabled'&&expression.startsWith('v2Enabled&&'))){
        const branch=rule.file==='js/npc80/index.js'?node.alternate:node.consequent;
        if(branch&&branch.start<=edge.at&&edge.end<=branch.end)return {ok:true,reason:'enclosing_conditional'};
      }
    }
    const block=node.type==='BlockStatement'?node:/Function/.test(node.type)&&node.body?.type==='BlockStatement'?node.body:null;
    if(block&&(!nearestFunction||block.start>=nearestFunction.body.start)){
      for(const statement of block.body){
        if(statement.start>=edge.at)break;
        if(statement.type!=='IfStatement'||compact(source.slice(statement.test.start,statement.test.end))!==guard)continue;
        const body=statement.consequent;
        if(body.type==='ReturnStatement'||body.type==='BlockStatement'&&body.body.at(-1)?.type==='ReturnStatement')return {ok:true,reason:'preceding_early_return_in_function'};
      }
    }
  }
  return {ok:false,reason:rule.file==='js/home.js'&&rule.occurrence===0?
    'clientV2_has_gated_callers_but_no_guard_in_same_function':'guard_does_not_dominate_import'};
}
function allJS(root){
  const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
    if(e.name==='node_modules'||e.name==='.git')return [];
    const file=path.join(dir,e.name);return e.isDirectory()?walk(file):e.isFile()&&/\.m?js$/.test(e.name)?[path.relative(root,file).split(path.sep).join('/')]:[];
  });return walk(root);
}
export function verifyGatedEdges(root=repo,{readFile=file=>fs.readFileSync(path.join(root,file),'utf8')}={}){
  return V2_GATED_EDGES.map(rule=>{
    let source;try{source=readFile(rule.file);}catch{return {...rule,ok:false,reason:'file_missing'};}
    const matches=moduleEdges(source).filter(e=>e.kind==='dynamic'&&e.specifier===rule.specifier),edge=matches[rule.occurrence];
    if(!edge)return {...rule,ok:false,reason:'import_missing'};
    return {...rule,...guardProof(source,edge,rule),at:edge.at};
  });
}
function importMap(html){
  const raw=/<script\b[^>]*type=["']importmap["'][^>]*>([\s\S]*?)<\/script>/i.exec(html)?.[1];
  return raw?JSON.parse(raw).imports??{}:{};
}

/** Conservative default graph. Unknown imports make ALL possible local JS
 * reachable. This intentionally fails closed instead of declaring an opaque
 * computed import inert because its known sibling edge has a V2 guard. */
export function offGraph(root=repo,options={}){
  root=path.resolve(root);
  const read=options.readFile??(file=>fs.readFileSync(path.join(root,file),'utf8'));
  const html=read('index.html'),imports=importMap(html),proofs=verifyGatedEdges(root,{readFile:read});
  const proofsByKey=new Map(proofs.filter(p=>p.ok).map(p=>[p.file+':'+p.at,p]));
  const files=new Set(['index.html']),queued=new Set(),edges=[],unknown=[],missing=[],queue=[];
  const enqueue=file=>{files.add(file);if(!queued.has(file)){queued.add(file);queue.push(file);}};
  const resolve=(from,specifier)=>{
    let spec=specifier;
    if(!spec.startsWith('.')&&!spec.startsWith('/')){
      const prefix=Object.keys(imports).filter(k=>k===spec||k.endsWith('/')&&spec.startsWith(k)).sort((a,b)=>b.length-a.length)[0];
      if(!prefix)return null;spec=imports[prefix]+spec.slice(prefix.length);from='index.html';
    }
    if(/^(?:https?:|data:|node:)/.test(spec))return null;
    const result=path.posix.normalize(spec.startsWith('/')?spec.slice(1):path.posix.join(path.posix.dirname(from),spec)).split(/[?#]/)[0];
    return result.startsWith('../')?null:result;
  };
  for(const match of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)){const spec=match[1];const file=resolve('index.html',spec.startsWith('.')||spec.startsWith('/')?spec:'./'+spec);if(file)enqueue(file);}
  // Inline module imports are part of the same entry, too.
  for(const match of html.matchAll(/<script\b[^>]*type=["']module["'][^>]*>([\s\S]*?)<\/script>/gi))for(const edge of moduleEdges(match[1])){
    const file=edge.specifier&&resolve('index.html',edge.specifier);if(file)enqueue(file);
  }
  let candidates;
  while(queue.length){
    const file=queue.shift();if(!/\.m?js$/.test(file))continue;
    let source;try{source=read(file);}catch{missing.push(file);continue;}
    for(const edge of moduleEdges(source)){
      const proof=proofsByKey.get(file+':'+edge.at);
      if(proof){edges.push({...edge,file,gated:true,guard:proof.guard});continue;}
      if(edge.kind==='unknown'){
        unknown.push({file,expression:edge.expression,at:edge.at,reachable:true});
        candidates??=allJS(root);for(const target of candidates)files.add(target);
        edges.push({...edge,file,gated:false});continue;
      }
      const target=resolve(file,edge.specifier);edges.push({...edge,file,target,gated:false});if(target)enqueue(target);
    }
  }
  return Object.freeze({root,files:Object.freeze([...files].sort()),edges:Object.freeze(edges),gated:Object.freeze(proofs),
    unknown:Object.freeze(unknown),missing:Object.freeze(missing.sort()),has:file=>files.has(file),
    changedIntersection:changed=>changed.filter(file=>files.has(file)),
  });
}

export function checkOffIsolation(graph,changed,{allowed=OFF_GRAPH_ALLOWED_EDITS}={}){
  const offending=graph.changedIntersection(changed).filter(file=>!allowed.includes(file));
  return {ok:offending.length===0,offending,unknown:graph.unknown,unverifiedGuards:graph.gated.filter(row=>!row.ok)};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const graph=offGraph(process.argv[2]??repo);console.log(JSON.stringify(graph,null,2));
  if(graph.gated.some(row=>!row.ok)||graph.unknown.length)process.exitCode=1;
}
