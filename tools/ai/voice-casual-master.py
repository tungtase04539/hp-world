"""Master only revised clips. Enforce sentence pauses and write VI/EN sentence cues."""
import os
os.environ.update(OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1')
import difflib,importlib.util,json,pathlib,psutil,time,re,hashlib
import numpy as np
psutil.Process().nice(psutil.IDLE_PRIORITY_CLASS)
P=pathlib.Path('C:/Users/Admin/hp-world-work/ai33/pilot');D=P/'voice_casual'
spec=importlib.util.spec_from_file_location('post',P/'postprocess.py');post=importlib.util.module_from_spec(spec);spec.loader.exec_module(post)
original=post.run
def run(args):
 args=list(args)
 if args[0]=='ffmpeg':args[1:1]=['-threads','1','-filter_threads','1']
 return original(args)
post.run=run
def read(n):return json.loads((D/n).read_text(encoding='utf8'))
def save(n,v):(D/n).write_text(json.dumps(v,ensure_ascii=False,indent=2),encoding='utf8')
script=read('script.json');lookup={x['assetId']:x for x in script};jobs=read('length-production.json');out='length-postprocess-report.json'
report=read(out) if (D/out).exists() else []
def stamp(t):
 ms=round(t*1000);return f'{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d},{ms%1000:03d}'
while len(report)<len(jobs):
 try:
  rows=read('selected-results.json') if (D/'selected-results.json').exists() else read('length-production.json.results.json')
  qa=read('selected-qa.json') if (D/'selected-qa.json').exists() else read('length-production.json.results.json.qa.json')
 except (FileNotFoundError,json.JSONDecodeError):time.sleep(2);continue
 qmap={x['assetId']:x for x in qa}
 for r in rows:
  aid=r['job']['source'];x=lookup[aid];q=qmap.get(r['assetId'])
  done=next((z for z in report if z['assetId']==aid),None)
  if done and done['taskId']==r['taskId']:continue
  if not r.get('files') or not q:continue
  assert r['payload']['text']==x['tts_text']
  src=pathlib.Path(r['files'][0]);data=post.decode(src,1);cues=[];inserted=0.;boundaries=[];ws=q['words']
  # Align desired sentence tokens to independent ASR tokens; preserve every audio sample.
  target=re.findall(r'\w+',x['text'].lower());heard=[];owners=[]
  for i,w in enumerate(ws):
   for token in re.findall(r'\w+',w['word'].lower()):heard.append(token);owners.append(i)
  mapping={}
  for block in difflib.SequenceMatcher(None,target,heard,autojunk=False).get_matching_blocks():
   for k in range(block.size):mapping[block.a+k]=owners[block.b+k]
  count=0
  for sentence in x['subtitle_sentences'][:-1]:
   count+=len(re.findall(r'\w+',sentence['vi']))
   left=mapping.get(count-1);right=mapping.get(count)
   if right is None:
    following=[k for k in mapping if k>=count]
    if following:right=mapping[min(following)]
   if left is None and right is not None and right>0:left=right-1
   if left is None or right is None or right<=left:raise ValueError(f'Need sentence boundary review: {aid}')
   end=ws[left]['end'];start=ws[right]['start'];gap=max(0,start-end)
   at=(end+start)/2;add=max(0,.3-gap)
   boundaries.append(dict(at=at,add=add,next=start))
  for b in reversed(boundaries):
   at=round(b['at']*post.RATE);data=np.concatenate((data[:at],np.zeros((round(b['add']*post.RATE),1),np.float32),data[at:]))
  frame=480;blocks=np.pad(data,((0,(-len(data))%frame),(0,0))).reshape(-1,frame,1);active=np.flatnonzero(np.sqrt(np.mean(blocks**2,axis=(1,2)))>.004)
  trim_start=max(0,active[0]*frame-1920)/post.RATE
  adjusted=src
  if boundaries:
   folder=D/'sentence-pauses';folder.mkdir(exist_ok=True);pcm=folder/(aid+'.f32');adjusted=folder/(aid+'.wav');post.save_pcm(pcm,data);post.ff('-f','f32le','-ar',post.RATE,'-ac',1,'-i',pcm,'-c:a','pcm_s24le',adjusted);pcm.unlink()
  asset={**x,'kind':'voice','voice_id':r['payload']['voice_id'],'settings':r['payload']['voice_settings'],'targetLufs':-16,'bitrate':'32k','files':[str(adjusted)],'taskId':r['taskId']}
  rendered=post.render(asset,D);duration=rendered['outputs']['mp3']['duration'];cursor=0.;shift=0.
  for i,sentence in enumerate(x['subtitle_sentences']):
   end=duration if i==len(x['subtitle_sentences'])-1 else max(cursor,(boundaries[i]['at']+shift+boundaries[i]['add']/2-trim_start))
   cues.append(dict(start=cursor,end=end,**sentence));cursor=end
   if i<len(boundaries):shift+=boundaries[i]['add']
  rendered.update(original_files=r['files'],sentence_cues=cues,sentence_pause_min_seconds=.3 if boundaries else None)
  subs=D/'subtitles';subs.mkdir(exist_ok=True)
  for lang in ['vi','en']:
   (subs/f'{aid}.{lang}.srt').write_text('\n\n'.join(f"{i}\n{stamp(c['start'])} --> {stamp(c['end'])}\n{c[lang]}" for i,c in enumerate(cues,1))+'\n',encoding='utf8')
  if done:report.remove(done)
  report.append(rendered);save(out,report);print('MASTER',aid,round(duration,3),flush=True)
 time.sleep(2)
print('MASTER COMPLETE',len(report),flush=True)
