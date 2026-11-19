// Render the already captured 12-frame contact sheets to portable PNGs.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
const root='/Users/macstudio/hp-world-work/jobs-out/TURN_SHARED',temp=fs.mkdtempSync('/Users/macstudio/hp-world-work/tmp/HVTTURN2/strips-');
process.env.TMPDIR=temp;const {chromium}=await import(PW_URL);
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=metal',...gpuChromeArgs()]});
let count=0;
try{const page=await browser.newPage({viewport:{width:1280,height:800}});
 if(!process.argv.includes('--extras-only')){
 for(const tier of [3,1])for(const phase of ['day','night'])for(const before of [true,false]){
  const dir=`${root}/${before?(phase==='day'?'HVTTURN2-native-before':`HVTTURN2-before-night-t${tier}`):`HVTTURN2-${process.argv[2]??'closed'}-${phase}-t${tier}`}`;
  for(const kind of ['motorbike','car'])for(const id of ['end','corner-east','corner-west','median-east','median-west','median-tip','normal-turn']){
   const file=`${dir}/t${tier}-${phase}-${kind}-${id}`;if(!fs.existsSync(file+'.html'))throw Error('missing '+file);
   await page.goto(pathToFileURL(file+'.html').href,{waitUntil:'load'});await page.locator('main').screenshot({path:file+'.png'});count++;
  }
 }
 for(const tier of [3,1])for(const phase of ['day','night'])for(const before of [true,false])for(const kind of ['motorbike','car'])for(const id of ['curved-seam','fork-seam-east']){
  const dir=`${root}/HVTTURN2-${before?'base-seams':process.argv[2]??'closed'}-${phase}-t${tier}`,file=`${dir}/t${tier}-${phase}-${kind}-${id}`;
  await page.goto(pathToFileURL(file+'.html').href,{waitUntil:'load'});await page.locator('main').screenshot({path:file+'.png'});count++;
 }
 for(const name of ['HVTTURN2-final-before','HVTTURN2-closed-after-t3','HVTTURN2-closed-after-t1','HVTTURN2-whole-median-before','HVTTURN2-whole-median-after']){
  await page.goto(pathToFileURL(`${root}/${name}.svg`).href,{waitUntil:'load'});await page.locator('svg').screenshot({path:`${root}/${name}.png`});
 }
 }
 for(const tier of [3,1])for(const phase of ['day','night'])for(const kind of ['motorbike','car'])for(const id of ['reverse-end','reverse-median','wide-turn','tight-turn']){const file=`${root}/HVTTURN2-manoeuvres-${phase}-t${tier}/t${tier}-${phase}-${kind}-${id}`;await page.goto(pathToFileURL(file+'.html').href,{waitUntil:'load'});await page.locator('main').screenshot({path:file+'.png'});count++;}
}finally{await browser.close();fs.rmSync(temp,{recursive:true,force:true});}
console.log('HVTTURN2_STRIPS '+count+' PNGs, 12 captured frames each');
