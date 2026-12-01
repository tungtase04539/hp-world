import {createI1EconomyPorts} from './economy.js';
import fs from 'node:fs';
import {createI1JobComposition} from './jobs.js';
import {createI1FoodPorts,createI1Providers} from './providers.js';
import {createI1Collection} from './collection.js';
import {V2_FEATURE_FILE,v2FeatureDir} from '../registry.js';

const row = (name,owner,provides,links=false,extra={}) => Object.freeze({name,owner,provides:Object.freeze(provides),links,...extra});
export const I1_FEATURES = Object.freeze([
  row('abuse','G22',[]), // G22 supplies v2abuse only at start AND with its collector enabled.
  row('fleet','G9r',['fleet'],true),
  row('jobs4','G2d/G3h/G4f/G5gc/G6f',['jobs4','shop4CounterAdapter','shop4Learning'],true),
  row('kite_feats','KF1b',['kiteFeats']),
  row('rare_items','KF1c',['rareItems']),
  row('port','G3g',['portShips'],true),
  row('service_jobs','G6f',['jobs4Service'],true),
  row('service_tour','G6g',['tourPhoto'],true),
  row('cups','G17b',['clubCups'],true),
  row('needs','G10',['needs','dailyCosts'],true),
  row('npc80','G12c',['npcRel']),
  row('rep','G17a',['rep'],true),
  row('services','G11',['v2passive','v2services'],true),
  row('shop4','G8c',['shop4','shop4Queue','shop4Reclaim'],true),
  row('so','G16c',['so'],true),
  row('world_v2','G15b',['worldV2']),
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
  let ports, food, jobs, collection, linking, linked=false, failed;
  const links=new Map(),get=name=>app.has(name)?app.get(name):null;
  let resolve,reject;
  const promise = new Promise((yes,no) => {resolve=yes;reject=no;});
  // Startup failures are also thrown through G0c; a caller need not subscribe.
  promise.catch(() => {});
  const error = e => { failed ??= e;reject(failed);return failed; };
  const missingProvides = () => I1_FEATURES.filter(r => r.provides.some(name => !app.has(name))).map(r => r.name);
  const coordinator = Object.freeze({
    get ports() {
      // G8 captures the counter at registration. Any I1a economy adapter may
      // request ports first, so prepare this synchronous G4 dependency here.
      if (!food) {
        food=createI1FoodPorts(app);
        if(!app.has('shop4CounterAdapter'))app.provide('shop4CounterAdapter',food.counter);
        if(!app.has('shop4Learning'))app.provide('shop4Learning',food);
      }
      return ports ??= createI1EconomyPorts(app);
    },
    get collection(){return collection??=createI1Collection({so:()=>get('so'),service:()=>get('jobs4Service')});},
    jobs(){
      coordinator.ports;
      if(!jobs){
        jobs=createI1JobComposition(app,{food});
        coordinator.link('job_providers',async()=>{
          const c=await jobs,providers=createI1Providers({app,food,transportTable:c.tables.jobs_transport});
          app.onStop(providers.dispose);
          get('v2services').registerProvider('eat',providers.eat);
          get('v2services').registerProvider('ride',providers.ride);
        });
      }
      return jobs;
    },
    link(name,install){
      if(linking||links.has(name))throw Error('i1_link_duplicate:'+name);
      links.set(name,install);
    },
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
          await (linking ??= (async()=>{await coordinator.ports.link();for(const install of links.values())await install();})());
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
