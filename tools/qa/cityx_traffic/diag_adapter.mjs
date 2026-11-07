import fs from 'node:fs';
export function args(argv=process.argv.slice(2)){return {get(k,d){const i=argv.indexOf('--'+k);return i<0?d:argv[i+1];},has:k=>argv.includes('--'+k)};}
export async function openGame(){
  const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
  const browser=await chromium.connectOverCDP(process.env.E5_CDP_ENDPOINT);
  const pg=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url()===process.env.E5_DIAG_URL);
  if(!pg)throw Error('The smoke session has no matching page for original diag');
  const details=JSON.parse(fs.readFileSync(process.env.E5_DIAG_DETAILS));
  return {pg,...details,close:async()=>{}};
}
