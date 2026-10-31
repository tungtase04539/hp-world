"""Read-only, neutral D4 labels, derived from the trusted CD6 transform."""
import argparse,shutil,subprocess
from traffic_cd8_run import ROOT,OUT,EVIDENCE,FROZEN,manifest,dump,instrument
from traffic_cd8_variants import once

def prepare(source):
    observer=OUT/'d4-observer'
    if not observer.exists():
        shutil.copytree(FROZEN,observer)
        path=observer/'tools/qa/traffic_jam_metrics.mjs';code=path.read_text(encoding='utf-8')
        old="const flags=[a.holdReason||'legacy'],info={},stoppedOwner=null;"
        code=once(code,old,old+"if(a.__heldBranch==='collides')flags.push('collides');")
        path.write_text(code,encoding='utf-8')
    live=OUT/'src-live-d4'
    if not (live/'manifest.json').exists():
        shutil.copytree(OUT/'src-live/js',live/'js')
        path=live/'js/traffic_control.js'
        # Literal reviewed live labels from CD6, already validated for neutrality;
        # all other live product files remain exact 17b43484 Git blobs.
        path.write_bytes((EVIDENCE/'cd6/src-live-collides-labelled/js/traffic_control.js').read_bytes())
        manifest(live,revision='17b43484',purpose='neutral read-only multi-cause plus collides labels')
        subprocess.run(['git','init','-q',str(live)],check=True)
        subprocess.run(['git','-C',str(live),'add','manifest.json'],check=True)
        subprocess.run(['git','-C',str(live),'-c','user.name=Traffic evidence','-c','user.email=traffic-evidence@localhost','commit','-q','-m','Record neutral live D4 labels'],check=True)
    jobs=[];main=observer/'tools/qa/traffic_jam_metrics.mjs'
    for label,root in [('live',live),('candidate',instrument(source))]:
        for tier in [1,3]:
            for seed in [1,2,3]:
                prefix=OUT/source/f'd4/{label}-t{tier}-s{seed}'
                jobs.append({'id':prefix.relative_to(OUT).as_posix(),'prefix':str(prefix),'kind':'d4','command':[
                    'node','--max-old-space-size=512','--import','./tests/net/register.mjs','--import','./tools/qa/traffic_cd8_register.mjs',str(main),
                    '--minutes','15','--centers','-5,72;150,-455;260,450','--seed',str(seed),'--instr','--junctions','--out',str(prefix)+'.json'],
                    'env':{'ROOT':str(root),'HP_TIER':str(tier),'CD8_FROZEN_MAIN':str(main)}})
    path=OUT/(source+'-d4-queue.json');dump(path,jobs);return path

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('source');print(prepare(p.parse_args().source))
