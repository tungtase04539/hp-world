"""Source boundary and proof checks, written durably before reporting."""
import argparse,gzip,hashlib,json,re,subprocess,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import ROOT,OUT,BASE,save,digest
p=argparse.ArgumentParser();p.add_argument('--static-only',action='store_true');args=p.parse_args()
def git(*args):return subprocess.check_output(['git',*args],cwd=ROOT,text=True)
base=git('show',BASE+':js/traffic.js');final=(ROOT/'js/traffic.js').read_text()
allowed=[(479,497),(555,560),(659,680),(800,847),(863,864),(1095,1096),(1195,1201),(1209,1209),(1335,1335)]
hunks=[]
for m in re.finditer(r'^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@',git('diff','-U0',BASE,'--','js/traffic.js'),re.M):
 start=int(m[1]);count=int(m[2] or 1);end=start+max(count,1)-1
 hunks.append({'start':start,'count':count,'allowed':any(start>=lo-(count==0) and end<=hi for lo,hi in allowed)})
paths=git('diff','--name-only',BASE).splitlines()
def permitted(s):return s in ['js/traffic.js','docs/E1c_REPORT.md','KNOWLEDGE.md','tests/net/traffic_cd12e_fixture.mjs'] or s.startswith('tools/qa/cd12e/') or bool(re.fullmatch(r'tests/net/traffic_cd12e_.*\.test\.mjs',s))
knowledge=git('show',BASE+':KNOWLEDGE.md');new=(ROOT/'KNOWLEDGE.md').read_text()
static={'base':BASE,'paths':paths,'allowedPaths':all(map(permitted,paths)),'runtimeHunks':hunks,
 'knowledgeAppendOnly':new.startswith(knowledge) and new[len(knowledge):].lstrip().startswith('## E1c (2026-11-05)'),
 'courtUnchanged':base[base.index('  function courtWait('):base.index('  function stepCrossing(')]==final[final.index('  function courtWait('):final.index('  // Only impossible signal')],
 'replanThroughStepUnchanged':base[base.index('    if(a.progressAt==null)'):base.index('  function writeInstances(')]==final[final.index('    if(a.progressAt==null)'):final.index('  function writeInstances(')],
 'rnd':[base.count('rnd()'),final.count('rnd()')],'MathRandom':[base.count('Math.random'),final.count('Math.random')],
 'baseRuntimeHash':hashlib.sha256(base.encode()).hexdigest(),'runtimeHash':digest(ROOT/'js/traffic.js'),'diffStat':git('diff','--stat',BASE),
 'protectedUnchanged':not git('diff',BASE,'--','js/traffic_control.js','js/roadnet.js','js/npc4.js','js/mapdata.js','js/buildings_real.js')}
static['pass']=all(static[k] for k in ['allowedPaths','knowledgeAppendOnly','courtUnchanged','replanThroughStepUnchanged','protectedUnchanged']) and all(h['allowed'] for h in hunks) and static['rnd']==[33,33] and static['MathRandom']==[1,1]
save(OUT/'analysis/static.json',static)
if args.static_only:print('static',static['pass']);raise SystemExit(not static['pass'])
rows=[]
for p in sorted((OUT/'lockstep').glob('*.json.gz')):
 d=json.load(gzip.open(p,'rt'));target='-211.000,116.000'
 other=lambda r:[e for e in r['longWaits'] if 'window infeasible' not in e['causes']]
 infeasible=[e for e in d['after']['longWaits'] if 'window infeasible' in e['causes']]
 r={'file':p.name,'center':d['center'],'tier':d['tier'],'seed':d['seed'],'first':d['first'],
  'complete':d['updates']==18000,'runtimeBound':d['after']['sourceHash']==static['runtimeHash'] and d['base']['sourceHash']==static['baseRuntimeHash'],
  'targetBase':d['base']['junctions'].get(target,{}).get('max'),'targetAfter':d['after']['junctions'].get(target,{}).get('max'),
  'infeasibleLongWaits':infeasible,'otherLongWaitsEqual':other(d['base'])==other(d['after']),
  'otherLongWaits':other(d['after']),'newOverlaps':d['newOverlaps'],'baseSharedOverlaps':d['baseSharedOverlaps']}
 r['pass']=not r['first'] and r['complete'] and r['runtimeBound'] and not infeasible and r['otherLongWaitsEqual'] and not r['newOverlaps'] and (r['targetAfter'] is None or r['targetAfter']<=61)
 rows.append(r)
plan=json.load(gzip.open(OUT/'plan.json.gz','rt'))['plan']
expected={(tuple([-5,72]),tier,seed) for tier in [1,3] for seed in [1,2,3]}
expected|={(tuple(center),tier,'default') for center in [[-211,116],[-541,-470]]+[plan[i]['center'] for i in [13,25,8]] for tier in [1,3]}
actual={(tuple(r['center']),r['tier'],r['seed']) for r in rows}
result={'rows':rows,'pass':len(rows)==16 and actual==expected and all(r['pass'] for r in rows),'requiredCoverage':actual==expected,'staticPass':static['pass']}
save(OUT/'analysis/lockstep-validation.json.gz',result)
print(json.dumps({'rows':len(rows),'pass':result['pass'],'static':static['pass'],'failed':[r['file'] for r in rows if not r['pass']]}))
raise SystemExit(not(result['pass'] and static['pass']))
