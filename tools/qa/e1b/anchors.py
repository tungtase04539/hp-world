"""Re-check the supplied BASE anchors by content and retain their actual lines."""
import subprocess
from shared import ROOT, OUT, BASE, save

sources={name:subprocess.check_output(['git','show',BASE+':'+name],cwd=ROOT,text=True) for name in ['js/traffic.js','js/traffic_control.js','js/traffic_rules.js']}
checks=[
 ('js/traffic.js',41,'const RW ='),
 ('js/traffic.js',69,'let _seed ='),('js/traffic.js',70,'const rnd ='),
 ('js/traffic.js',300,'function chooseNext('),('js/traffic.js',310,'if(ref===avoidRef)'),
 ('js/traffic.js',312,'if (ei === a.e && n.out.length > 1)'),
 ('js/traffic.js',344,'if (turn * a.side < -0.5)'),('js/traffic.js',358,'if (!cands.length)'),
 ('js/traffic.js',362,'if ((a.type === \'walk\' ||'),('js/traffic.js',365,'let r = rnd() * tot;'),
 ('js/traffic.js',479,'const a = { type, grp,'),('js/traffic.js',789,'function courtWait('),
 ('js/traffic.js',864,"if (a.type==='walk' && stepCrossing(a,dt)) return;"),
 ('js/traffic.js',865,'if(a.progressAt==null)'),('js/traffic.js',866,'a.stationary=(logicMs-a.progressAt)/1000;'),
 ('js/traffic.js',868,'const replanDue='),('js/traffic.js',869,'if(replanDue'),
 ('js/traffic.js',871,'a.capacityReplan=true;const next=chooseNext'),('js/traffic.js',873,'if(!next.blocked'),
 ('js/traffic.js',876,'a.replanRequest=false;a.replanAt=logicMs+1000;'),
 ('js/traffic.js',925,"if(a.type!=='walk') {"),('js/traffic.js',927,'a.progressEdge=a.e;a.progressDir=a.dir;a.progressS=a.s;a.progressAt=logicMs;'),
 ('js/traffic.js',949,'if(a.stationary<.1)a.replanAt=0;'),('js/traffic.js',951,'if (!a.next && a.s > e.L - 70)'),
 ('js/traffic.js',977,'if (a.s >= e.L)'),('js/traffic.js',979,'a.prev = { e: a.e, dir: a.dir };'),
 ('js/traffic.js',990,'// người đi bộ: không đi vào nhà thật'),('js/traffic.js',999,'else { a.dir ^= 1;'),
 ('js/traffic.js',1184,'logicMs += elapsed * 1000;'),('js/traffic.js',1197,'if(!a.next&&edges[a.e].L-a.s<70)'),
 ('js/traffic.js',1208,'RW + 30'),('js/traffic_control.js',245,'function exitRoom('),
 ('js/traffic_control.js',350,'function release('),('js/traffic_control.js',499,'function limit('),
 ('js/traffic_control.js',500,"if(a.type==='walk') return Infinity;"),('js/traffic_rules.js',3,'export const setTrafficClock =')]
rows=[]
for name,line,anchor in checks:
    found=[i for i,s in enumerate(sources[name].splitlines(),1) if anchor in s]
    assert found,(name,anchor)
    rows.append({'file':name,'givenLine':line,'actualLines':found,'expectedLineMatches':line in found,'anchor':anchor})
s=sources['js/traffic.js'];empty=s.split('    if (!cands.length) {',1)[1].split('    let r = rnd() * tot;',1)[0]
assert 'rnd()' not in empty
result={'base':BASE,'lines':len(s.splitlines()),'rndOccurrences':s.count('rnd()'),
        'rndLines':sum('rnd()' in line for line in s.splitlines()),'emptyCandidateDraws':0,
        'releaseCallSites':s.count('junctionControl.release('),'anchors':rows,'moved':[r for r in rows if not r['expectedLineMatches']]}
save(OUT/'e1b/anchors.json',result)
print({k:v for k,v in result.items() if k!='anchors'})
