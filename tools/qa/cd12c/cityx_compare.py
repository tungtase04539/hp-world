"""Inventory every generated file against shipped bytes, including gzip payloads."""
import pathlib,json,gzip,hashlib,sys
base=pathlib.Path(sys.argv[1]);draft=pathlib.Path(sys.argv[2]);out=pathlib.Path(sys.argv[3])
def sha(b):return hashlib.sha256(b).hexdigest()
def paths(a,b,p=''):
 if type(a)!=type(b):return [p]
 if isinstance(a,dict):return [p+'.'+k for k in a.keys()^b.keys()]+sum((paths(a[k],b[k],p+'.'+k)for k in a.keys()&b.keys()),[])
 if isinstance(a,list):return ([p+'.length']if len(a)!=len(b)else[])+sum((paths(x,y,p+f'[{i}]')for i,(x,y)in enumerate(zip(a,b))),[])
 return []if a==b else[p]
rows=[]
for p in sorted(draft.rglob('*')):
 if not p.is_file():continue
 rel=p.relative_to(draft);q=base/rel;a=q.read_bytes()if q.exists()else b'';b=p.read_bytes()
 r={'file':str(rel),'baseBytes':len(a),'draftBytes':len(b),'baseSHA256':sha(a),'draftSHA256':sha(b),'byteEqual':a==b}
 if p.name.endswith('.gz'):
  aa=gzip.decompress(a)if a else b'';bb=gzip.decompress(b);r.update(payloadEqual=aa==bb,basePayloadSHA256=sha(aa),draftPayloadSHA256=sha(bb))
  if aa!=bb:r['differingPaths']=paths(json.loads(aa),json.loads(bb))
 elif p.suffix=='.json'and a:r['differingPaths']=paths(json.loads(a),json.loads(b))
 rows.append(r)
r={'base':str(base),'draft':str(draft),'files':rows,'count':len(rows),'byteEqual':all(x['byteEqual']for x in rows),'cellPayloadsEqual':all(x.get('payloadEqual',True)for x in rows)}
out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(r,indent=2));print(json.dumps({k:v for k,v in r.items()if k!='files'}));print('differences',[(x['file'],x.get('differingPaths',[])[:10])for x in rows if not x['byteEqual']][:8])
