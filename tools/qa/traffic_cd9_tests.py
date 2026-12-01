"""Serial Linux test runner retaining every actual failure and timeout."""
from pathlib import Path
import argparse,gzip,json,os,re,signal,subprocess,time,shutil
from traffic_cd9_run import ROOT,OUT,save

def compare_runs(base, final):
    """Gate by this container's completed base run, never an exception list."""
    normal=lambda s:re.sub('/+','/',s.replace('\\','/'))
    old={normal(s) for s in base['failures']};new={normal(s) for s in final['failures']}
    old_files={normal(r['file']) for r in base['records']}
    new_files={normal(r['file']) for r in final['records']}
    result={'complete':bool(base['complete'] and final['complete']),
            'new':sorted(new-old),'inherited':sorted(new&old),'resolved':sorted(old-new),
            'missingBaseFiles':sorted(old_files-new_files),
            'baseCounts':base['counts'],'finalCounts':final['counts']}
    result['pass']=result['complete'] and bool(old_files) and not result['new'] and not result['missingBaseFiles']
    return result

def run(label,root,strict=False):
    os.environ.pop('GIT_DIR',None);os.environ.pop('GIT_WORK_TREE',None)
    root=Path(root);directory=OUT/'tests'/label;directory.mkdir(parents=True,exist_ok=True)
    files=sorted(p for p in (root/'tests').rglob('*') if p.is_file() and p.name.endswith(('.test.mjs','.test.js')))
    if strict:files=[p for p in files if p.name.startswith('traffic')]
    totals={k:0 for k in ['tests','pass','fail','cancelled','skipped','todo']};records=[];failures=[]
    for i,p in enumerate(files):
        name=p.relative_to(root).as_posix();log=directory/f'{i:03d}-{p.name}.log';start=time.time();timeout=False
        cmd=['node','--max-old-space-size=512','--import','./tests/net/register.mjs','--test','--test-concurrency=1','--test-reporter=tap','--test-timeout=60000',name]
        with log.open('wb') as f:
            proc=subprocess.Popen(cmd,cwd=root,env={**os.environ,'NODE_OPTIONS':'--max-old-space-size=512'},stdout=f,stderr=subprocess.STDOUT,start_new_session=True)
            try:code=proc.wait(timeout=600 if name=='tests/pages/build_pages.test.mjs' else 180)
            except subprocess.TimeoutExpired:os.killpg(proc.pid,signal.SIGKILL);code=proc.wait();timeout=True
        text=log.read_text(encoding='utf-8',errors='replace')
        counts={k:int(v[-1]) if (v:=re.findall(r'^# '+k+r' (\d+)\s*$',text,re.M)) else 0 for k in totals}
        failed=re.findall(r'^\s*not ok \d+ - (.+)$',text,re.M)
        if code and not failed:failed=['file did not complete']
        if timeout:failed.append('file exceeded wall timeout')
        failures.extend(name+' :: '+s for s in failed)
        for k,v in counts.items():totals[k]+=v
        with log.open('rb') as src,gzip.open(str(log)+'.gz','wb') as dst:shutil.copyfileobj(src,dst)
        log.unlink();records.append(dict(file=name,exit=code,timedOut=timeout,seconds=time.time()-start,counts=counts,failures=failed,log=str(log)+'.gz'))
        save(OUT/'tests'/f'{label}.json',dict(root=str(root),command=cmd[:-1],files=len(files),completed=len(records),complete=len(records)==len(files),counts=totals,failures=failures,records=records))
        print(i+1,len(files),name,code,round(time.time()-start,1),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('--root',default=str(ROOT));p.add_argument('--strict',action='store_true');a=p.parse_args();run(a.label,a.root,a.strict)
