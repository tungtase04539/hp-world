"""Independent, unprompted medium STT. CPU int8, two threads, Windows idle priority."""
import os
os.environ.update(CUDA_VISIBLE_DEVICES='-1',OMP_NUM_THREADS='2',OPENBLAS_NUM_THREADS='1')
import glob,json,pathlib,sys,time,re,unicodedata
import psutil
psutil.Process().nice(psutil.IDLE_PRIORITY_CLASS)
from faster_whisper import WhisperModel
P=pathlib.Path('C:/Users/Admin/hp-world-work/ai33/pilot')
sys.path.insert(0,str(P/'voice_v2_prev'))
from pronunciation import dialect_wer
model_name=sys.argv[2] if len(sys.argv)>2 else 'medium'
assert model_name in ['medium','large-v2']
model=WhisperModel(glob.glob(f'C:/Users/Admin/.cache/huggingface/hub/models--guillaumekln--faster-whisper-{model_name}/snapshots/*')[0],device='cpu',compute_type='int8',cpu_threads=2,num_workers=1,local_files_only=True)
src=pathlib.Path(sys.argv[1]);out=pathlib.Path(str(src)+'.qa.json');results=json.loads(out.read_text(encoding='utf-8')) if out.exists() else []
wanted={j['assetId'] for j in json.loads(pathlib.Path(str(src).replace('.results.json','')).read_text(encoding='utf-8'))}
while not wanted.issubset({q['assetId'] for q in results}):
 try: rows=json.loads(src.read_text(encoding='utf-8'))
 except (FileNotFoundError,json.JSONDecodeError):time.sleep(3);continue
 for r in rows:
  if r['assetId'] not in wanted or not r.get('files') or any(x['assetId']==r['assetId'] for x in results):continue
  segments,_=model.transcribe(r['files'][0],language='vi',beam_size=5,vad_filter=False,condition_on_previous_text=False,word_timestamps=model_name=='medium')
  segments_list=list(segments)
  transcript=' '.join(s.text for s in segments_list).strip()
  tags=re.findall(r'\[([^]]+)\]',r['payload']['text'])
  spoken_tags=[tag for tag in tags if tag.lower() in transcript.lower()]
  x=dict(assetId=r['assetId'],text=r['payload']['text'],transcript=transcript,wer=dialect_wer(r['payload']['text'],transcript,r['job']['nl_intentional']),spoken_tags=spoken_tags,device='cpu',priority='idle',threads=2,model=model_name,prompt=None,words=[dict(word=w.word,start=w.start,end=w.end) for seg in segments_list for w in (seg.words or [])])
  results.append(x);out.write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8');print(x['assetId'],round(x['wer'],3),transcript,flush=True)
 time.sleep(2)
