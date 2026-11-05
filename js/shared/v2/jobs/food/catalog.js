import {freezeData,ruleError,ruleFunction} from '../../econ.js';

const own=(o,k)=>Object.hasOwn(o,k);
const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const slug=s=>typeof s==='string'&&/^[a-z][a-z0-9_]*$/.test(s)&&!['constructor','prototype','__proto__'].includes(s);
const text=o=>record(o)&&typeof o.vi==='string'&&o.vi.trim().length>0&&typeof o.en==='string'&&o.en.trim().length>0;
const money=n=>Number.isSafeInteger(n)&&n>=0;
const unique=a=>new Set(a).size===a.length;
function finiteData(v,parents=new Set()){
  if(v===null||typeof v==='string'||typeof v==='boolean')return true;
  if(typeof v==='number')return Number.isFinite(v);
  if(!record(v)&&!Array.isArray(v)||parents.has(v)||typeof v!=='object')return false;
  parents.add(v);const ok=Object.values(v).every(child=>finiteData(child,parents));parents.delete(v);return ok;
}
function validMap(map){
  if(!record(map)||!record(map.aliasToId)||!record(map.idToAlias)||!Array.isArray(map.rows)||!map.rows.length)return false;
  const ids=new Set(),aliases=new Set(),slots=new Set();
  for(const row of map.rows){
    if(!record(row)||!slug(row.id)||!slug(row.legacyId)||!Number.isSafeInteger(row.slot)||row.slot<1||row.slot>30||slots.has(row.slot)||ids.has(row.id)||aliases.has(row.legacyId)||row.legacyId!==(row.slot<=12?row.id:`dish_slot_${row.slot}`)||row.id.startsWith('dish_slot_')||!own(map.aliasToId,row.legacyId)||map.aliasToId[row.legacyId]!==row.id||!own(map.idToAlias,row.id)||map.idToAlias[row.id]!==row.legacyId)return false;
    ids.add(row.id);aliases.add(row.legacyId);slots.add(row.slot);
  }
  return Object.keys(map.aliasToId).length===ids.size&&Object.keys(map.idToAlias).length===ids.size&&[...ids].every(id=>!aliases.has(id)||map.aliasToId[id]===id);
}
export const canonicalFoodId=Object.freeze((id,map)=>{
  try{
    if(typeof id!=='string'||!validMap(map))return null;
    if(own(map.idToAlias,id))return id;
    return own(map.aliasToId,id)?map.aliasToId[id]:null;
  }catch{return null;}
});

export const createFoodCatalog=ruleFunction(({foods,recipes,shops,details,soFood}={})=>{
  if(foods?.version!==1||recipes?.version!==1||details?.version!==1||!Array.isArray(foods.rows)||foods.rows.length!==30||!Array.isArray(recipes.rows)||recipes.rows.length!==8||!Array.isArray(recipes.remainingRows)||recipes.remainingRows.length!==22||!validMap(details.idMap)||details.idMap.rows.length!==30||!Number.isFinite(shops?.ingredientsFraction)||shops.ingredientsFraction<0||shops.ingredientsFraction>1||soFood?.format!=='hp.v2.interim.so/1'||soFood.page!=='am_thuc'||!Array.isArray(soFood.entries)||soFood.entries.length!==30)return ruleError('invalid_food_catalog');
  if(!Array.isArray(details.foods)||details.foods.length!==30||!Array.isArray(details.ingredients)||!record(details.recipeDetails)||Object.keys(details.recipeDetails).length!==30||!record(details.jobs)||!record(details.shopJobs))return ruleError('invalid_food_details');
  if(!finiteData({foods,recipes,shops,details,soFood}))return ruleError('invalid_food_data');
  const source=structuredClone({foods,recipes,shops,details,soFood});
  ({foods,recipes,shops,details,soFood}=source);
  const ingredients=new Map(),metadata=new Map(),authored=new Map(),rawRecipes=new Map(),slots=new Set();
  for(const i of details.ingredients){if(!slug(i?.id)||!text(i.name)||ingredients.has(i.id))return ruleError('invalid_food_ingredient');ingredients.set(i.id,i);}
  for(const m of details.foods){if(!slug(m?.id)||metadata.has(m.id))return ruleError('invalid_food_metadata');metadata.set(m.id,m);}
  for(const a of soFood.entries){if(!/^mon\d{2}$/.test(a?.id)||authored.has(`so.am_thuc.${a.id}`)||!text(a.name)||!slug(a.teacher)||a.seller!==null&&!slug(a.seller))return ruleError('invalid_food_authored');authored.set(`so.am_thuc.${a.id}`,a);}
  for(const r of [...recipes.rows,...recipes.remainingRows]){
    if(!slug(r?.id)||rawRecipes.has(r.id)||r.id!==`recipe_${r.foodId}`||!slug(r.foodId)||!slug(r.jobId)||!money(r.salePrice)||!money(r.ingredientCost)||r.ingredientFractionRef!=='shops.ingredientsFraction'||r.owner!=='G4'||!Array.isArray(r.ingredients)||r.ingredients.length||!Array.isArray(r.steps)||r.steps.length)return ruleError('invalid_food_recipe');
    rawRecipes.set(r.id,r);
  }
  for(const j of Object.values(details.jobs)){
    if(!record(j)||!record(j.icons)||!record(j.stations)||!record(j.vessels)||!Array.isArray(j.stationIds)||!unique(j.stationIds)||j.stationIds.some(id=>!own(j.stations,id))||!Array.isArray(j.roles)||!j.roles.length||!unique(j.roles)||j.roles.some(id=>!slug(id))||!Object.values(j.icons).some(i=>i.symbol===j.icon))return ruleError('invalid_food_job_metadata');
    if(Object.entries(j.icons).some(([id,i])=>!/^d2-(?:dish|job)-/.test(i?.symbol)||i.symbol!==`d2-${id}`||typeof i.source!=='string'||!i.source.length)||Object.values(j.vessels).some(v=>typeof v?.vi!=='string'||!v.vi.length||v.parts!==undefined&&(!Array.isArray(v.parts)||v.parts.some(p=>typeof p!=='string'||p.startsWith('vs.')&&!own(j.vessels,p))))||j.parameters?.mixComponentIds?.some(id=>!ingredients.has(id)))return ruleError('invalid_food_job_reference');
  }
  const byFood={},byRecipe={},normalizedFoods=[],normalizedRecipes=[],usedJobs=new Set(),allStepIds=new Set();
  for(const f of foods.rows){
    const map=details.idMap.rows.find(r=>r.slot===f.slot),a=authored.get(f.soId),m=metadata.get(f.id),r=rawRecipes.get(`recipe_${f.id}`),d=details.recipeDetails[`recipe_${f.id}`],j=details.jobs[f.jobId];
    if(!map||slots.has(f.slot)||map.id!==f.id||map.soId!==f.soId||map.jobId!==f.jobId||!text(f.name)||JSON.stringify(map.name)!==JSON.stringify(f.name)||!a||a.jobLink!==f.jobId||a.name.vi!==f.name.vi||a.name.en!==f.name.en||!m||m.slot!==f.slot||m.jobId!==f.jobId||m.recipeId!==r?.id||!r||r.foodId!==f.id||r.jobId!==f.jobId||r.learnEntry!==f.soId||!record(d)||!record(j)||j.id!==f.jobId)return ruleError('missing_food_reference');
    slots.add(f.slot);usedJobs.add(f.jobId);
    if(!Array.isArray(f.priceBand)||f.priceBand.length!==2||!f.priceBand.every(money)||f.priceBand[1]<f.priceBand[0]||typeof f.priceSource!=='string'||!f.priceSource.length||!money(f.satiety?.normal)||!money(f.satiety?.highQuality)||f.satiety.highQuality<f.satiety.normal||typeof f.sangKhoai!=='boolean')return ruleError('invalid_food_price');
    if(!record(j.stations)||!record(j.vessels)||!record(j.icons)||!Array.isArray(m.stationIds)||!m.stationIds.length||!unique(m.stationIds)||m.stationIds.some(s=>!own(j.stations,s)||j.stations[s].job!==f.jobId)||!own(j.icons,m.iconId)||m.icon!==j.icons[m.iconId].symbol||m.icon!==`d2-${m.iconId}`||!m.icon.startsWith('d2-dish-')||!record(m.plating)||m.plating.key!==f.id||!own(j.vessels,m.plating.vessel)||!Array.isArray(m.plating.parts)||!m.plating.parts.length)return ruleError('invalid_food_presentation_reference');
    if(!Array.isArray(d.ingredients)||!d.ingredients.length||!unique(d.ingredients)||d.ingredients.some(id=>!ingredients.has(id))||!Array.isArray(d.steps)||!d.steps.length)return ruleError('missing_food_recipe_detail');
    const stepIds=new Set();
    for(const step of d.steps){if(!slug(step?.id)||stepIds.has(step.id)||allStepIds.has(step.id)||!m.stationIds.includes(step.stationId)||!text(step.text))return ruleError('invalid_food_step');stepIds.add(step.id);allStepIds.add(step.id);}
    if(typeof m.hot!=='boolean'||m.iconSource!==j.icons[m.iconId].source||!Array.isArray(m.steps)||JSON.stringify(m.steps)!==JSON.stringify(d.steps.map(s=>s.id))||m.plating.parts.some(p=>!record(p)||typeof p.shape!=='string'||!Array.isArray(p.ingredientIds)||!unique(p.ingredientIds)||p.ingredientIds.some(id=>!d.ingredients.includes(id))))return ruleError('invalid_food_plating');
    const salePrice=f.priceBand[0],ingredientCost=Math.floor(salePrice*shops.ingredientsFraction);
    if(!money(ingredientCost))return ruleError('invalid_food_cost');
    const recipe={...r,salePrice,ingredientCost,ingredients:d.ingredients,steps:d.steps,seller:a.seller,teacher:a.teacher};
    const food={...f,recipe,seller:a.seller,teacher:a.teacher,icon:m.icon,stationIds:m.stationIds,plating:m.plating};
    byFood[f.id]=food;byRecipe[recipe.id]=recipe;normalizedFoods.push(food);normalizedRecipes.push(recipe);
  }
  if(usedJobs.size!==6||Object.keys(details.jobs).length!==usedJobs.size||Object.keys(details.recipeDetails).some(id=>!own(byRecipe,id)))return ruleError('invalid_food_jobs');
  for(const j of Object.values(details.jobs)){
    if(!record(j.parameters?.foods)||Object.keys(j.parameters.foods).some(id=>!own(byFood,id)||byFood[id].jobId!==j.id)||normalizedFoods.some(f=>f.jobId===j.id&&!own(j.parameters.foods,f.id)))return ruleError('invalid_food_cooking_reference');
  }
  if(!Array.isArray(shops.types)||Object.entries(details.shopJobs).some(([shop,jobs])=>!shops.types.some(s=>s.id===shop)||!Array.isArray(jobs)||!jobs.length||!unique(jobs)||jobs.some(id=>!usedJobs.has(id))))return ruleError('invalid_food_shop');
  return freezeData({foods:normalizedFoods,recipes:normalizedRecipes,byFood,byRecipe,idMap:details.idMap});
});
