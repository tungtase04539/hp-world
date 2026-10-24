// Watch already authorized generation jobs; does not contact any API or spend credits.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = 'C:/Users/Admin/hp-world-work/meshy/out';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
for (const tag of (process.argv.length > 2 ? process.argv.slice(2) : ['male_A','male_B','female_A','female_B'])) {
  const resultPath = path.join(root,tag,'result.json');
  while (!fs.existsSync(resultPath)) await sleep(10000);
  const result = JSON.parse(fs.readFileSync(resultPath,'utf8'));
  const glb = result.files.find(file => /model_urls?_?(?:glb)?[^\\/]*\.glb$/i.test(file));
  if (!glb) throw Error(`No actual model GLB found for ${tag}`);
  const args = [fileURLToPath(new URL('render.mjs',import.meta.url)),glb,path.join(root,tag,'render'),'--height',tag.startsWith('female')?'1.63':'1.75'];
  console.log(`Rendering ${tag}: ${glb}`);
  const child = spawn(process.execPath,args,{windowsHide:true,stdio:'inherit'});
  const code = await new Promise((resolve,reject) => { child.once('error',reject);child.once('exit',resolve); });
  if (code !== 0) throw Error(`Render failed: ${tag}, code ${code}`);
  console.log(`COMPLETE ${tag}`);
}
