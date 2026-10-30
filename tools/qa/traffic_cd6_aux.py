"""Repeat CD5 physical-path and approach-326 checks on immutable CD6 sources."""
import argparse
from traffic_cd6_work import OUT
from traffic_cd6_accept import execute, instrument, read

def main(source):
    dest=OUT/('aux-'+source)
    sweep=OUT.parent/'cd4/verify/code-review/sweeperr2.mjs'
    for index,(x,z) in enumerate([(-5,72),(150,-455),(260,450)]):
        prefix=dest/f'sweep-{index}'
        execute(['node','--import','./tests/net/register.mjs',str(sweep),str(OUT/source/'js'),str(x),str(z),'10',str(prefix)+'.json'],prefix,{'HP_TIER':'3'})
    root=instrument(source)
    centers=';'.join(','.join(str(v) for v in r['center']) for r in read(OUT.parent/'cd5/sites3/t3-s1.json')['results'])
    for seed in [1,2]:
        prefix=dest/f'sites-t3-s{seed}'
        execute(['node','--import','./tests/net/register.mjs',str(OUT.parent/'cd3/observer/tools/qa/traffic_jam_metrics.mjs'),
            '--minutes','15','--centers',centers,
            '--seed',str(seed),'--instr','--junctions','--out',str(prefix)+'.json'],prefix,
            {'ROOT':str(root),'HP_TIER':'3','CD5_DIAG':str(prefix)+'.diag.json.gz'})

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('source');main(parser.parse_args().source)
