"""Compare full RNG event sequences, preserving caller, identity and sim time."""
from common import *
import argparse,gzip,json,itertools,collections,re
from e1af_trace_codec import events

def read_trace(path):
    draws=collections.defaultdict(list);releases=collections.defaultdict(list)
    try:
        for row in events(path):
            if row[0]=='rnd':draws[row[1]].append(row)
            elif row[0]=='release':releases[row[1]].append(row)
    except EOFError:pass # A running cheap probe can be inspected, never certified.
    return draws,releases

def draw_stream(path,stats):
    for r in events(path):
        m=r[1]
        st=stats.setdefault(m,{'count':0,'releases':[],'firstDecision':None})
        if r[0]=='release':st['releases'].append(r)
        if r[0]!='rnd':continue
        st['count']+=1
        if st['firstDecision'] is None and r[4].startswith('chooseNext') and any(x[3]==r[5] and x[2]<=r[3] for x in st['releases']):st['firstDecision']=r
        yield r

def compare(before,after):
    rows=[]
    for path in sorted((OUT/after/'rng').glob('*.gz')):
        other=OUT/before/'rng'/path.name
        if not other.exists():continue
        folder,cell=re.fullmatch(r'(.+)-(t\d+-(?:s|b)\d+)\.jsonl\.gz',path.name).groups()
        metas=[OUT/l/folder/(cell+'.run.json') for l in [before,after]]
        if any(not p.exists() or json.loads(p.read_text())['exit']!=0 for p in metas):continue
        a={};b={};firsts={};offsets=collections.Counter()
        try:
            for u,v in itertools.zip_longest(draw_stream(other,a),draw_stream(path,b)):
                m=(v or u)[1];i=offsets[m];offsets[m]+=1
                if u!=v and m not in firsts:firsts[m]=(i,u,v)
        except EOFError:
            continue # incomplete running traces never enter acceptance
        for module in sorted(set(a)|set(b)):
            x=a.get(module,{});y=b.get(module,{})
            first=firsts.get(module);rs=y.get('releases',[]);first_decision=y.get('firstDecision')
            rows.append({'file':path.name,'module':module,'counts':[x.get('count',0),y.get('count',0)],'equal':first is None,
              'first':first,'firstRelease':rs[0] if rs else None,'firstPostReleaseDecision':first_decision,
              'firstIsPostReleaseDecision':bool(first and first_decision and first[2]==first_decision),'releases':len(rs)})
    return rows

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('before');p.add_argument('after');a=p.parse_args()
    rows=compare(a.before,a.after)
    save(OUT/'analysis'/f'{a.before}-{a.after}-rng.json.gz',rows)
    print(json.dumps({'modules':len(rows),'equal':sum(r['equal'] for r in rows),'firstIsPostReleaseDecision':sum(r['firstIsPostReleaseDecision'] for r in rows),'divergences':[r for r in rows if not r['equal']][:8]},ensure_ascii=False))
