"""Build 150-ID and 10-pair reels after all selected clips pass mastering."""
import os
os.environ.update(OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1')
import importlib.util,json,pathlib,psutil,shutil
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
script=json.loads((D/'script.json').read_text(encoding='utf8'));report=json.loads((D/'length-postprocess-report.json').read_text(encoding='utf8'));selected=json.loads((D/'selected-results.json').read_text(encoding='utf8'))
assert len(report)==len(script)==len(selected)==150
rm={x['assetId']:x for x in report}
assert all(rm[x['job']['source']]['taskId']==x['taskId'] for x in selected)
def reel(name,items):
 pieces=[];timeline=[];cursor=0.
 for aid,version in items:
  if pieces:
   gap=.45 if version=='all' else (.55 if version=='new' else .85)
   pieces.append(np.zeros((round(gap*post.RATE),2),np.float32));cursor+=gap
  file=(P/'voice_v2_prev/voice' if version=='old' else D/'voice')/(aid+'.mp3')
  y=post.decode(file,2);pieces.append(y);timeline.append(dict(assetId=aid,version=version,start=cursor,end=cursor+len(y)/post.RATE));cursor+=len(y)/post.RATE
 pcm=D/'_master'/f'{name}.f32';post.save_pcm(pcm,np.concatenate(pieces));raw=D/f'raw-{name}.mp3'
 post.ff('-f','f32le','-ar',post.RATE,'-ac',2,'-i',pcm,'-c:a','libmp3lame','-b:a','128k',raw);pcm.unlink()
 stats=post.measure(raw,-16);gain=-16-float(stats['input_i'])
 limited=False
 for attempt in range(5):
  filt=f'volume={gain}dB'+(',alimiter=limit=0.70:attack=1:release=50:level=false:latency=true' if limited else '')
  post.ff('-i',raw,'-af',filt,'-c:a','libmp3lame','-b:a','128k',P/f'{name}.mp3')
  stats=post.measure(P/f'{name}.mp3',-16)
  if float(stats['input_tp'])>-1:limited=True
  elif abs(float(stats['input_i'])+16)<.15:break
  gain+=-16-float(stats['input_i'])
 assert abs(float(stats['input_i'])+16)<.3 and float(stats['input_tp'])<=-1
 (D/f'{name}-timeline.json').write_text(json.dumps(timeline,indent=2),encoding='utf8')
 return dict(seconds=cursor,lufs=float(stats['input_i']),truePeakDbtp=float(stats['input_tp']),gainDb=gain,peakLimiter=limited)
ab=[3,7,33,35,38,40,63,83,127,136]
qc=dict(full=reel('reel_voice_v3',[(x['assetId'],'all') for x in script]),ab=reel('reel_voice_casual_AB',[(f'hp_voice_{n:03d}',v) for n in ab for v in ['old','new']]))
(D/'reel-qc.json').write_text(json.dumps(qc,indent=2),encoding='utf8')
for x in script:
 for ext in ['mp3','ogg']:
  src=D/'voice'/f"{x['assetId']}.{ext}"
  for dest in [P/'voice',P/'voice_v2/voice']:shutil.copy2(src,dest/src.name)
for dst in [P/'script.json',P/'voice_v2/script.json']:dst.write_text(json.dumps(script,ensure_ascii=False,indent=2),encoding='utf8')
shutil.copytree(D/'subtitles',P/'voice_v2/subtitles',dirs_exist_ok=True)
print(qc,flush=True)
