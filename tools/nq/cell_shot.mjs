import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {withBrowser,ROOT} from './dump_site.mjs';

export async function shoot(argv) {
  const known=new Set(['--cell','--module','--opts','--after','--tier','--out','--json']);
  const args=new Map();
  for(let i=0;i<argv.length;i+=2){if(!known.has(argv[i])||argv[i+1]===undefined||args.has(argv[i]))throw new TypeError('invalid arguments');args.set(argv[i],argv[i+1]);}
  if(args.has('--cell')===args.has('--module')||!args.has('--out')||!args.has('--tier'))throw new TypeError('use --cell file | --module file, --tier 0..3 --out png [--opts JSON] [--after JSON] [--json file]');
  const tier=Number(args.get('--tier'));if(!Number.isInteger(tier)||tier<0||tier>3)throw new TypeError('tier must be 0..3');
  const config={tier};
  if(args.has('--cell')){
    if(args.has('--opts')||args.has('--after'))throw new TypeError('--opts and --after require --module');
    config.cell=JSON.parse(await fs.readFile(args.get('--cell'),'utf8'));
  }else{
    const moduleFile=path.resolve(args.get('--module')),relative=path.relative(ROOT,moduleFile);
    if(relative.startsWith('..')||path.isAbsolute(relative)||!['.js','.mjs'].includes(path.extname(moduleFile)))throw new TypeError('module must be a local JS file');
    await fs.access(moduleFile);config.module='/'+relative.split(path.sep).map(encodeURIComponent).join('/');
    config.opts=JSON.parse(args.get('--opts')??'{}');
    if(config.opts===null||typeof config.opts!=='object'||Array.isArray(config.opts))throw new TypeError('--opts must be a JSON object');
    if(args.has('--after')){config.after=JSON.parse(args.get('--after'));if(!Array.isArray(config.after)||typeof config.after[0]!=='string')throw new TypeError('--after must be [method,...args]');}
  }
  return withBrowser(async ({page,origin})=>{
    const errors=[];page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin+'/tools/nq/cell_view.html',{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__nqView?.ready||window.__nqView?.errors?.length,{timeout:120000});
    const result=await page.evaluate(()=>window.__nqView);
    result.errors=[...new Set([...result.errors,...errors])];
    await page.screenshot({path:args.get('--out'),type:'png'});
    if(args.has('--json'))await fs.writeFile(args.get('--json'),JSON.stringify(result,null,2)+'\n');
    if(result.errors.length)throw new Error('view errors: '+result.errors.join('; '));
    if(!result.ready)throw new Error('view not ready');
    if(!/Apple/i.test(result.gpu??'')||/SwiftShader|D3D11/i.test(result.gpu))throw new Error('expected native Metal renderer');
    if(!(result.info.luma.stddev>=4))throw new Error('luma standard deviation below 4');
    if(result.info.calls>result.measure.calls+2)throw new Error('render calls exceed measured geometry');
    const budgets=[40,55,70,90];if(result.info.calls>budgets[tier])throw new Error('room call budget exceeded');
    console.log(JSON.stringify({ready:result.ready,tier,gpu:result.gpu,calls:result.info.calls,triangles:result.info.triangles,lumaStddev:result.info.luma.stddev,errors:result.errors.length}));
    return result;
  },{routes:new Map([['/__nq_view.json',config]])});
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)shoot(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
