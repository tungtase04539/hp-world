// Apply the launch window to this QA process and inherited Node children only.
// Original openGame still owns gpulock and all Chrome options.
const guard=new URL('./traffic_cd8_window.mjs',import.meta.url).href;
export async function load(url,context,next){
  const result=await next(url,context);
  if(!url.endsWith('/tools/qa/launch.mjs'))return result;
  let source=Buffer.from(result.source).toString('utf8');
  const acquire="  const releaseGpu = software ? () => {} : await acquireGpu(`launch :${port} ${quality || ''}${mobile ? ' mobile' : ''}`);";
  if(source.split(acquire).length!==2)throw Error('GPU reservation site changed');
  source=source.replace(acquire,`  const cd8window=await import(${JSON.stringify(guard)});\n  await cd8window.waitForWindow();\n`+acquire);
  const old='  const br = await chromium.launch({';
  if(source.split(old).length!==2)throw Error('Chrome launch site changed');
  // QUIET can appear while gpulock is acquired. Release it before waiting so
  // the owner measuring FPS is never blocked by our quiet-window guard.
  source=source.replace(old,'  if(cd8window.checkLaunchWindow()){releaseGpu();await cd8window.waitForWindow();return openGame(arguments[0]);}\n'+old);
  return {...result,source};
}
