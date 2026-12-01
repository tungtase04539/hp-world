import fs from 'node:fs';
import {createFoodCatalog} from '../../../../js/shared/v2/jobs/food/catalog.js';
import {createNemCuaBePlugin} from '../../../../js/shared/v2/jobs/food/nem_cua_be.js';
import {createCaPhePlugin} from '../../../../js/shared/v2/jobs/food/ca_phe.js';
import {createBanhDaCuaPlugin} from '../../../../js/shared/v2/jobs/food/banh_da_cua.js';
import {mountNemCuaBe} from '../../../../js/jobs4/food/nem_cua_be.js';
import {mountCaPhe} from '../../../../js/jobs4/food/ca_phe.js';
import {mountBanhDaCua} from '../../../../js/jobs4/food/banh_da_cua.js';

const read=url=>JSON.parse(fs.readFileSync(new URL(url,import.meta.url),'utf8'));
const tables=Object.fromEntries(['economy','ranks','jobs','shops','foods','recipes'].map(n=>[n,read(`../../../../content/v2/${n}.json`)]));
const tuning=read('../../../../content/v2/jobs_food.json');
const soFood=read('../../../../content/v2/so/am_thuc.json');
const catalog=createFoodCatalog({...tables,details:tuning,soFood});
const implementations={nem_cua_be:[createNemCuaBePlugin,mountNemCuaBe],ca_phe:[createCaPhePlugin,mountCaPhe],banh_da_cua:[createBanhDaCuaPlugin,mountBanhDaCua]};

class Target {
  constructor(){this.listeners=new Map();this.dataset={};this.tabIndex=-1;}
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);}
  removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);}
  dispatch(type,extra={}){const event={type,preventDefault(){},...extra};for(const fn of [...this.listeners.get(type)||[]])fn(event);}
  focus(){if(this.ownerDocument)this.ownerDocument.activeElement=this;}
  contains(node){return node===this;}
}

// Create a detached host and drive the existing task through its public action bridge.
export function mountScenario(job,lang,{omitEn=false}={}){
  const [factory,mount]=implementations[job],root=new Target(),doc=new Target(),win=new Target();
  doc.defaultView=win;doc.documentElement={};if(lang!==undefined)doc.documentElement.lang=lang;
  win.matchMedia=()=>({matches:false});root.ownerDocument=doc;doc.activeElement=root;
  const input=structuredClone(tuning);
  if(omitEn){for(const row of input.jobs[job].loop)delete row.en;for(const row of input.jobs[job].rieu?.stages??[])delete row.en;}
  const plugin=factory({tables,catalog,tuning:input}),task=plugin.makeTask('mount-clock','tho',{mode:'lesson'});
  let now=0;const models=[],events=[];
  const presentation={setState(model){this.state=model;models.push(model);},setOrders(){},setStation(){},update(){},addServing(){return {id:1};},removeServing(){},dispose(){}};
  const api=mount({root,task,catalog,presentation,clock:{now:()=>now},emit:e=>events.push(e),onExit(){}});
  if(api.ok===false)throw Error(`mount ${job}: ${api.code}`);
  if(job==='banh_da_cua'){
    const fixture=read('../../../v2/fixtures/g4d_banh_da_cua.json').cases.perfect;
    for(const e of fixture.events){
      now=e.atMs;api.update(now);root.dispatch('food-action',{detail:{kind:e.kind,...e.payload}});
      if(e.kind==='heat_high')break;
    }
    if(!events.some(e=>e.kind==='heat_high')||presentation.state?.stationId!=='noi_rieu')throw Error('real action path did not reach rieu');
  }
  return {root,task,events,models,get model(){return presentation.state;},advance(at){now=at;api.update(at);},api};
}
