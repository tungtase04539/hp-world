import {createJobs4} from './index.js';
import {createFoodPlugins} from '../../../../js/shared/v2/jobs/food/index.js';
import {createFoodCounterAdapter} from '../../../../js/shared/v2/jobs/food/counter.js';
import {createFoodAuthority} from '../../../../js/shared/v2/jobs/food/authority.js';

export function createFoodJobs4(deps={}){
  const {tables,catalog,tuning,transaction,proofs,rng,now}=deps;
  const plugins=createFoodPlugins({tables,catalog,tuning});
  if(!Array.isArray(plugins))throw Object.assign(new Error(plugins?.code??'invalid_food_plugins'),{code:plugins?.code??'invalid_food_plugins'});
  return Object.freeze({
    jobs:createJobs4({...deps,plugins}),
    counter:createFoodCounterAdapter({tables:{...tables,jobs_food:tuning},catalog,plugins}),
    authority:createFoodAuthority({tables,catalog,plugins,transaction,proofs,rng,now})
  });
}
