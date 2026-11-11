// Only unreachable/adversarial schedule shapes use this loader. Consumer
// acceptance and normal rule cases always run G15's production scheduler.
import {registerHooks} from 'node:module';
let serial=0;
export async function newsWithSchedule(days){
  const target=new URL('../../../../js/npc80/street_news.js',import.meta.url);
  target.searchParams.set('nx117-schedule',String(++serial));
  const replacement='data:text/javascript,'+encodeURIComponent(`const days=${JSON.stringify(days)};export const streetScheduleForDay=(tables,zone,day)=>days[day]??[];`);
  const hook=registerHooks({resolve(spec,context,next){
    return context.parentURL===target.href&&spec==='../shared/v2/world/street.js'
      ? {url:replacement,shortCircuit:true}:next(spec,context);
  }});
  try{return (await import(target.href)).nextStreetNews;}finally{hook.deregister();}
}
