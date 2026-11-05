"""Lossless delta encoding for large diagnostic traces (stdlib only)."""
import gzip,json,os,re
from pathlib import Path

def events(path):
    tags={};previous=[0,0,0,0,0]
    for line in gzip.open(path,'rt'):
        r=json.loads(line)
        if r[0]=='delta':continue
        if r[0]=='tag':tags[r[1]]=r[2];continue
        if r[0]=='d':
            _,dm,dn,dt,tag,da,kind,value=r
            m,n,t,a,v=previous;m+=dm;n+=dn;t+=dt;a+=da
            v=(v*1664525+1013904223)&0xffffffff if value is None else value
            previous=[m,n,t,a,v]
            yield ['rnd',m,n,t,tags[tag],None if a==-1 else a,[None,'walk','bike','car'][kind],v]
        else:yield r

def compress(path):
    with gzip.open(path,'rt') as f:
        if json.loads(f.readline())[0]=='delta':return
    temp=path.with_suffix('.delta-tmp');tags={};previous=[0,0,0,0,0]
    with gzip.open(temp,'wt',compresslevel=9) as out:
        def put(r):out.write(json.dumps(r,separators=(',',':'))+'\n')
        put(['delta',1])
        for r in events(path):
            if r[0]!='rnd':put(r);continue
            _,m,n,t,tag,a,kind,v=r;a=-1 if a is None else a
            if tag not in tags:tags[tag]=len(tags);put(['tag',tags[tag],tag])
            pm,pn,pt,pa,pv=previous
            put(['d',m-pm,n-pn,t-pt,tags[tag],a-pa,[None,'walk','bike','car'].index(kind),None if v==(pv*1664525+1013904223)&0xffffffff else v])
            previous=[m,n,t,a,v]
    os.replace(temp,path)

if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('root');a=p.parse_args()
    for path in Path(a.root).glob('*/rng/*.jsonl.gz'):
        stem=path.name.removesuffix('.jsonl.gz');folder,cell=re.fullmatch(r'(.+)-(t\d+-(?:s|b)\d+)',stem).groups()
        meta=path.parent.parent/folder/(cell+'.run.json')
        if not meta.exists() or json.loads(meta.read_text())['exit']!=0:continue
        before=path.stat().st_size;compress(path);after=path.stat().st_size
        if before!=after:print(path,before,after,flush=True)
