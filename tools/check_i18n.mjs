import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dictionaries, t as globalT, tf as globalTf } from '../js/i18n.js';
import { COPY } from '../js/demo_content.js';
import { VI, EN } from '../js/i18n_dot3q.js';

export function checkPair(vi, en, prefix = '') {
  const errors = [];
  if(!vi||!en||typeof vi!=='object'||typeof en!=='object'||Array.isArray(vi)!==Array.isArray(en))return [`${prefix||'catalogue'}: invalid paired catalogue`];
  for (const key of new Set([...Object.keys(vi), ...Object.keys(en)])) {
    const a = vi[key], b = en[key], name = prefix + key;
    if (a === undefined || b === undefined) { errors.push(`${name}: missing language`); continue; }
    if (a && typeof a === 'object') { errors.push(...checkPair(a, b, name + '.')); continue; }
    for (const [language, value] of [['vi', a], ['en', b]]) {
      if (typeof value !== 'string' || !value.trim()) errors.push(`${name}/${language}: empty`);
      // A legitimate sentence-final question mark is fine; damaged letters inside words are not.
      if (/\uFFFD|[\p{L}]\?[\p{L}]|\?{2,}/u.test(value)) errors.push(`${name}/${language}: damaged Unicode`);
    }
    const slots = s => [...String(s).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
    if (slots(a) !== slots(b)) errors.push(`${name}: mismatched placeholders`);
  }
  return errors;
}
// A small data-only lexer: source is never evaluated or imported by this check.
function tokens(source) {
  const out=[];let at=0;
  const push=(value,type='punct',start=at)=>out.push({value,type,start});
  const quoted=(quote)=>{
    let value='';at++;
    while(at<source.length){const c=source[at++];if(c===quote)return value;
      if(c!=='\\'){value+=c;continue;}
      const e=source[at++],simple={n:'\n',r:'\r',t:'\t',b:'\b',f:'\f',v:'\v','0':'\0'};
      if(e==='u'||e==='x'){const count=e==='x'?2:4,raw=source.slice(at,at+count);if(new RegExp(`^[0-9a-f]{${count}}$`,'i').test(raw)){value+=String.fromCharCode(parseInt(raw,16));at+=count;}else value+='\uFFFD';}
      else if(e!=='\n'&&e!=='\r')value+=simple[e]??e;
    }return value;
  };
  const scan=(templateExpression=false)=>{
    let depth=0;
    while(at<source.length){
      const c=source[at],next=source[at+1],start=at;
      if(/\s/.test(c)){at++;continue;}
      if(c==='/'&&next==='/'){at=source.indexOf('\n',at+2);if(at<0)at=source.length;continue;}
      if(c==='/'&&next==='*'){const end=source.indexOf('*/',at+2);at=end<0?source.length:end+2;continue;}
      if(c==='"'||c==="'"){push(quoted(c),'string',start);continue;}
      if(c==='`'){
        at++;let value='',dynamic=false;
        while(at<source.length&&source[at]!=='`'){
          if(source[at]==='\\'){value+=source[at+1]??'';at+=2;continue;}
          if(source[at]==='$'&&source[at+1]==='{'){dynamic=true;push(value,'template',start);value='';at+=2;push('(');scan(true);push(')');continue;}
          value+=source[at++];
        }at++;push(value,dynamic?'template':'string',start);continue;
      }
      if(templateExpression&&c==='}'&&depth===0){at++;return;}
      if(c==='{')depth++;if(c==='}')depth--;
      const word=source.slice(at).match(/^[\p{L}_$][\p{L}\p{N}_$]*/u);
      if(word){push(word[0],'id');at+=word[0].length;continue;}
      const number=source.slice(at).match(/^\d+(?:\.\d+)?/);if(number){push(number[0],'number');at+=number[0].length;continue;}
      if(c==='/'&&(!out.length||['=','(',':',',','[','!','return','=>',';','{'].includes(out.at(-1).value))){
        at++;let cls=false;while(at<source.length){const r=source[at++];if(r==='\\')at++;else if(r==='[')cls=true;else if(r===']')cls=false;else if(r==='/'&&!cls)break;}
        while(/[a-z]/i.test(source[at]??'')&&at<source.length)at++;push('/regexp/','regex',start);continue;
      }
      const op=['===','!==','...','=>','?.','??','&&','||','==','!=','++','--','+=','-=','**','<=','>='].find(v=>source.startsWith(v,at));push(op??c);at+=(op??c).length;
    }
  };scan();return out;
}

function analyse(source) {
  const ts=tokens(source),pairs=new Map(),stack=[],scopes=[{start:0,end:ts.length,bindings:new Map(),fn:true}];
  for(let i=0;i<ts.length;i++){
    if(ts[i].type==='punct'&&['(','[','{'].includes(ts[i].value))stack.push(i);
    else if(ts[i].type==='punct'&&[')',']','}'].includes(ts[i].value)){const start=stack.pop();if(start!==undefined){pairs.set(start,i);pairs.set(i,start);if(ts[start].value==='{')scopes.push({start,end:i,bindings:new Map()});}}
  }
  const containing=i=>scopes.filter(s=>s.start<=i&&i<=s.end).sort((a,b)=>(a.end-a.start)-(b.end-b.start));
  const bind=(scope,name,data)=>{if(name)scope.bindings.set(name,{name,scope,...data});};
  const split=(a,b)=>{const spans=[];let start=a;for(let i=a;i<b;i++){if(ts[i].type==='punct'&&ts[i].value===','){spans.push([start,i]);start=i+1;}else if(pairs.has(i)&&['(','[','{'].includes(ts[i].value))i=pairs.get(i);}if(start<b)spans.push([start,b]);return spans;};
  const params=(scope,a,b,kind='parameter')=>{for(const [index,[start,end]]of split(a,b).entries())for(let i=start;i<end;i++)if(ts[i]?.type==='id'&&!['true','false','null','undefined'].includes(ts[i].value)&&ts[i+1]?.value!==':'&&ts[i-1]?.value!=='.')bind(scope,ts[i].value,{kind,index,property:ts[start].value==='{'?ts[i-1]?.value===':'?ts[i-2]?.value:ts[i].value:null});};
  const expressionEnd=start=>{let i=start;for(;i<ts.length;i++){const v=ts[i].value;if(ts[i].type==='punct'&&[',',';',')',']','}'].includes(v))break;if(pairs.has(i)&&['(','[','{'].includes(v))i=pairs.get(i);}return i;};
  for(let i=0;i<ts.length;i++){
    if(ts[i].type==='id'&&(ts[i].value==='function'||ts[i].value==='catch')){
      let a=i+1;while(a<ts.length&&ts[a].value!=='('&&a<i+5)a++;const b=pairs.get(a),body=b+1;
      const scope=scopes.find(s=>s.start===body);if(scope){scope.fn=ts[i].value==='function';params(scope,a+1,b);}
      if(ts[i].value==='function'&&ts[i+1]?.type==='id'){
        const previous=ts[i-(ts[i-1]?.value==='async'?2:1)];
        const declaration=!previous||[';','{','}','export','default'].includes(previous.value);
        const owner=declaration?containing(i)[0]:scope??containing(i)[0];
        bind(owner,ts[i+1].value,{kind:'function',init:i,end:scope?.end??i});if(scope)scope.owner=owner.bindings.get(ts[i+1].value);
      }
    }
    if(ts[i].type==='punct'&&ts[i].value==='=>'){
      const body=i+1,end=ts[body]?.value==='{'?pairs.get(body):expressionEnd(body)-1;
      let scope=scopes.find(s=>s.start===body&&s.end===end);if(!scope){scope={start:body,end,bindings:new Map()};scopes.push(scope);}scope.fn=true;
      const a=ts[i-1]?.value===')'?pairs.get(i-1)+1:i-1;params(scope,a,i-(ts[i-1]?.value===')'?1:0));
    }
    // Method parameters have their own function scope too; a method's injected
    // t cannot inherit a translator from an enclosing render function.
    if(ts[i].value===')'&&ts[i].type==='punct'&&ts[i+1]?.value==='{'){
      const a=pairs.get(i),before=ts[a-1],scope=scopes.find(s=>s.start===i+1);
      if(scope&&before&&((before.type==='id'&&!['if','for','while','switch','with','catch'].includes(before.value))||before.value===']')){scope.fn=true;params(scope,a+1,i);}
    }
    if(ts[i].type==='id'&&ts[i].value==='for'){
      const a=ts[i+1]?.value==='await'?i+2:i+1,b=pairs.get(a);if(ts[a]?.value!=='('||b==null)continue;
      const end=ts[b+1]?.value==='{'?pairs.get(b+1):expressionEnd(b+1);
      if(end!=null)scopes.push({start:a,end,bindings:new Map()});
    }
  }
  for(let i=0;i<ts.length;i++){
    if(ts[i].type==='id'&&['const','let','var'].includes(ts[i].value)){
      const kind=ts[i].value;let j=i+1;
      while(j<ts.length){
        const name=ts[j];let scope=containing(i)[0];if(kind==='var')scope=containing(i).find(s=>s.fn)??scopes[0];
        if(name.type==='id'){
          const init=ts[j+1]?.value==='='?j+2:null,end=init===null?j+1:expressionEnd(init);
          bind(scope,name.value,{kind,init,end});j=end;
        }else if(['{','['].includes(name.value)){
          const end=pairs.get(j),init=end+2;
          const finish=expressionEnd(init),value=ts[init]?.value==='await'?init+1:init;
          const importedFrom=(a,b)=>{if(ts[a]?.value==='await')a++;return ts[a]?.value==='import'&&ts[a+1]?.value==='('&&ts[a+2]?.type==='string'&&pairs.get(a+1)===b-1?ts[a+2].value:null;};
          const importFields=(a,b,from)=>{if(!from||ts[a]?.value!=='{'||pairs.get(a)!==b-1)return false;for(const [x,y]of split(a+1,b-1)){
            const alias=ts[x+1]?.value===':'?x+2:x;
            if(ts[x]?.type!=='id'||ts[alias]?.type!=='id'||alias+1!==y)return false;
            bind(scope,ts[alias].value,{kind:'import',imported:ts[x].value,from});
          }return true;};
          const direct=importedFrom(init,finish);
          const parallel=name.value==='['&&ts[value]?.value==='Promise'&&ts[value+1]?.value==='.'&&ts[value+2]?.value==='all'&&ts[value+3]?.value==='('&&pairs.get(value+3)===finish-1&&ts[value+4]?.value==='['&&pairs.get(value+4)===finish-2;
          const injected=ts[end+1]?.value==='='&&ts[init]?.type==='id'&&ts[init+1]?.value==='.'&&finish===init+3;
          if(direct&&name.value==='{')importFields(j,end+1,direct);
          else if(parallel){const values=split(value+5,finish-2);for(const [index,[a,b]]of split(j+1,end).entries()){
            const item=values[index],from=item?importedFrom(...item):null;
            if(!importFields(a,b,from))params(scope,a,b,kind);
          }}else if(injected&&name.value==='{')for(const [a,b]of split(j+1,end)){
            const alias=ts[a+1]?.value===':'?a+2:a;
            if(ts[a]?.type==='id'&&ts[alias]?.type==='id'&&alias+1===b)bind(scope,ts[alias].value,{kind:'injected',fromName:ts[init].value,fromAt:init,properties:[ts[init+2].value,ts[a].value]});
            else params(scope,a,b,kind);
          }else params(scope,j+1,end,kind);
          j=end+1;if(ts[j]?.value==='=')j=finish;
        }else break;
        if(ts[j]?.value!==',')break;j++;
      }
    }
    if(ts[i].type==='id'&&ts[i].value==='import'&&ts[i+1]?.value!== '('&&ts[i+1]?.value!=='.'){
      let end=i+1;while(end<ts.length&&ts[end].value!==';'&&ts[end].type!=='string')end++;
      const from=ts[end]?.type==='string'?ts[end].value:null;
      if(from)for(let j=i+1;j<end;j++)if(ts[j].type==='id'&&!['from','as'].includes(ts[j].value)){
        const imported=ts[j-1]?.value==='as'?ts[j-2].value:ts[j].value;
        if(ts[j+1]?.value!=='as')bind(scopes[0],ts[j].value,{kind:'import',imported,from});
      }
    }
  }
  const resolve=(name,index)=>containing(index).find(s=>s.bindings.has(name))?.bindings.get(name);
  for(let i=0;i<ts.length;i++)if(ts[i].type==='id'&&!['.','?.'].includes(ts[i-1]?.value)){
    const binding=resolve(ts[i].value,i),write=['=','+=','-=','++','--'].includes(ts[i+1]?.value)||['++','--'].includes(ts[i-1]?.value);
    if(binding&&write&&binding.init!==i+2)binding.reassigned=true;
  }
  return {ts,pairs,scopes,resolve,split};
}

// Only literal objects/strings and transparent freeze wrappers are accepted.
function literal(model,start,end) {
  const {ts,pairs}=model;if(start==null)return undefined;
  if(ts[start]?.type==='string'&&start+1===end)return ts[start].value;
  let open=start;
  if(ts[open]?.value!=='{'){
    if(ts[open]?.value==='Object'&&ts[open+1]?.value==='.'&&ts[open+2]?.value==='freeze')open+=3;
    else if(['freeze','freezeData'].includes(ts[open]?.value))open++;
    else return undefined;
    if(ts[open]?.value!=='('||pairs.get(open)!==end-1)return undefined;return literal(model,open+1,end-1);
  }
  if(pairs.get(open)!==end-1)return undefined;const result=Object.create(null);let i=open+1;
  while(i<end-1){
    const key=ts[i];if(!['id','string','number'].includes(key.type)||ts[i+1]?.value!==':')return undefined;
    const a=i+2;let b=a;if(['{','('].includes(ts[a]?.value))b=pairs.get(a)+1;else b=a+1;
    const value=literal(model,a,b);if(value===undefined)return undefined;if(Object.hasOwn(result,key.value))return undefined;result[key.value]=value;
    i=b;if(ts[i]?.value===',')i++;else if(i!==end-1)return undefined;
  }return result;
}

const normalizeFile=file=>path.posix.normalize(file.replaceAll('\\','/'));

/** Owns an LRU of lexical models; maxModels is an integer from 1 through 1024. */
export function createI18nAuditSession({modules={},maxModels=32}={}) {
  return createSession(modules,maxModels);
}

function createSession(modules,maxModels,legacyHtml=false) {
  if(!Number.isInteger(maxModels)||maxModels<1||maxModels>1024)throw new RangeError('maxModels must be an integer from 1 through 1024');
  const cache=new Map(),lru=new Map();let modelBuilds=0,cacheHits=0,evictions=0,closed=false;
  // Resolve imported globals to the actual shipped function declarations. A
  // filename or an imported name alone cannot certify an unknown translator.
  const signature=ts=>JSON.stringify(ts.map(({type,value})=>[type,value]));
  const globalSignatures=new Set([globalT,globalTf].map(fn=>signature(tokens(String(fn)))));
  const retain=model=>{
    if(lru.has(model))lru.delete(model);
    else {
      if(!cache.has(model.file))cache.set(model.file,new Map());
      cache.get(model.file).set(model.source,model);
    }
    lru.set(model,true);
    if(lru.size>maxModels){
      const oldest=lru.keys().next().value,versions=cache.get(oldest.file);
      lru.delete(oldest);versions.delete(oldest.source);if(!versions.size)cache.delete(oldest.file);evictions++;
    }
  };
  return {
    checkSource(source,{file='fixture.js'}={}) {
      if(closed)throw new Error('I18n audit session is closed');
      // Bindings use object identity. Pin each model for this call even if the
      // session LRU evicts it while walking imports or injected callers. These
      // pins and all resolution/diagnostic state disappear when the call ends.
      const active=new Map(),sources=new Map(Object.entries(modules).map(([name,code])=>[normalizeFile(name),code]));
      sources.set(normalizeFile(file),source);
      const modelFor=(name,code)=>{
        name=normalizeFile(name);
        let versions=active.get(name);if(!versions){versions=new Map();active.set(name,versions);}
        let model=versions.get(code)??cache.get(name)?.get(code);
        if(model)cacheHits++;
        else {
          // Analysis finishes all binding/scope writes before publication.
          // Collections remain private and read-only; resolution state lives
          // in checkSourceInSession, never in these reusable lexical models.
          model=Object.freeze({...analyse(code),file:name,source:code});modelBuilds++;
        }
        versions.set(code,model);retain(model);return model;
      };
      return checkSourceInSession(source,{file,modules:sources,modelFor,globalSignatures,signature,legacyHtml});
    },
    stats(){return {modelBuilds,cacheHits,evictions,retainedModels:lru.size};},
    close(){closed=true;cache.clear();lru.clear();globalSignatures.clear();modules={};},
  };
}

/** Pure source QA seam. modules contains source strings keyed by repo-relative path. */
export function checkSource(source,{file='fixture.js',modules={}}={}) {
  const session=createSession(modules,32,true);
  try{return session.checkSource(source,{file});}finally{session.close();}
}

function checkSourceInSession(source,{file,modules,modelFor,globalSignatures,signature,legacyHtml}) {
  const errors=[],checked=new Set(),globalKey=key=>Object.hasOwn(dictionaries.vi,key)||Object.hasOwn(VI,key);
  const fail=message=>errors.push(`${file}: ${message}`);
  const importBinding=(model,binding,seen)=>{
    if(!binding||seen.has(binding))return null;seen.add(binding);
    if(binding.kind!=='import')return {model,binding};
    const name=normalizeFile(path.posix.join(path.posix.dirname(model.file),binding.from)),code=modules.get(name);
    if(typeof code!=='string')return null;const next=modelFor(name,code);
    return importBinding(next,next.resolve(binding.imported,0),seen);
  };
  const catalogue=(model,binding)=>{
    const target=importBinding(model,binding,new Set());if(!target)return null;
    if(target.binding.reassigned)return null;
    const value=literal(target.model,target.binding.init,target.binding.end);if(!value||typeof value!=='object')return null;
    let vi,en;
    if(Object.hasOwn(value,'vi')||Object.hasOwn(value,'en')){vi=value.vi??{};en=value.en??{};}
    else {vi=Object.create(null);en=Object.create(null);for(const [key,row]of Object.entries(value)){if(!row||typeof row!=='object')return null;if(Object.hasOwn(row,'vi'))vi[key]=row.vi;if(Object.hasOwn(row,'en'))en[key]=row.en;}}
    if(!checked.has(target.binding)){checked.add(target.binding);errors.push(...checkPair(vi,en,`${file}: ${target.binding.name}.`));}
    return {vi,en};
  };
  const globalBinding=(model,binding)=>{
    const target=importBinding(model,binding,new Set());
    return !!target&&target.binding.kind==='function'&&globalSignatures.has(signature(target.model.ts.slice(target.binding.init,target.binding.end+1)));
  };
  const globalMemo=new Map();
  const isGlobal=(model,binding,seen=new Set(),properties=[])=>{
    let memo=globalMemo.get(binding);if(!memo){memo=new Map();globalMemo.set(binding,memo);}
    const key=JSON.stringify(properties);if(memo.get(key)===true||(!seen.size&&memo.has(key)))return memo.get(key);
    const result=resolveGlobal(model,binding,seen,properties);if(result||!seen.size)memo.set(key,result);return result;
  };
  const resolveGlobal=(model,binding,seen,properties)=>{
    if(!binding||binding.reassigned||seen.has(binding))return false;seen.add(binding);
    if(binding.kind==='injected')return isGlobal(model,model.resolve(binding.fromName,binding.fromAt),seen,[...binding.properties,...properties]);
    if(!properties.length&&globalBinding(model,binding))return true;
    if(binding.kind!=='parameter'||!binding.scope.owner)return false;
    // A shadowing parameter is unknown until real calls supply a proven global
    // translator. Inspect only modules mentioning the owning function, then
    // resolve each caller lexically (including imported aliases).
    const owner=binding.scope.owner,candidates=new Map([[model.file,model.source],...[...modules].filter(([name])=>name!==model.file)]);let found=false;
    for(const [name,code]of candidates){
      if(name!==model.file&&!code.includes(owner.name))continue;
      const caller=modelFor(name,code);const {ts,pairs,split}=caller;
      for(let i=0;i<ts.length;i++){
        if(ts[i].type!=='id'||ts[i+1]?.value!=='('||['function','.','?.'].includes(ts[i-1]?.value))continue;
        const resolved=importBinding(caller,caller.resolve(ts[i].value,i),new Set());if(resolved?.binding!==owner)continue;
        const args=split(i+2,pairs.get(i+1)),argument=args[binding.index];if(!argument)return false;
        let [a,b]=argument;
        const projection=[...(binding.property?[binding.property]:[]),...properties];
        if(ts[a]?.type==='id'&&b===a+1){
          if(!isGlobal(caller,caller.resolve(ts[a].value,a),new Set(seen),projection))return false;
          found=true;continue;
        }
        for(const property of projection){
          if(ts[a]?.value!=='{'||pairs.get(a)!==b-1)return false;let field;
          for(const [x,y]of split(a+1,b-1))if(ts[x].value===property)field=ts[x+1]?.value===':'?[x+2,y]:[x,y];
          if(!field)return false;[a,b]=field;
        }
        if(b!==a+1||ts[a].type!=='id'||!isGlobal(caller,caller.resolve(ts[a].value,a),new Set(seen)))return false;
        found=true;
      }
    }
    return found;
  };
  const translation=(model,binding,seen=new Set())=>{
    if(!binding||seen.has(binding))return null;seen.add(binding);
    const target=importBinding(model,binding,new Set());if(!target)return null;({model,binding}=target);
    if(binding.init==null||binding.reassigned)return null;const {ts,pairs}=model;
    // The initializer itself must be a translator closure. An arrow nested in
    // an unknown call/conditional does not establish what that call returns.
    const start=binding.init,head=ts[start];
    const arrow=head?.type==='id'&&ts[start+1]?.value==='=>'?start+1:
      head?.value==='('&&ts[pairs.get(start)+1]?.value==='=>'?pairs.get(start)+1:-1;
    if(arrow<0)return null;
    const parameter=ts[arrow-1]?.value===')'?ts[pairs.get(arrow-1)+1]?.value:ts[arrow-1]?.value;
    const body=arrow+1;
    // key => TEXT[key]?.[lang], or lang,key => strings[lang]?.[key].
    let access=body;if(ts[access]?.value==='{'){access++;if(ts[access]?.value==='return')access++;}
    const name=ts[access];
    if(name?.type==='id'&&ts[access+1]?.value==='['){
      const first=ts[access+2]?.value,close=pairs.get(access+1),second=ts[close+1]?.value==='?.'?close+2:close+1;
      const keyIndex=ts[second]?.value==='['?ts[second+1]?.value:null;
      // The closure parameter must be used as the computed catalogue key.
      const parameters=ts.slice(binding.init,arrow).filter(t=>t.type==='id').map(t=>t.value);
      if(first===parameter||parameters.includes(keyIndex))return catalogue(model,model.resolve(name.value,access));
    }
    // k => text(lang,k): follow the resolved helper, including imported talent text.
    if(name?.type==='id'&&ts[access+1]?.value==='('){
      const end=pairs.get(access+1),args=ts.slice(access+2,end);
      if(args.some(t=>t.value===parameter))return translation(model,model.resolve(name.value,access),seen);
    }
    return null;
  };
  const checkJS=(code,name)=>{
    modules.set(normalizeFile(name),code);
    const model=modelFor(name,code);const {ts,resolve}=model;
    for(const scope of model.scopes)for(const binding of scope.bindings.values())if(['t','tf'].includes(binding.name))translation(model,binding);
    for(let i=0;i<ts.length;i++){
      const token=ts[i];
      if((token.type==='string'||token.type==='template')&&/data-i18n\s*=/.test(token.value))for(const match of token.value.matchAll(/data-i18n\s*=\s*['"]([\w.]+)['"]/g))if(!globalKey(match[1]))fail(`missing key ${match[1]}`);
      if(token.type!=='id'||!['t','tf'].includes(token.value)||ts[i+1]?.value!=='('||ts[i+2]?.type!=='string'||['.','?.'].includes(ts[i-1]?.value))continue;
      if(![',',')'].includes(ts[i+3]?.value)||! /^[\w.]+$/.test(ts[i+2].value))continue;const key=ts[i+2].value,binding=resolve(token.value,i);
      const local=translation(model,binding);
      if(local){if(!Object.hasOwn(local.vi,key)||!Object.hasOwn(local.en,key))fail(`missing local key ${key}`);}
      else if(binding&&!isGlobal(model,binding))fail(`unresolved local binding ${token.value}: ${key}`);
      else if(!globalKey(key))fail(`missing key ${key}`);
    }
  };
  if(/\uFFFD/u.test(source)||(/\.html$/.test(file)&&/[\p{L}]\?[\p{L}]/u.test(source)))fail('damaged Unicode');
  if(/\.html$/.test(file)){
    const html=source.replace(/<!--[\s\S]*?-->/g,'');
    for(const match of html.matchAll(/data-i18n\s*=\s*['"]([\w.]+)['"]/g))if(!globalKey(match[1]))fail(`missing key ${match[1]}`);
    // The old APIs used the first script's model for every script in one HTML
    // file. Preserve those diagnostics without weakening session cache keys.
    let firstScript;
    for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){
      firstScript??=match[1];checkJS(legacyHtml?firstScript:match[1],file);
    }
  }else checkJS(source,file);
  return [...new Set(errors)];
}

export function audit({root='.',sources}={}) {
  const errors=[...checkPair(dictionaries.vi,dictionaries.en),...checkPair(VI,EN,'dot3.'),...checkPair(COPY.vi,COPY.en,'demo.')];
  const walk=dir=>fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.posix.join(dir,e.name)):[path.posix.join(dir,e.name)]);
  const modules=sources??Object.fromEntries([...walk('js'),'index.html','privacy.html','terms.html','download.html'].filter(file=>/\.(js|html)$/.test(file)).map(file=>[file,fs.readFileSync(path.join(root,file),'utf8')]));
  const session=createSession(modules,32,true);
  try{for(const [file,source]of Object.entries(modules))errors.push(...session.checkSource(source,{file}));}
  finally{session.close();}
  return errors;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const errors = audit(); console.log(errors.length ? errors.join('\n') : 'VI/EN: keys, text, Unicode and placeholders OK');
  process.exitCode = errors.length ? 1 : 0;
}
