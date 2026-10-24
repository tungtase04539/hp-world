"""Select compatible takes; request one bounded retake for a clear mismatch or a slow reaction."""
import copy,json,pathlib,sys
P=pathlib.Path('C:/Users/Admin/hp-world-work/ai33/pilot');D=P/'voice_casual'
def read(n):return json.loads((D/n).read_text(encoding='utf8'))
def save(n,x):(D/n).write_text(json.dumps(x,ensure_ascii=False,indent=2),encoding='utf8')
rows=read('length-production.json.results.json');qa=read('length-production.json.results.json.qa.json');qm={x['assetId']:x for x in qa};report=read('length-postprocess-report.json');rm={x['assetId']:x for x in report}
jobs=read('length-production.json');targets={j['source']:j for j in jobs}
if sys.argv[1]!='prepare-early':
 assert len(report)==150 and len(qa)>=150
 assert {r['job']['source'] for r in rows}==set(targets)
if sys.argv[1] in ['prepare','prepare-early']:
 picks=[]
 for r in rows:
  if r['assetId'] not in qm or r['job']['source'] not in rm:continue
  if r['payload']!=targets[r['job']['source']]['payload']:continue
  q=qm[r['assetId']];m=rm[r['job']['source']]
  slow=m['group']=='traffic' and m['outputs']['mp3']['duration']>1.55
  if q['wer']>=.25 or q['spoken_tags'] or slow:
   j=copy.deepcopy(r['job']);j['assetId']='retake_'+j['assetId'];j['reason']=dict(wer=q['wer'],slow_reaction=slow,duration=m['outputs']['mp3']['duration']);picks.append(j)
 save('length-retakes.json',picks);print('Retakes',len(picks))
else:
 takes=read('length-retakes.json.results.json');tqa=read('length-retakes.json.results.json.qa.json');qm.update({x['assetId']:x for x in tqa})
 if (D/'length-fixes.json.results.json').exists():
  takes+=read('length-fixes.json.results.json');qm.update({x['assetId']:x for x in read('length-fixes.json.results.json.qa.json')})
 # Length measured on decoded, trimmed raw speech for every retake before selection.
 import importlib.util,psutil
 psutil.Process().nice(psutil.IDLE_PRIORITY_CLASS)
 spec=importlib.util.spec_from_file_location('post',P/'postprocess.py');post=importlib.util.module_from_spec(spec);spec.loader.exec_module(post)
 chosen=[];selected=[]
 for j in jobs:
  candidates=[x for x in rows+takes if x['job']['source']==j['source'] and x['payload']==j['payload']]
  assert candidates,j['source']
  def score(x):
   q=qm[x['assetId']];duration=len(post.voice_trim(post.decode(x['files'][0],1)))/post.RATE
   x['trimmedSeconds']=duration
   return (bool(q['spoken_tags']),duration>1.55 if x['job']['group']=='traffic' else False,q['wer'],duration)
  best=min(candidates,key=score);chosen.append(best);selected.append(qm[best['assetId']])
  print(best['job']['source'],'take',best['assetId'],'WER',qm[best['assetId']]['wer'],'seconds',best['trimmedSeconds'])
 assert not any(x['spoken_tags'] for x in selected)
 save('selected-results.json',chosen);save('selected-qa.json',selected)
 tasks={x['job']['source']:x['taskId'] for x in chosen};save('length-postprocess-report.json',[m for m in report if tasks[m['assetId']]==m['taskId']])
