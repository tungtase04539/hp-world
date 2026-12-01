"""Audit every line against its trigger, not just its broad content group."""
import collections,json,pathlib,re,statistics,sys
P=pathlib.Path('C:/Users/Admin/hp-world-work/ai33/pilot');D=P/'voice_casual'
def read(p):return json.loads(p.read_text(encoding='utf8'))
def words(s):return re.findall(r'\b[\w]+\b',s,re.UNICODE)
def audit():
 new=read(D/'script.json');old=read(P/'voice_v2_prev/script.json');by=collections.defaultdict(list);errors=[]
 for a,b in zip(old,new):
  s=b['situation'];wc=len(words(b['text']));parts=b['subtitle_sentences'];counts=[len(words(x['vi'])) for x in parts]
  limit=5 if s=='road_reaction' else 6 if s in ['passing_greeting','street_call','weather_mutter'] else 12 if s=='clicked_conversation' else None
  if limit and (wc>limit or wc<(1 if s=='road_reaction' else 2)):errors.append((b['assetId'],wc,limit))
  if s=='clicked_conversation' and len(parts)>2:errors.append((b['assetId'],'too many sentences'))
  if not limit and max(counts)>10:errors.append((b['assetId'],'sentence exceeds 10',counts))
  assert b['text']==b['subtitle_vi']
  if b['group'] in ['tutorial','task']:assert not b['nl_intentional']
  assert len(b['nl_intentional'])<=1
  for pair in b['nl_intentional']:
   assert '?' not in pair['from']+pair['to']
   assert re.search(r'\b'+re.escape(pair['to'])+r'\b',b['text'],re.I)
  for k in ['role','group','tutorialSource','tutorialStep','tutorialPhase','speaker_context']:
   assert a.get(k)==b.get(k),(b['assetId'],k)
  by[s].append((len(words(a['text'])),wc,max(counts)))
 scenarios=collections.defaultdict(list)
 for b in new:
  if 'reaction_scenario' in b:scenarios[b['reaction_scenario']].append(b['text'])
 assert all(len(set(v))>=3 for v in scenarios.values())
 rows=[]
 for s,v in by.items():
  def stats(vals):return dict(min=min(vals),median=statistics.median(vals),max=max(vals),histogram=dict(sorted(collections.Counter(vals).items())))
  rows.append(dict(situation=s,count=len(v),before=stats([x[0] for x in v]),after=stats([x[1] for x in v]),max_sentence_after=max(x[2] for x in v)))
 out=dict(rows=rows,errors=errors,scenarios=dict(scenarios),counting='Vietnamese whitespace syllables; punctuation and tags excluded')
 (D/'length-audit.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
 print(json.dumps(out,ensure_ascii=False,indent=2));assert not errors,errors
if __name__=='__main__':audit()
