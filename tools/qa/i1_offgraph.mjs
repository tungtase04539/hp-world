import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const repo=fileURLToPath(new URL('../../',import.meta.url));
const row=(file,specifier,guard,owner,occurrence=0)=>Object.freeze({file,specifier,guard,owner,occurrence});
// Exact edges only. An unverified row is reported AND remains reachable.
export const V2_GATED_EDGES=Object.freeze([
  row('js/main.js','./v2/registry.js',"v2Requested(location.search)",'if (v2Requested'),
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

// Reviewed finite exceptions, frozen against source AND source-of-target changes.
// A changed hash/expression falls back to the unknown/all-JS rule, never a guess.
const pins=Object.freeze({
  'js/phone/apps.js':'108af0ff701bd6ea88769324a11249621621ee6d318c8a2e155ed3cf559e8aed',
  'js/phone/v2_apps.js':'95bcd8a8b4df912eeb09f26d0904f473d173124f2e9fbcb6f32fbf1cbfa9d3b9',
  'js/lm/index.js':'6b15df7dbc710c614c970656b5bba6eb33ce2539d3359305bb5dab3f9ba6fac1',
  // INTEG2 (owner 19/11: campus shell integrity fixes): only the thptnq LM_BUDGETS row changed, 25000/9000/6 -> 32738/12709/8
  // (98a5c744... -> 41de1985...; exact undo in tests/cvhflag1_oracles.mjs); LM_MODULES and the computed import targets are unchanged.
  // NQEND1: only the campus cap row + provenance comment; exact beforeNQEND1 undo restores 41de1985 above.
  // NQROOMS2: campus cap row only; beforeNQROOMS2 restores the e799efeb base above.
  'js/lm/registry.js':'e95b94b6f860df0a9d2a2e12d28c6a9a17e8cd79dd44036ce7ca6f2c7a10241b',
  // hotfix phone-D 18/11: iOS T1 texture cap (capPacketTextures) added; computed import targets unchanged.
  'js/lm/idle_build.js':'e2b3a5ae73a629fa93852d25afe07ff6e18756118d085c458eeb154cf5c119b7',
});
const landmarks=Object.freeze(['baotang','dennghe','dentamky','dinhhk','lechan','quanhoa','thptnq','trienlam',
  'nhatho','buudien','ga','chuahang','nhnn','nhahat','ubnd','rap78','thcsnq','thcstp','bvviettiep','svd_lachtray','nhaken','hoanbien','viettiep','cvhkhu','gear_kiosk','_dummy','_dummy2'].map(name=>'js/lm/'+name+'.js'));
const exception=(file,expression,targets,dependencies,guard=null)=>Object.freeze({file,expression,
  targets:Object.freeze(targets),pins:Object.freeze(Object.fromEntries([file,...dependencies].map(p=>[p,pins[p]]))),guard});
export const FROZEN_COMPUTED_EDGES=Object.freeze([
  exception('js/phone/apps.js',"new URL('../../'+app.module,import.meta.url).href",
    ['jobs4','shop4','fleet','house','so','album','rep','origin','npc_contacts'].map(name=>'js/phone/'+name+'.js'),
    ['js/phone/v2_apps.js'],'!v2.getV2Enabled()'),
  exception('js/lm/index.js',"'./' + file",[...landmarks],['js/lm/registry.js']),
  exception('js/lm/idle_build.js','await moduleURL(new URL(relative,import.meta.url).href)',
    [...landmarks,'js/lm/index.js','js/lm/kit.js','js/terrain.js'],['js/lm/index.js','js/lm/registry.js']),
  exception('js/lm/idle_build.js',"new URL('../lib/three.module.js',base)",['lib/three.module.js'],[]),
]);

// Node 24 already embeds Acorn for its own JavaScript tooling. Use that parser
// in memory; no dependency install, vendored copy, eval of project code or
// regex-based import discovery. Refuse an unsupported Node runtime explicitly.
if(process.versions.node.split('.')[0]!=='24')throw Error(`i1_offgraph requires Node 24 (builtin Acorn); found ${process.version}`);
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
    if(edge){edges.push(edge);edgeNodes.set(edge,{node,ancestors,ast});}
    for(const [key,value]of Object.entries(node)){
      if(key==='parent')continue;
      if(Array.isArray(value)){for(const child of value)if(child?.type)visit(child,[...ancestors,node]);}
      else if(value?.type)visit(value,[...ancestors,node]);
    }
  }
  visit(ast);return edges.sort((a,b)=>a.at-b.at);
}
const compact=s=>s.replace(/\s+/g,'');
function guardProof(source,edge,rule,helper=true){
  const owner=source.lastIndexOf(rule.owner,edge.at);
  if(owner<0)return {ok:false,reason:'owner_missing'};
  const {ancestors,ast}=edgeNodes.get(edge),guard=compact(rule.guard);
  const functions=ancestors.filter(node=>/Function/.test(node.type));
  // A synchronous call of an async IIFE cannot escape its caller's guard.
  // An arbitrary nested callback can escape, and must still fail closed.
  const boundary=[...functions].reverse().find(node=>{
    const parent=ancestors[ancestors.indexOf(node)-1];
    return parent?.type!=='CallExpression'||parent.callee!==node;
  });
  for(const node of ancestors){
    if(boundary&&node.start<boundary.body.start)continue;
    if(node.type==='IfStatement'){
      const expression=compact(source.slice(node.test.start,node.test.end));
      if(expression===guard||(guard==='v2Enabled'&&expression.startsWith('v2Enabled&&'))){
        const branch=rule.file==='js/npc80/index.js'||guard.startsWith('!')?node.alternate:node.consequent;
        if(branch&&branch.start<=edge.at&&edge.end<=branch.end)return {ok:true,reason:'enclosing_conditional'};
      }
    }
    const block=node.type==='BlockStatement'?node:/Function/.test(node.type)&&node.body?.type==='BlockStatement'?node.body:null;
    if(block){
      for(const statement of block.body){
        if(statement.start>=edge.at)break;
        if(statement.end>edge.at)continue;
        if(statement.type!=='IfStatement')continue;
        const earlyGuard=guard==='v2()'?'!v2()':guard==='v2Enabled'?'!v2Enabled':guard;
        const deny=test=>compact(source.slice(test.start,test.end))===earlyGuard||
          rule.file==='js/home.js'&&(compact(source.slice(test.start,test.end))==='!v2()'||
            test.type==='LogicalExpression'&&test.operator==='||'&&(deny(test.left)||deny(test.right)));
        if(!deny(statement.test))continue;
        const body=statement.consequent;
        if(body.type==='ReturnStatement'||body.type==='BlockStatement'&&body.body.at(-1)?.type==='ReturnStatement')return {ok:true,reason:'preceding_early_return_in_function'};
      }
    }
  }
  if(helper&&rule.file==='js/home.js'&&rule.occurrence===0&&boundary?.id?.name==='clientV2'){
    const refs=[];
    const visit=(node,parents=[])=>{
      if(!node?.type)return;
      if(node.type==='Identifier'&&node.name==='clientV2'&&node!==boundary.id){
        const parent=parents.at(-1);
        if(parent?.type!=='CallExpression'||parent.callee!==node){refs.push(false);return;}
        const call={at:parent.start,end:parent.end};
        edgeNodes.set(call,{ancestors:parents.slice(0,-1),ast});
        refs.push(guardProof(source,call,{...rule,owner:'export function initHome'},false).ok);
      }
      for(const value of Object.values(node))if(Array.isArray(value))value.forEach(child=>visit(child,[...parents,node]));else if(value?.type)visit(value,[...parents,node]);
    };
    visit(ast);
    if(refs.length&&refs.every(Boolean))return {ok:true,reason:'local_helper_all_references_are_guarded_calls',callers:refs.length};
  }
  return {ok:false,reason:'guard_does_not_dominate_import'};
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
  const files=new Set(['index.html']),queued=new Set(),edges=[],unknown=[],frozen=[],missing=[],queue=[];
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
        const rule=FROZEN_COMPUTED_EDGES.find(row=>row.file===file&&row.expression===edge.expression);
        const pinned=rule&&Object.entries(rule.pins).every(([p,hash])=>{
          try{return createHash('sha256').update(read(p)).digest('hex')===hash;}catch{return false;}
        });
        if(pinned){
          const proof=rule.guard?guardProof(source,edge,{...rule,owner:'export function installPhoneApps'}):null;
          if(!rule.guard||proof.ok){
            frozen.push({...rule,at:edge.at,gated:!!rule.guard,proof:proof?.reason??'finite_targets_source_pinned'});
            edges.push({...edge,file,targets:rule.targets,gated:!!rule.guard,frozen:true});
            if(!rule.guard)for(const target of rule.targets)enqueue(target);
            continue;
          }
        }
        unknown.push({file,expression:edge.expression,at:edge.at,reachable:true});
        candidates??=allJS(root);for(const target of candidates)files.add(target);
        edges.push({...edge,file,gated:false});continue;
      }
      const target=resolve(file,edge.specifier);edges.push({...edge,file,target,gated:false});if(target)enqueue(target);
    }
  }
  return Object.freeze({root,files:Object.freeze([...files].sort()),edges:Object.freeze(edges),gated:Object.freeze(proofs),
    unknown:Object.freeze(unknown),frozen:Object.freeze(frozen),missing:Object.freeze(missing.sort()),has:file=>files.has(file),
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
