"""Source-bound post-revert checks; never run browsers beside simulations."""
import pathlib,subprocess,os,time,json,gzip,hashlib
root=pathlib.Path('/work/repo');out=pathlib.Path('/work/evidence/e3');env={**os.environ,'CD9_EVIDENCE':str(out),'CD9_SOURCES':'/work/e3-sources','NODE_OPTIONS':'--max-old-space-size=512'}
def run(name,cmd):
 with (out/'logs'/f'{name}.log').open('w')as log:r=subprocess.run(cmd,cwd=root,env=env,stdout=log,stderr=subprocess.STDOUT)
 (out/(name+'-exit.json')).write_text(json.dumps({'command':cmd,'exit':r.returncode}));return r.returncode
while not (out/'cityx-regeneration-complete.json').exists():time.sleep(30)
run('cityx-audit',['node','--max-old-space-size=512','--import','./tests/net/register.mjs','tools/qa/traffic_cd9_cityx_audit.mjs','--evidence',str(out/'cityx-audit.json')])
run('cityx-junctions',['node','--max-old-space-size=512','--import','./tests/net/register.mjs','tools/qa/cd12c/cityx_junctions.mjs',str(out/'cityx-junctions.json')])
run('waterbfs',['node','--max-old-space-size=512','tools/waterbfs.mjs'])
run('mapdata-repro',['node','--max-old-space-size=512','--test','--test-reporter=tap','tests/mapdata_repro.test.mjs'])
run('final-geometry',['node','--max-old-space-size=512','--import','./tests/net/register.mjs','tools/qa/cd12c/base_tables.mjs','--out',str(out/'final-tables.json')])
a=json.loads((root/'tests/net/traffic_cd12c_base_tables.json').read_text());b=json.loads((out/'final-tables.json').read_text())
g={'base':{k:a[k]for k in ['tiles','signalLines','poles','exports']},'final':{k:b[k]for k in ['tiles','signalLines','poles','exports']},'changedTiles':[k for k in a['tiles'].keys()|b['tiles'].keys()if a['tiles'].get(k)!=b['tiles'].get(k)]}
(out/'geometry_hash.json').write_text(json.dumps(g,indent=2))
for name,tp in [('b9','1340,283,0,1.48,90'),('b7','-1460,475,0,1.48,110'),('ref42','-55,170,1.57,0.35,35')]:
 run('shot-final-'+name,['node','/opt/box/game-shot.mjs','--out',str(out/'shots'),'--w','640','--h','360','--time','10','--teleport',tp,'--shots','1','--name','e3-final-'+name])
(out/'final-checks-complete.json').write_text('{"complete":true}\n')
# Quiet CPU gate only after every functional test/browser job has ended.
while not (out/'tests/e3-final-strict.json').exists()or not json.loads((out/'tests/e3-final-strict.json').read_text()).get('complete'):time.sleep(30)
run('cpu',['python3','tools/qa/cd10/perf.py','e3','--before','/work/e3-sources/base-repro','--after','/work/e3-sources/e3-restored','--tiers','1,2','--pairs','4,4'])
