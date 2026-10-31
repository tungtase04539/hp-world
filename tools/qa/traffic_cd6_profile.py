"""Profile the exact revisions on the saved CD3 tour; retain GC traces."""
from pathlib import Path
import argparse, gzip, json, os, shutil, subprocess, time
from traffic_cd6_work import ROOT, OUT
from traffic_cd6_accept import execute

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--repeat',type=int,default=0)
args=parser.parse_args()

dest = OUT / 'profiles'
dest.mkdir(exist_ok=True)
tour = OUT.parent / 'cd5/perf-final3/tour.json'
tool = OUT.parent / 'cd5/memtour_fixed.mjs'
for tier in [1, 3]:
    for name in ['cd3', 'cd5']:
        tag = f'{name}-t{tier}'
        if (dest / (tag+'.run.json')).exists(): continue
        output = dest / (tag+'.json')
        cmd = ['node', '--expose-gc', '--trace-gc', '--cpu-prof', '--cpu-prof-dir='+str(dest),
               '--cpu-prof-name='+tag+'.cpuprofile', '--import', './tests/net/register.mjs',
               str(tool), str(OUT / ('src-'+name+'-exact/js')), '60', '12', str(output)]
        start = time.time()
        with (dest / (tag+'.log')).open('wb') as log:
            code = subprocess.call(cmd, cwd=ROOT, env={**os.environ, 'HP_TIER':str(tier),
                'TRAFFIC_FIXED_TOUR':str(tour)}, stdout=log, stderr=subprocess.STDOUT)
        (dest/(tag+'.run.json')).write_text(json.dumps({'command':cmd,'exit':code,'wall':time.time()-start}))
        if output.exists():
            output.with_suffix('.json.gz').write_bytes(gzip.compress(output.read_bytes()));output.unlink()
        print(tag, code, round(time.time()-start,1), flush=True)
        if code: raise SystemExit(code)

# Repeated exact-CD5 traces investigate the prior GC/build outliers. These are
# diagnostic repetitions, separate from the paired final-source acceptance.
for tier in [1,3]:
    for repeat in range(args.repeat):
        prefix=OUT/f'cd5-trace-repeats/t{tier}-r{repeat}'
        execute(['node','--expose-gc','--trace-gc','--import','./tests/net/register.mjs',str(tool),
                 str(OUT/'src-cd5-exact/js'),'60','12',str(prefix)+'.json'],prefix,
                {'HP_TIER':str(tier),'TRAFFIC_FIXED_TOUR':str(tour)})
