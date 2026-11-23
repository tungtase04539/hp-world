import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire,isBuiltin} from 'node:module';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {FROZEN_COMPUTED_EDGES,V2_GATED_EDGES} from '../qa/i1_offgraph.mjs';
import {parse,walk} from '../gfx/patch_audit.mjs';

const requireQA=createRequire(new URL('../qa/package.json',import.meta.url));
const boot='js/v2/integration/boot.js';
const bootDir=path.posix.dirname(boot);
const packFile='content/v2/i1_pack.json';
const recordingRoot='https://i1.invalid/';
const resolveFrom=(file,spec)=>path.posix.resolve('/',path.posix.dirname(file),spec.replaceAll('\\','/')).slice(1);

/** Compile the two consumers against the supplied blob reader too. A checkout of a
 * different revision must never determine which JSON files the build requests. */
export async function buildI1Pack({readFile}){
  const esbuild=requireQA('esbuild');
  const {outputFiles}=await esbuild.build({
    stdin:{contents:`export {I1_PACK_SCHEMA,readI1Pack} from './js/v2/i1_pack.js';
      export {createI1Content} from './js/v2/integration/ports.js';
      export {prepareI1JobTables} from './js/v2/integration/jobs.js';`},
    bundle:true,format:'esm',platform:'node',write:false,logLevel:'silent',
    define:{'import.meta.url':JSON.stringify(recordingRoot+'js/v2/integration/ports.js')},
    plugins:[{name:'i1-commit-blobs',setup(build){
      build.onResolve({filter:/.*/},({path:spec,importer,kind})=>{
        if(isBuiltin(spec))return {path:spec,external:true};
        // URL revisions select distinct ESM instances, but Git and release
        // exports store the bytes at the path before the query or fragment.
        const suffix=spec.match(/[?#].*$/)?.[0]??'';
        spec=spec.slice(0,spec.length-suffix.length);
        let file;
        if(spec==='three')file='lib/three.module.js';
        else if(spec.startsWith('three/addons/'))file='lib/jsm/'+spec.slice('three/addons/'.length);
        else if(/^[./]/.test(spec))file=resolveFrom(importer,spec);
        else throw Error('i1_pack_unknown_import:'+spec);
        // An exported ports module can fetch its pack reader through the
        // browser bundle. Recording runs with pack:null and never calls it.
        if(file===bundleFile&&kind==='dynamic-import')return {path:recordingRoot+file,external:true};
        // Neither renderer participates in the two content consumers.
        if(file==='js/world.js'||file==='js/device.js')return {path:file,external:true,sideEffects:false};
        return {path:file,suffix,namespace:'commit',sideEffects:false};
      });
      build.onLoad({filter:/.*/,namespace:'commit'},async({path:file})=>({contents:await readFile(file),loader:file.endsWith('.json')?'json':'js'}));
    }}],
  });
  const runtime=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
  const files=new Map();
  const content=runtime.createI1Content({pack:null,fetch:async url=>{
    const file=url.href.slice(recordingRoot.length);
    if(!url.href.startsWith(recordingRoot))throw Error('i1_pack_record_url');
    const bytes=await readFile(file);
    files.set(file,JSON.parse(bytes));
    return new Response(bytes);
  }});
  const {tables,soContent}=await content.preflight();
  await runtime.prepareI1JobTables(tables,content,soContent);
  const paths=[...files.keys()].sort();
  const pack={schema:runtime.I1_PACK_SCHEMA,paths,files:Object.fromEntries(paths.map(file=>[file,files.get(file)]))};
  runtime.readI1Pack(pack);
  return pack;
}

const bundleFile=bootDir+'/boot.bundle.js';
const jsFile=file=>/\.m?js$/.test(file);
const graphFile=file=>jsFile(file)||file.endsWith('.html');
function exportedFiles(root){
  const walk=dir=>fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(row=>{
    if(row.name.startsWith('.')||['node_modules','tools','tests'].includes(row.name))return [];
    const file=path.posix.join(dir,row.name);
    return row.isDirectory()?walk(file):row.isFile()&&graphFile(file)&&file!==bundleFile?[file]:[];
  });
  return walk('');
}

const literal=node=>node?.type==='Literal'&&typeof node.value==='string'?node.value:
  node?.type==='TemplateLiteral'&&!node.expressions.length?node.quasis[0].value.cooked:null;
function prefix(node){
  if(node?.type==='BinaryExpression'&&node.operator==='+')return prefix(node.left);
  if(node?.type==='TemplateLiteral')return node.quasis[0].value.cooked;
  return literal(node);
}
const metaUrl=node=>node?.type==='MemberExpression'&&node.object.type==='MetaProperty'&&
  node.object.meta.name==='import'&&node.property.name==='url';
const newUrl=node=>node?.type==='NewExpression'&&node.callee.name==='URL'&&metaUrl(node.arguments[1]);
function moduleInfo(file,source,dynamicTargets){
  const edges=[],workers=[],importUrls=new Set();
  let movable=true,opaqueDynamic=false;
  function visit(node,parent){
    if(!node?.type)return;
    if(node.type==='ImportExpression'){
      const arg=node.source,viaUrl=arg.type==='MemberExpression'&&!arg.computed&&arg.property.name==='href'&&newUrl(arg.object);
      const simple=!node.options;
      if(viaUrl)importUrls.add(arg.object);
      const spec=literal(viaUrl?arg.object.arguments[0]:arg);
      if(spec!==null)edges.push({spec,dynamic:true,url:viaUrl,relativeUrl:viaUrl,rewritable:simple,start:node.start,end:node.end});
      else{
        const target=viaUrl?arg.object.arguments[0]:arg;
        const alternatives=target.type==='ConditionalExpression'?[literal(target.consequent),literal(target.alternate)]:[];
        if(alternatives.length&&alternatives.every(s=>s!==null)){
          for(const spec of alternatives)edges.push({spec,dynamic:true,url:true,relativeUrl:viaUrl,rewritable:simple,start:node.start,end:node.end,choice:target});
        }else{
          const expr=source.slice(arg.start,arg.end),targets=dynamicTargets(file,expr);
          const phone=file===phoneApps.file&&expr===phoneApps.expression&&targets===phoneApps.targets;
          if(!phone)opaqueDynamic=true;
          for(const filePath of targets)edges.push({spec:'/'+filePath,dynamic:true,url:true,rewritable:phone,phone,start:node.start,end:node.end});
        }
        movable=false;
      }
    }else if(['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(node.type)&&node.source){
      edges.push({spec:node.source.value});
    }else if(metaUrl(node)){
      const rel=newUrl(parent)?prefix(parent.arguments[0]):null;
      // The literal prefix must resolve to the same directory before any
      // substitution. A naked import.meta.url identifies the original file.
      if(rel===null||!rel||resolveFrom(file,rel)!==resolveFrom(boot,rel))movable=false;
    }else if(newUrl(node)){
      const spec=literal(node.arguments[0]);
      if(!importUrls.has(node)&&spec&&jsFile(spec.split(/[?#]/)[0]))workers.push(spec);
    }else if(node.type==='NewExpression'&&['Worker','SharedWorker'].includes(node.callee.name)){
      const spec=literal(node.arguments[0]);if(spec)workers.push(spec);
    }
  }
  walk(parse(source),visit);return {edges,workers,movable,opaqueDynamic};
}

// Every caller of an entry uses the same lazy ESM namespace. The normal
// page, worker and import-map roots still own their static dependencies.
const phoneApps=FROZEN_COMPUTED_EDGES.find(row=>row.file==='js/phone/apps.js');
// The club and notebook open these modules on demand. Bundling their entry
// points would hoist their static JSON imports into the V2 boot module.
const onDemandPanes=new Set(['js/v2/cups_tab.js','js/v2/story_book.js']);
const gatedEntries=V2_GATED_EDGES.map(row=>resolveFrom(row.file,row.specifier)).filter(file=>!onDemandPanes.has(file));
const clientEntries=[...new Set([...gatedEntries,...phoneApps.targets,'js/v2/phone/lifecycle.js','js/ui/photo4.js','js/v2/i1_pack.js'])];
function relativeModule(from,to){
  const rel=path.posix.relative(path.posix.dirname(from),to);
  return rel.startsWith('.')?rel:'./'+rel;
}
function replaceRanges(source,edits){
  for(const {start,end,text} of edits.sort((a,b)=>b.start-a.start))source=source.slice(0,start)+text+source.slice(end);
  return source;
}

function releaseGraph(files,read,extra,entries){
  const docs=new Set(files),graph=new Map(),roots=new Set(extra),maps={},digests=new Map();
  const dynamicTargets=(file,expression)=>{
    const row=FROZEN_COMPUTED_EDGES.find(r=>r.file===file&&r.expression===expression);
    if(row&&Object.entries(row.pins).every(([p,sha])=>{
      if(!digests.has(p))digests.set(p,createHash('sha256').update(read(p)).digest('hex'));
      return digests.get(p)===sha;
    }))return row.targets;
    // An opaque expression can also name boot itself. Preserve one instance
    // for every possible local target when a finite set cannot be proved.
    return files.filter(jsFile);
  };
  for(const file of files.filter(p=>p.endsWith('.html'))){
    roots.add(file);const info={edges:[],workers:[],movable:false};
    for(const script of read(file).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){
      const attrs=script[1],type=/\btype\s*=\s*["']?([\w/-]+)/i.exec(attrs)?.[1]?.toLowerCase();
      if(type==='importmap'){Object.assign(maps,JSON.parse(script[2]).imports);continue;}
      const src=/\bsrc\s*=\s*(["'])(.*?)\1/i.exec(attrs)?.[2];
      if(src)info.edges.push({spec:/^(?:[./]|\w+:)/.test(src)?src:'./'+src});
      if(!src&&type==='module'){
        const inline=moduleInfo(file,script[2],dynamicTargets);
        info.edges.push(...inline.edges);info.workers.push(...inline.workers);
      }
    }
    graph.set(file,info);
  }
  function resolve(file,spec){
    if(/^(?:\w+:|\/\/|#)/.test(spec))return null;
    if(!/^[./]/.test(spec)){
      const key=Object.keys(maps).filter(k=>k===spec||k.endsWith('/')&&spec.startsWith(k)).sort((a,b)=>b.length-a.length)[0];
      if(!key)return null;
      spec=maps[key]+spec.slice(key.length);file='index.html';
      if(/^\w+:/.test(spec))return null;
    }
    const target=resolveFrom(file,spec.split(/[?#]/)[0]);
    return target===bundleFile?boot:target;
  }
  for(const file of files.filter(jsFile)){
    const info=moduleInfo(file,read(file),dynamicTargets);graph.set(file,info);
    if(file==='js/main.js'||file==='sw.js'||/(?:^|[/_])worker\.m?js$/.test(file))roots.add(file);
  }
  for(const [file,info]of graph){
    for(const spec of info.workers){const target=resolve(file,spec);if(target)roots.add(target);}
    for(const edge of info.edges){
      const spec=edge.relativeUrl&&!/^(?:[./#]|\w+:)/.test(edge.spec)?'./'+edge.spec:edge.spec;
      edge.target=resolve(file,spec);
    }
  }
  function closure(seeds,cutEntry=false){
    const seen=new Set(seeds);
    for(const file of seen)for(const edge of graph.get(file)?.edges??[]){
      if(!edge.target)continue;
      if(cutEntry&&edge.dynamic&&jsFile(file)){
        if(file==='js/v2/registry.js'&&edge.target===boot)continue;
        if(entries.has(edge.target)&&edge.rewritable&&!/[?#]/.test(edge.spec))continue;
      }
      seen.add(edge.target);
    }
    return seen;
  }
  const throughBoot=closure([boot,...entries]);
  for(const [file,info]of graph){
    if(throughBoot.has(file)&&(info.opaqueDynamic||!info.movable&&!entries.size))roots.add(file);
    for(const edge of info.edges)if(edge.target&&(
      edge.url&&!(entries.size&&edge.rewritable)||/[?#]/.test(edge.spec)||
      edge.dynamic&&!throughBoot.has(file)&&!(entries.has(edge.target)&&edge.rewritable)&&!(file==='js/v2/registry.js'&&edge.target===boot)
    ))roots.add(edge.target);
  }
  const shared=closure(roots,true);
  const exclusive=new Set([...throughBoot].filter(file=>docs.has(file)&&jsFile(file)&&!shared.has(file)));
  return {resolve,exclusive,graph};
}

/** root is an isolated release export. A Git checkout is read at HEAD through
 * blobs too, including when the caller has unrelated uncommitted edits. */
export async function bundleI1Boot({root,outFile,externals=[],entries=[]}){
  root=path.resolve(root);
  const gitRoot=fs.existsSync(path.join(root,'.git'));
  const git=args=>execFileSync('git',['-C',root,...args],{encoding:'utf8',maxBuffer:64*1024*1024});
  const sha=gitRoot?git(['rev-parse','HEAD']).trim():null;
  const sources=new Map();
  const read=file=>{
    if(!sources.has(file))sources.set(file,gitRoot?git(['show',sha+':'+file]):fs.readFileSync(path.join(root,file),'utf8'));
    return sources.get(file);
  };
  let files;
  if(gitRoot){
    const blobs=git(['ls-tree','-r','-z',sha]).split('\0')
      .filter(row=>/^100\d{3} blob /.test(row)).map(row=>row.slice(row.indexOf('\t')+1));
    const manifest='tools/pages_manifest.json';
    files=blobs.filter(graphFile);
    if(blobs.includes(manifest)){
      const {compileRules,selectFiles}=await import('../build_pages.mjs');
      files=selectFiles(files,compileRules(JSON.parse(read(manifest)))).files;
    }
  }else files=exportedFiles(root);
  const entrySet=new Set(entries.filter(file=>files.includes(file)));
  const {resolve,exclusive,graph}=releaseGraph(files,read,externals,entrySet);
  const loaders=new Map([...entrySet].filter(file=>exclusive.has(file)&&file!==boot).sort()
    .map((file,i)=>[file,'load'+i]));
  const external=new Set();
  // Photo4 also serves the legacy camera. Resolve once per document so an
  // OFF camera click stays small and a later I1 job can reuse that instance.
  const photo='js/ui/photo4.js',flag='js/v2/flag.js';
  const shareCamera=loaders.has(photo)&&graph.has(flag)&&!exclusive.has(flag);
  const redirects=file=>loaders.has(file)||entrySet.has(boot)&&exclusive.has(boot)&&file===boot;
  function importAt(file,edge,inside){
    const target=edge.target;
    if(shareCamera&&target===photo){
      return `import(${JSON.stringify(relativeModule(file,flag))}).then(m=>m.loadI1Photo(${inside}))`;
    }
    if(!inside&&redirects(target)&&!/[?#]/.test(edge.spec)){
      const load=`import(${JSON.stringify(relativeModule(file,bundleFile))})`;
      return target===boot?load:load+'.then(m=>m.'+loaders.get(target)+'())';
    }
    const spec=target?relativeModule(file,target)+(edge.spec.match(/[?#].*$/)?.[0]??''):edge.spec;
    return `import(${JSON.stringify(spec)})`;
  }
  function moduleSource(file,inside){
    const source=read(file),edits=[],handled=new Set(),info=graph.get(file);
    for(const edge of info.edges){
      if(!edge.rewritable||!edge.target||handled.has(edge.start)||/[?#]/.test(edge.spec))continue;
      if(edge.phone||edge.choice){
        const options=info.edges.filter(e=>e.start===edge.start);
        if(!inside&&!options.some(e=>redirects(e.target)))continue;
        const text=edge.phone
          ? `({${options.map(e=>JSON.stringify(e.target)+':()=>'+importAt(file,e,inside)).join(',')}})[app.module]()`
          : `(${source.slice(edge.choice.test.start,edge.choice.test.end)}?${importAt(file,options[0],inside)}:${importAt(file,options[1],inside)})`;
        edits.push({...edge,text});
      }else if((inside&&edge.url&&entrySet.size)||(inside&&shareCamera&&edge.target===photo)||
               (!inside&&redirects(edge.target)&&resolveFrom(file,edge.spec)!==bundleFile)){
        edits.push({...edge,text:importAt(file,edge,inside)});
      }else continue;
      handled.add(edge.start);
    }
    if(inside&&entrySet.size&&source.includes('import.meta')){
      // Preserve the original base for data, CSS, sprites and worker URLs,
      // including unknown suffixes and deployments below a subdirectory.
      walk(parse(source),node=>{
        if(metaUrl(node)&&!edits.some(e=>e.start<=node.start&&e.end>=node.end))
          edits.push({start:node.start,end:node.end,text:`new URL(${JSON.stringify(relativeModule(bundleFile,file))},import.meta.url).href`});
      });
    }
    return replaceRanges(source,edits);
  }
  const wrapper=[
    `export * from ${JSON.stringify('/'+boot)};`,
    ...[...loaders].map(([file,name])=>`export const ${name}=()=>import(${JSON.stringify('/'+file)});`),
  ].join('\n');
  const transformed={};
  const {outputFiles,metafile}=await requireQA('esbuild').build({
    stdin:{contents:wrapper},bundle:true,write:false,metafile:true,format:'esm',platform:'browser',target:'esnext',charset:'utf8',logLevel:'silent',
    plugins:[{name:'i1-original-urls',setup(build){
      build.onResolve({filter:/.*/},args=>{
        const target=resolve(args.importer,args.path);
        if(!target)return {path:args.path,external:true};
        if(exclusive.has(target))return {path:target,namespace:'i1'};
        external.add(target);
        return {path:relativeModule(bundleFile,target)+(args.path.match(/[?#].*$/)?.[0]??''),external:true};
      });
      build.onLoad({filter:/.*/,namespace:'i1'},({path:file})=>{
        const contents=moduleSource(file,true);
        if(contents!==read(file))transformed[file]=contents;
        return {contents,loader:'js'};
      });
    }}],
  });
  const inputs=Object.keys(metafile.inputs).filter(p=>p.startsWith('i1:')).map(p=>p.slice(3)).sort();
  // esbuild leaves native URL imports and worker constructors in the output.
  for(const file of inputs){
    const info=graph.get(file);
    for(const edge of info.edges)if(edge.url&&edge.target&&!(entrySet.size&&edge.rewritable))external.add(edge.target);
    for(const spec of info.workers){const target=resolve(file,spec);if(target)external.add(target);}
  }
  for(const file of external){
    if(gitRoot)git(['cat-file','-e',sha+':'+file]);else fs.accessSync(path.join(root,file));
  }
  if(inputs.some(file=>!exclusive.has(file)||external.has(file)))throw Error('i1_bundle_shared_input');
  fs.mkdirSync(path.dirname(outFile),{recursive:true});fs.writeFileSync(outFile,outputFiles[0].contents);
  const meta={exclusive:inputs,externals:[...external].sort()};
  if(entrySet.size){
    // Build-only provenance. Pages verifies these bytes against the inputs it
    // checked under their original paths before accepting the generated ESM.
    const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
    meta.sources=Object.fromEntries(inputs.map(file=>[file,sha(read(file))]));
    if(Object.keys(metafile.inputs).some(file=>file!=='<stdin>'&&!file.startsWith('i1:')))throw Error('i1_unknown_compiler_input');
    // Include the generated entry and every changed compiler input so the
    // source checker also sees code introduced by URL and import rewriting.
    meta.compilerEdits={...transformed,[bundleFile]:wrapper};
    meta.compilerHashes=Object.fromEntries(Object.entries(meta.compilerEdits).map(([p,src])=>[p,sha(src)]));
    meta.outputHash=sha(outputFiles[0].contents);
    meta.rewrites={};
    for(const file of files.filter(jsFile)){
      if(exclusive.has(file))continue;
      let rewritten=moduleSource(file,false);
      if(shareCamera&&file===flag){
        rewritten+=`
let i1PhotoModule;
export function loadI1Photo(fromV2){
  return i1PhotoModule??=(fromV2||v2Requested()
    ? import(${JSON.stringify(relativeModule(flag,bundleFile))}).then(m=>m.${loaders.get(photo)}())
    : import(${JSON.stringify(relativeModule(flag,photo))})
  ).catch(error=>{i1PhotoModule=undefined;throw error;});
}
`;
      }
      if(rewritten!==read(file)){
        meta.rewrites[file]=rewritten;
      }
    }
  }
  return meta;
}

async function main(args){
  const option=name=>{const i=args.indexOf(name);return i<0?null:args[i+1];};
  const root=option('--release')??option('--check');
  const output=option('--out');
  if(!root&&!output)throw Error('usage: i1_pack.mjs --check <export> | --out <file>');
  const repo=root?path.resolve(root):fileURLToPath(new URL('../../',import.meta.url));
  const fromGit=!root||fs.existsSync(path.join(repo,'.git'));
  const sha=fromGit?execFileSync('git',['-C',repo,'rev-parse','HEAD'],{encoding:'utf8'}).trim():null;
  const readFile=file=>sha?execFileSync('git',['-C',repo,'show',sha+':'+file],{maxBuffer:32*1024*1024}):fs.readFileSync(path.join(repo,file));
  const pack=await buildI1Pack({readFile});
  const bytes=JSON.stringify(pack)+'\n';
  if(option('--release')){
    fs.writeFileSync(path.join(root,packFile),bytes);
    // NPCM has its own opt-in asset manifest and is never started by V2 boot.
    const {rewrites,compilerEdits,...graph}=await bundleI1Boot({root,outFile:path.join(root,bundleFile),entries:clientEntries,
      externals:['js/npc80/npcm_bridge.js']});
    fs.writeFileSync(path.join(root,'i1-compiler-edits.json'),JSON.stringify(compilerEdits));
    graph.callers=Object.keys(rewrites).sort();
    for(const file of graph.callers)fs.writeFileSync(path.join(root,file),rewrites[file]);
    fs.writeFileSync(path.join(root,'i1-graph.json'),JSON.stringify(graph));
  }else if(root&&fs.existsSync(path.join(root,packFile))&&fs.readFileSync(path.join(root,packFile),'utf8')!==bytes){
    throw Error('i1_pack_mismatch');
  }
  if(output)fs.writeFileSync(output,bytes);
  console.log(JSON.stringify({paths:pack.paths.length,bytes:Buffer.byteLength(bytes)}));
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)await main(process.argv.slice(2));
