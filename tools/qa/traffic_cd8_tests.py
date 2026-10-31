"""Run every test file serially, guarding each launch and retaining timeouts.

The queue runner's exit denotes completion. The result file's testExit and TAP
are authoritative for passing/failing tests; a nonzero test exit is never hidden.
"""
import argparse,re,subprocess,time
from traffic_cd8_run import ROOT,OUT,QUIET,free_ram,dump

def main(label,strict=False):
    files=[p for p in sorted((ROOT/'tests').rglob('*')) if p.is_file() and p.name.endswith(('.test.mjs','.test.js'))]
    if strict:files=[p for p in files if p.name.startswith('traffic') and p.parent==ROOT/'tests/net']
    command=['node','--import','./tests/net/register.mjs','--test','--test-concurrency=1','--test-reporter=tap','--test-timeout=60000']
    started=time.time();records=[];totals={name:0 for name in ['tests','pass','fail','cancelled','skipped','todo']};failures=[]
    directory=OUT/'tests'/label;directory.mkdir(parents=True,exist_ok=True)
    for index,path in enumerate(files):
        while True:
            available=free_ram();quiet=QUIET.exists()
            if not quiet and available>=3*1024**3:break
            time.sleep(5)
        name=path.relative_to(ROOT).as_posix();log=directory/(str(index).zfill(3)+'-'+path.name+'.log');begin=time.time();timed_out=False
        wall_timeout=600 if name=='tests/pages/build_pages.test.mjs' else 180
        with log.open('wb') as output:
            proc=subprocess.Popen(command+[name],cwd=ROOT,stdout=output,stderr=subprocess.STDOUT)
            try:code=proc.wait(timeout=wall_timeout)
            except subprocess.TimeoutExpired:
                # Kill only this known test process and its own child worker.
                subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
                code=proc.wait();timed_out=True
        text=log.read_text(encoding='utf-8-sig',errors='replace')
        counts={key:int(matches[-1]) if (matches:=re.findall(r'^# '+key+r' (\d+)\s*$',text,re.M)) else 0 for key in totals}
        names=[m.group(1) for m in re.finditer(r'^\s*not ok \d+ - (.+)$',text,re.M)]
        if code and not names:names=['file did not complete']
        if timed_out:names.append('file exceeded wall timeout')
        for key in totals:totals[key]+=counts[key]
        failures.extend(name+' :: '+failure for failure in names)
        records.append({'file':name,'command':command+[name],'testExit':code,'timedOut':timed_out,'wallTimeoutSeconds':wall_timeout,'started':begin,'ended':time.time(),
                        'pid':proc.pid,'log':str(log),'freeRamBefore':available,'quietBefore':quiet,'counts':counts,'failures':names})
        print('CD8 TEST FILE',name,'exit',code,'timeout',timed_out,flush=True)
        print(text,end='' if text.endswith('\n') else '\n',flush=True)
        result={'command':command,'testExit':int(any(r['testExit'] or r['timedOut'] for r in records)),
                'complete':len(records)==len(files),'started':started,'ended':time.time(),'files':[p.relative_to(ROOT).as_posix() for p in files],
                'fileRuns':records,'freeRamBefore':min(r['freeRamBefore'] for r in records),'quietBefore':False,'counts':totals,'failures':failures}
        dump(OUT/f'tests/{label}.result.json',result)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('label');p.add_argument('--strict',action='store_true');a=p.parse_args();main(a.label,a.strict)
