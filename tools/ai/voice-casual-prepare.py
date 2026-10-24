"""Prepare the length-aware revision; reuse matching prior requests without resubmission."""
import copy,hashlib,json,pathlib,re,collections,statistics
P=pathlib.Path('C:/Users/Admin/hp-world-work/ai33/pilot');D=P/'voice_casual';D.mkdir(exist_ok=True)
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def save(n,x):(D/n).write_text(json.dumps(x,ensure_ascii=False,indent=2),encoding='utf8')
old=read(P/'voice_v2_prev/script.json');voices=read(P/'voice_v2_prev/selected-voices.json')
lines={}
for line in pathlib.Path('docs/ai/voice-casual-lines.txt').read_text(encoding='utf-8-sig').splitlines():
 n,vi,en=line.split('|');lines[int(n)]=(vi,en)
tags={14:'startled',29:'startled',30:'startled',35:'curious',54:'warmly',83:'sighs',91:'sighs',97:'startled',109:'warmly',148:'softly'}
scenarios={}
for name,ids in dict(collision=[3,4,31,32],near_miss=[1,2,9,10,14,17,18,29,30],blocked=[5,6,13,15,16,21,22],horn=[7,8,12],passing_vehicle=[11,19,20,23,24],yield_curb=[25,26,27,28]).items():
 for n in ids:scenarios[n]=name
new=copy.deepcopy(old)
scenario_variants=collections.Counter()
for n,x in enumerate(new,1):
 vi,en=lines[n];tag=tags.get(n)
 x.update(text=vi,subtitle_vi=vi,subtitle_en=en,version=3,audio_tags=[tag] if tag else [],emotion=tag or 'conversational',tts_text=(f'[{tag}] ' if tag else '')+vi)
 x['nl_intentional']=[p for p in x['nl_intentional'] if re.search(r'\b'+re.escape(p['to'])+r'\b',vi,re.I)]
 swaps={13:('lối','nối'),21:('này','lày'),32:('nào','lào'),37:('lát','nát'),43:('này','lày'),53:('lại','nại'),58:('nói','lói'),63:('nóng','lóng'),66:('nóng','lóng'),71:('này','lày'),76:('nước','lước'),85:('nắng','lắng'),91:('lạnh','nạnh'),94:('lát','nát'),95:('lên','nên')}
 if n in swaps and re.search(r'\b'+re.escape(swaps[n][1])+r'\b',vi,re.I):
  a,b=swaps[n];x['nl_intentional']=[{'from':a,'to':b}]
 x['situation']='road_reaction' if n<=32 else 'passing_greeting' if n<=44 else 'clicked_conversation' if n<=62 else 'street_call' if n<=82 else 'weather_mutter' if n<=102 else x['group']
 if n<=32:
  scenario=scenarios[n];scenario_variants[scenario]+=1
  x.update(previousIdeaId=x['ideaId'],previousVariant=x['variant'],ideaId='traffic_'+scenario,variant=scenario_variants[scenario],reaction_scenario=scenario)
 vi_parts=[s.strip() for s in re.findall(r'[^.!?]+[.!?]?',vi) if s.strip()]
 en_parts=[s.strip() for s in re.findall(r'[^.!?]+[.!?]?',en) if s.strip()]
 assert len(vi_parts)==len(en_parts),(n,vi_parts,en_parts)
 x['subtitle_sentences']=[dict(vi=a,en=b) for a,b in zip(vi_parts,en_parts)]
 x['sentence_break']='punctuation_pause' if len(vi_parts)>1 else 'single_sentence'
 # Content, voice and settings determine reuse, never the source filename alone.
changes=[dict(assetId=b['assetId'],before=a,after=b) for a,b in zip(old,new) if a['tts_text']!=b['tts_text'] or a['subtitle_en']!=b['subtitle_en']]
existing=[]
for f in D.glob('*.results.json'):
 if f.name.startswith('length-'):continue
 existing.extend(read(f))
jobs=[];reused=[]
for c in changes:
 x=c['after'];v=voices[x['role']];payload=dict(text=x['tts_text'],voice_id='elevenlabs_'+v['id'],model_id='eleven_v3',language='vi',voice_settings=dict(stability=v['stability'],similarity_boost=.75,style=0))
 matches=[r for r in existing if r.get('status')=='done' and r.get('files') and r.get('payload')==payload]
 aid='casual_len_'+x['assetId']+'_'+hashlib.sha256(json.dumps(payload,sort_keys=True).encode()).hexdigest()[:8]
 j=dict(assetId=aid,source=x['assetId'],role=x['role'],group=x['group'],nl_intentional=x['nl_intentional'],payload=payload)
 jobs.append(j)
 if matches:
  r=copy.deepcopy(matches[-1]);r.update(assetId=aid,job=j);reused.append(r)
save('script.json',new);save('changes.json',changes);save('production.json',jobs);save('length-production.json',jobs)
if not (D/'length-production.json.results.json').exists():save('length-production.json.results.json',reused)
print('changed',len(changes),'prior requests reused',len(reused),'new requests',len(jobs)-len(reused))
