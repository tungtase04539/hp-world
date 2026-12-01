"""Verify allowed patch/evidence scope, export chronological commits, inventory."""
import pathlib,subprocess,json,gzip,hashlib,os
root=pathlib.Path('/work/repo');evidence=pathlib.Path('/work/evidence');out=evidence/'e3'
base=subprocess.check_output(['git','rev-list','--max-parents=0','HEAD'],cwd=root,text=True).strip()
files=subprocess.check_output(['git','diff','--name-only',base],cwd=root,text=True).splitlines()
allowed={'KNOWLEDGE.md','docs/E3_REPORT.md','tools/qa/cd10/target_graph.mjs'}
bad=[x for x in files if x not in allowed and not x.startswith('tools/qa/cd12c/') and not(x.startswith('tests/net/traffic_cd12c_')and x.endswith(('.test.mjs','.json')))]
assert not bad,bad
assert not subprocess.check_output(['git','diff','--name-only',base,'--','js','tools/process_osm.mjs','content/cityx','tests/net/traffic_cd9_stopbar.test.mjs'],cwd=root)
old=subprocess.check_output(['git','show',base+':KNOWLEDGE.md'],cwd=root);assert(root/'KNOWLEDGE.md').read_bytes().startswith(old)
commits=subprocess.check_output(['git','rev-list','--reverse',base+'..HEAD'],cwd=root,text=True).splitlines();rows=[]
for c in commits:
 body=subprocess.check_output(['git','show','-s','--format=%B',c],cwd=root,text=True);assert body.rstrip().endswith('Co-Authored-By: gpt-6-astra <noreply@openai.com>'),c
 rows.append({'hash':c,'subject':body.splitlines()[0]})
(out/'commit-ledger.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2))
with gzip.open(out/'chronological-series.patch.gz','wb')as f:f.write(subprocess.check_output(['git','format-patch','--stdout',base+'..HEAD'],cwd=root))
# Product patches are rejected, not advertised as kept. Each original attempted
# product commit remains separately exported, along with every actual revert.
pieces=evidence/'pieces';pieces.mkdir(exist_ok=True)
for i,row in enumerate(rows):
 if row['subject'].startswith(('fix(mapdata):','fix(roadnet):','revert(mapdata):','revert(roadnet):')):
  name=f'{i+1:02d}-'+('reverted-attempt'if row['subject'].startswith('fix(')else'revert')+'-'+row['hash'][:7]+'.patch.gz'
  with gzip.open(pieces/name,'wb')as f:f.write(subprocess.check_output(['git','format-patch','-1','--stdout',row['hash']],cwd=root))
(out/'piece-dispositions.json').write_text(json.dumps({'keptProductPieces':[],'allProductAttemptsReverted':True,'chronologicalCommits':len(rows)},indent=2))
status=subprocess.check_output(['git','status','--porcelain'],cwd=root,text=True)
assert not status,status
# Write the package check before hashing it. The inventory and the active
# redirected package log cannot include their own final hashes.
excluded={'e3/inventory.json','e3/logs/package.log'}
(out/'checks').mkdir(exist_ok=True)
(out/'checks/final-package.json').write_text(json.dumps({'base':base,'head':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),'allowedFiles':files,'gitStatus':status,'runtimeIdentity':True,'inventory':'e3/inventory.json','inventoryExclusions':sorted(excluded)},indent=2))
records=[]
for p in sorted(evidence.rglob('*')):
 if p.is_symlink():raise AssertionError('unexpected evidence symlink '+str(p))
 if not p.is_file():continue
 rel=p.relative_to(evidence)
 assert len(str(rel).encode())<=240 and all(len(part.encode())<=99 for part in rel.parts),str(rel)
 if str(rel)in excluded:continue
 records.append({'file':str(rel),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
size=sum(r['bytes']for r in records);assert size<200*1024*1024,size
(out/'inventory.json').write_text(json.dumps({'files':records,'totalBytes':size},indent=1))
print(json.dumps({'commits':len(rows),'files':len(files),'evidenceFiles':len(records),'evidenceBytes':size,'gitStatus':status}))
