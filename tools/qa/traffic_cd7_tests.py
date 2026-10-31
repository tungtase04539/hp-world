"""Run the strict traffic suites and all available tests; record missing Chrome.

Browser-only cases are inventoried, never launched in the isolated container.
No assertions or installed dependencies are changed to make a test pass.
"""
import argparse, gzip, json, os, re, signal, subprocess, time
from pathlib import Path
from traffic_cd7_work import ROOT, OUT, manifest, write

def run(name,files,workers):
    dest=OUT/'tests';dest.mkdir(parents=True,exist_ok=True);log=dest/(name+'.tap')
    cmd=['node','--import','./tests/net/register.mjs','--test','--test-reporter=tap',f'--test-concurrency={workers}','--test-timeout=120000',*map(str,files)]
    before=manifest(ROOT);start=time.time();timed_out=False
    with log.open('wb') as f:
        proc=subprocess.Popen(cmd,cwd=ROOT,stdout=f,stderr=subprocess.STDOUT,start_new_session=True)
        try:code=proc.wait(timeout=1800)
        except subprocess.TimeoutExpired:
            timed_out=True;os.killpg(proc.pid,signal.SIGTERM);code=proc.wait(timeout=30)
    text=log.read_text(errors='replace');summary={}
    for key in ['tests','suites','pass','fail','cancelled','skipped','todo','duration_ms']:
        values=re.findall(r'^# '+key+r' ([\d.]+)$',text,re.M)
        summary[key]=float(values[-1]) if values else None
    write(dest/(name+'.json'),{'command':cmd,'started':start,'ended':time.time(),'exit':code,'timeout':timed_out,'summary':summary,
        'sourceStable':before==manifest(ROOT),'sourceManifest':before,'files':list(map(str,files))})
    log.with_suffix('.tap.gz').write_bytes(gzip.compress(log.read_bytes()));log.unlink();print(name,code,summary,flush=True)

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('mode',choices=['strict','all']);p.add_argument('--workers',type=int,default=2);a=p.parse_args()
    assert 1<=a.workers<=8
    files=sorted(p.relative_to(ROOT) for p in (ROOT/'tests').rglob('*') if re.search(r'\.test\.[cm]?js$',p.name))
    if a.mode=='strict':
        files=[p for p in files if p.name.startswith('traffic')];run('strict',files,a.workers);return
    blocked=[];available=[]
    for p in files:
        source=(ROOT/p).read_text()
        if 'chromium.launch(' in source and 'skip:!fs.existsSync(chrome)' not in source:
            blocked.append({'file':str(p),'reason':'Chrome is unavailable; user instructed not to attempt browser checks'})
        else:available.append(p)
    write(OUT/'tests/inventory.json',{'all':list(map(str,files)),'available':list(map(str,available)),'blocked':blocked})
    run('all',available,a.workers)

if __name__=='__main__':main()
