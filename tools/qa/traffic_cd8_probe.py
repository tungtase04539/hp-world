"""Short serial adjacent optimization pairs; never a CD3 acceptance substitute."""
import argparse,json
from traffic_cd8_run import OUT,EVIDENCE,launch,dump
from traffic_cd8_perf import read,values

def main(before,after):
    active=[]
    for p in OUT.glob('src-*/**/*.run.json'):
        d=json.loads(p.read_text(encoding='utf-8'))
        if d.get('exit') is None:active.append(d['id'])
    assert not active,active
    pairs=[]
    for tier in [1,3]:
        for pair in range(4):
            order=[before,after]
            if pair%2:order.reverse()
            result={}
            for source in order:
                prefix=OUT/source/f'probe-{before}-vs-{after}/t{tier}-p{pair}'
                launch({'id':prefix.relative_to(OUT).as_posix(),'prefix':str(prefix),'kind':'timed-probe','timed':True,
                    'command':['node','--expose-gc','--import','./tests/net/register.mjs',str(EVIDENCE/'cd5/memtour_fixed.mjs'),str(OUT/source/'js'),'10','12',str(prefix)+'.json'],
                    'env':{'HP_TIER':str(tier),'TRAFFIC_FIXED_TOUR':str(EVIDENCE/'cd5/perf-final3/tour.json')}})
                result[source]=read(prefix)
            pairs.append({'tier':tier,'pair':pair,'order':order,'before':before,'after':after,
                'values':{s:values(d) for s,d in result.items()},'stateHashes':{s:d['stateHash'] for s,d in result.items()},
                'sameStateHash':result[before]['stateHash']==result[after]['stateHash']})
            dump(OUT/f'PROBE-{before}-{after}.json',pairs)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('before');p.add_argument('after');a=p.parse_args();main(a.before,a.after)
