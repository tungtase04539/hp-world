// QA adapter for the existing diag tool: preserve its browser and assertions,
// and keep every request on this job's ephemeral localhost server.
import {chromium as realChromium} from '../../tools/qa/node_modules/playwright-core/index.mjs';
export const chromium={
 async launch(options){
  const browser=await realChromium.launch(options),makeContext=browser.newContext.bind(browser);
  browser.newContext=async options=>{
   const context=await makeContext(options);
   await context.route('**/*',route=>{
    const u=new URL(route.request().url());
    return ['http:','https:'].includes(u.protocol)&&u.hostname!=='127.0.0.1'?route.abort():route.continue();
   });
   return context;
  };
  return browser;
 }
};
