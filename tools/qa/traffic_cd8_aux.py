"""Guarded repeats of CD5 sweep drift and approach-326 checks."""
import argparse
from traffic_cd8_run import OUT,EVIDENCE,MAIN,dump,instrument,launch
from traffic_cd8_analyze import items

def main(source):
    dest=OUT/source/'aux';jobs=[]
    for index,(x,z) in enumerate([(-5,72),(150,-455),(260,450)]):
        prefix=dest/f'sweep-{index}'
        jobs.append({'id':prefix.relative_to(OUT).as_posix(),'prefix':str(prefix),'kind':'sweep',
            'command':['node','--max-old-space-size=512','--import','./tests/net/register.mjs',str(EVIDENCE/'cd4/verify/code-review/sweeperr2.mjs'),
                       str(OUT/source/'js'),str(x),str(z),'10',str(prefix)+'.json'],'env':{'HP_TIER':'3'}})
    root=instrument(source)
    centers=';'.join(','.join(str(v) for v in r['center']) for r in items(EVIDENCE/'cd5/sites3/t3-s1.json','results.item'))
    for seed in [1,2]:
        prefix=dest/f'sites-t3-s{seed}'
        jobs.append({'id':prefix.relative_to(OUT).as_posix(),'prefix':str(prefix),'kind':'sites','command':[
            'node','--max-old-space-size=512','--import','./tests/net/register.mjs','--import','./tools/qa/traffic_cd8_register.mjs',str(MAIN),
            '--minutes','15','--centers',centers,'--seed',str(seed),'--instr','--junctions','--out',str(prefix)+'.json'],
            'env':{'ROOT':str(root),'HP_TIER':'3','CD8_FROZEN_MAIN':str(MAIN),'CD5_DIAG':str(prefix)+'.diag.json.gz'}})
    dump(OUT/(source+'-aux-queue.json'),jobs)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('source');main(p.parse_args().source)
