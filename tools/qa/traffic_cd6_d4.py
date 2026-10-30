"""Behavior-neutral D4 labels: identical frozen metrics, with collides on BOTH sides.

collides means a hold behind an owner on the same directed approach and chosen
next road. Live has no swept-body reason; label that same-trajectory subset of
its actual incompatible-owner holds. This never invents a hold for an overlap
which live permits. Candidate labels come from its actual swept-body decision.
"""
import argparse, hashlib, json, shutil, subprocess
from concurrent.futures import ThreadPoolExecutor
from traffic_cd6_work import ROOT, OUT
from traffic_cd6_accept import execute, instrument

def main(source,workers=1):
    observer_root=OUT/'d4-observer'
    if not observer_root.exists():
        shutil.copytree(OUT.parent/'cd3/observer',observer_root)
        path=observer_root/'tools/qa/traffic_jam_metrics.mjs'
        code=path.read_text(encoding='utf-8')
        old="const flags=[a.holdReason||'legacy'],info={},stoppedOwner=null;"
        assert code.count(old)==1
        code=code.replace(old,old+"if(a.__heldBranch==='collides')flags.push('collides');")
        path.write_text(code,encoding='utf-8')
    live=OUT/'src-live-collides-labelled'
    if not (live/'manifest.json').exists():
        shutil.copytree(OUT/'src-live-exact/js',live/'js')
        # This prior read-only transform already passed all metric neutrality
        # checks in CD5; the only additional label is the actual owner's route.
        path=live/'js/traffic_control.js'
        code=(OUT.parent/'cd5/src-live-labelled/js/traffic_control.js').read_text(encoding='utf-8')
        old="for(const owner of s.owners)if(!compatible(owner)){blocked=true;__r.push('conflict');break;}"
        assert code.count(old)==1
        code=code.replace(old,"a.__heldBranch=null;for(const owner of s.owners)if(!compatible(owner)){blocked=true;__r.push('conflict');const m=s.movements.get(owner);if(m?.e===a.e&&m.dir===a.dir&&m.next===a.next?.e&&m.nextDir===a.next?.dir)a.__heldBranch='collides';break;}")
        path.write_text(code,encoding='utf-8')
        (live/'manifest.json').write_text(json.dumps({'base':'17b43484','files':{
            str(p.relative_to(live)).replace('\\','/'):hashlib.sha256(p.read_bytes()).hexdigest() for p in (live/'js').rglob('*.js')}},indent=1))
        subprocess.run(['git','init','-q',str(live)],check=True)
        subprocess.run(['git','-C',str(live),'add','manifest.json'],check=True)
        subprocess.run(['git','-C',str(live),'-c','user.name=Traffic evidence','-c','user.email=traffic-evidence@localhost','commit','-q','-m','Record neutral live D4 labels'],check=True)
    candidate=instrument(source)
    jobs=[(tier,seed,version,root) for tier in [1,3] for seed in [1,2,3] for version,root in [('live',live),('CD6',candidate)]]
    def run(job):
        tier,seed,version,root=job;prefix=OUT/f'd4-{source}/{version}-t{tier}-s{seed}'
        execute(['node','--import','./tests/net/register.mjs',str(observer_root/'tools/qa/traffic_jam_metrics.mjs'),
            '--minutes','15','--centers','-5,72;150,-455;260,450','--seed',str(seed),'--instr','--junctions','--out',str(prefix)+'.json'],
            prefix,{'ROOT':str(root),'HP_TIER':str(tier)})
    with ThreadPoolExecutor(max_workers=workers) as pool:list(pool.map(run,jobs))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('source');parser.add_argument('--workers',type=int,default=1)
    args=parser.parse_args();main(args.source,args.workers)
