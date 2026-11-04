"""E2aB read-only owner history alongside the unchanged frozen harness."""
import sys,os,argparse,json,gzip
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import ROOT,OUT,SOURCES,save
from traffic_cd9_run import jobs,launch
p=argparse.ArgumentParser();p.add_argument('label');p.add_argument('--source',required=True);p.add_argument('--cells',default='3,25;1,10;1,25;3,10;1,22');p.add_argument('--workers',type=int,default=4)
a=p.parse_args();assert 1<=a.workers<=4
queue=jobs(a.label,Path(a.source),'harness',a.cells.split(';'))
for job in queue:
    job['command'][1:1]=['--import',str(ROOT/'tools/qa/cd12b/register.mjs')]
    job['env']['CD12B_OWNERS_OUT']=str(OUT/'e2aB'/a.label/(Path(job['prefix']).name+'.owners.json.gz'))
save(OUT/'e2aB'/a.label/'queue.json',queue)
with ThreadPoolExecutor(max_workers=a.workers) as pool:r=list(pool.map(launch,queue))
save(OUT/'e2aB'/a.label/'complete.json',{'jobs':len(queue),'failures':[x for x in r if x and x['exit']!=0]})
