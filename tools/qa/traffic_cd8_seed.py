"""Matched second-seed checks of the two reported small T-ring worsenings."""
import argparse
from traffic_cd8_run import OUT,ROOT,dump,jobs_for

def prepare(before,after,seed=2):
    jobs=[]
    for source in [before,after]:
        for job in jobs_for(source,'harness'):
            if job['env']['HP_TIER']!='1' or job['env']['CD6_ONLY_INDEX'] not in ['10','14']:continue
            prefix=OUT/source/f'seed-{seed}'/job['id'].split('/')[-1]
            job['id']=prefix.relative_to(OUT).as_posix();job['prefix']=str(prefix)
            job['command'][1:1]=['--import','./tools/qa/traffic_cd8_seed_register.mjs']
            job['command'][-2]=str(prefix)+'.json.gz';job['env']['CD8_HARNESS_SEED']=str(seed)
            jobs.append(job)
    path=OUT/f'second-seed-{before}-{after}-queue.json';dump(path,jobs);return path

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('before');p.add_argument('after');p.add_argument('--seed',type=int,default=2);a=p.parse_args();print(prepare(a.before,a.after,a.seed))
