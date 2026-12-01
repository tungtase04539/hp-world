"""Wait for the whole probe batch, then run the two offline CITYX regenerations."""
import pathlib,subprocess,time,os,sys
root=pathlib.Path('/work/repo');out=pathlib.Path('/work/evidence/e3')
labels=['e3-b9','e3-b7','e3-ref42','e3-all-attempt']
while not all((out/l/'probe-complete.json').exists()for l in labels):time.sleep(30)
for name,source in [('base','/work/e3-base'),('candidate','/work/repo')]:
 draft='/work/e3-cityx-'+name
 with (out/'logs'/('cityx-'+name+'.log')).open('w')as log:
  code=subprocess.call(['node','--max-old-space-size=1536','--import','./tests/net/register.mjs','tools/gen_cityx.mjs','--csv','/work/attach/J9F-in/ov_cityx.csv','--out',draft],cwd=source,stdout=log,stderr=subprocess.STDOUT,env={**os.environ,'NODE_OPTIONS':'--max-old-space-size=1536'})
 if code:raise SystemExit(code)
 subprocess.run(['python3','tools/qa/cd12c/cityx_compare.py',str(root/'content/cityx'),draft,str(out/('cityx-'+name+'-reproduction.json'))],cwd=root,check=True)
 # Preserve only generated manifest for a permitted exact-copy decision.
 import shutil
 shutil.copy2(pathlib.Path(draft)/'manifest.json',out/('cityx-'+name+'-manifest.json'))
 shutil.rmtree(draft)
(out/'cityx-regeneration-complete.json').write_text('{"complete":true}\n')
