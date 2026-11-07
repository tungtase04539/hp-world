import {createI1EconomyPorts} from './economy.js';
import fs from 'node:fs';
import {createI1JobComposition} from './jobs.js';
import {createI1Providers} from './providers.js';
import {V2_FEATURE_FILE,v2FeatureDir} from '../registry.js';

const row = (name,owner,provides,links=false,extra={}) => Object.freeze({name,owner,provides:Object.freeze(provides),links,...extra});
export const I1_FEATURES = Object.freeze([
  row('abuse','G22',[]), // G22 supplies v2abuse only at start AND with its collector enabled.
  row('fleet','G9r',['fleet'],true),
  row('jobs4','G2d',['jobs4','foodAuthority','i1Meals'],true),
  row('port','G3g',['portShips'],true),
  row('service_jobs','G6f',['jobs4Service'],true),
  row('service_tour','G6g',['tourPhoto'],true),
  row('cups','G17b',['clubCups'],true),
  row('kite_feats','KF1b',['kiteFeats']),
  row('rare_items','KF1c',['rareItems']),
  row('needs','G10',['needs','dailyCosts'],true),
  row('npc80','G12c',['npcRel']),
  row('rep','G17a',['rep'],true),
  row('services','G11',['v2passive','v2services'],true),
  row('shop4','G8c',['shop4','shop4Queue','shop4Reclaim','shop4CounterAdapter','shop4Learning'],true),
  row('so','G16c',['so'],true),
  row('world_v2','G15b',['worldV2'],true),
  row('origin','G18 via game/quest3_world',['v2origin'],false,{preWired:true}),
  row('homes','G7F via api/homes',['homes'],false,{preWired:true}),
  row('life','G10 via api/life',['life'],false,{preWired:true}),
  row('talents','G19 via api/talents',['talents','talentV2'],false,{preWired:true}),
  row('quest3','G18 via api/quest3',['quest3'],false,{preWired:true}),
]);
const apps = new WeakMap();
export function i1Server(app) {
  if (apps.has(app)) return apps.get(app);
  const ready = new Set(), participants = I1_FEATURES.filter(r => r.links);
  let ports, jobs, providers, linking, linked=false, failed;
  let resolve,reject;
  const promise = new Promise((yes,no) => {resolve=yes;reject=no;});
  // Startup failures are also thrown through G0c; a caller need not subscribe.
  promise.catch(() => {});
  const error = e => { failed ??= e;reject(failed);return failed; };
  const missingProvides = () => I1_FEATURES.filter(r => r.provides.some(name => !app.has(name))).map(r => r.name);
  // G8 captures its adapter at register-time; publish lazy forwarding ports
  // before ANY discovery participant can register, independent of file order.
  const composition=()=>jobs??=createI1JobComposition(app);
  if(!app.has('shop4CounterAdapter')) app.provide('shop4CounterAdapter',Object.freeze(Object.fromEntries(
    ['menuFor','makeCounterTask','evaluateShift','serveCustomer'].map(method=>[method,(...args)=>{
      if(!linked)throw Error('i1_incomplete');return providers.composition.counter[method](...args);
    }]))));
  if(!app.has('shop4Learning'))app.provide('shop4Learning',{read:async(q,id)=>(await composition()).collection.read(q,id)});
  const coordinator = Object.freeze({
    get jobs(){return composition();},
    get ports() { return ports ??= createI1EconomyPorts(app); },
    get linked() { return linked; },
    get inventory() {
      const dir=v2FeatureDir(app),known=new Set(I1_FEATURES.map(r=>r.name));
      const names=dir&&fs.existsSync(dir)?fs.readdirSync(dir,{withFileTypes:true})
        .filter(e=>e.isFile()&&V2_FEATURE_FILE.test(e.name)).map(e=>e.name.slice(0,-3)):[];
      return Object.freeze([...I1_FEATURES,...[...new Set([...names,...ready])].filter(n=>!known.has(n)).sort().map(n=>row(n,'future feature',[]))]);
    },
    async ready(name) {
      if (failed) throw failed;
      ready.add(name);
      if (participants.every(r => ready.has(r.name))) {
        try {
          await (linking ??= (async()=>{
            await coordinator.ports.link();
            const c=await composition();
            await c.link();
            if (app.has('sessions') && app.has('ride') && app.has('needs')) {
              const p=createI1Providers(app,c);providers={...p,composition:c};
              app.onStop(p.dispose);p.link();
              if(!app.has('i1Meals'))app.provide('i1Meals',p.meals);
            } else providers={composition:c};
            if(!app.has('foodAuthority'))app.provide('foodAuthority',c.foodAuthority);
          })());
          linked=true;
          if (!missingProvides().length) resolve(coordinator);
        } catch(e) { throw error(e); }
      }
    },
    whenReady:() => promise,
  });
  apps.set(app,coordinator);
  const off = app.bus.on('start',async () => {
    // Safety check only. Linking must finish in the final awaited register,
    // before main.js:256 listen; start is emitted later at main.js:278.
    const missing = missingProvides();
    if (!linked) for (const r of participants) if (!ready.has(r.name) && !missing.includes(r.name)) missing.push(r.name);
    if (!missing.length && linked) { resolve(coordinator); return; }
    const code='i1_incomplete:'+missing.sort().join(',');
    app.log?.warn?.(code);
    failed ??= new Error(code);
    try { await app.stop('i1_incomplete'); }
    finally { error(failed); }
  });
  app.onStop(off);
  return coordinator;
}
export function whenI1Ready(app) { return i1Server(app).whenReady(); }
