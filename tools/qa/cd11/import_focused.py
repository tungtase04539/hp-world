"""Index early retained TAP runs without pretending they are fresh test runs."""
from shared import *
import gzip,re
for raw,label in [('p01-pace-base.tap.gz','legacy-p01-base'),('p01-pace-focused.tap.gz','legacy-p01-candidate'),
                  ('qa-gate-base.tap.gz','legacy-qa-base'),('qa-gate-final.tap.gz','legacy-qa-candidate')]:
    path=OUT/raw
    with gzip.open(path,'rt') as f:text=f.read()
    counts={k:int(v[-1]) if (v:=re.findall(r'^# '+k+r' (\d+)\s*$',text,re.M)) else 0 for k in ['tests','pass','fail','cancelled','skipped']}
    complete=counts['tests']>0 and counts['tests']==sum(counts[k] for k in ['pass','fail','cancelled','skipped'])
    assert complete,path
    save(OUT/'focused'/(label+'.json'),{'label':label,'exit':int(bool(counts['fail'] or counts['cancelled'])),
        'counts':counts,'complete':complete,'failed':re.findall(r'^\s*not ok \d+ - (.+)$',text,re.M),
        'passed':re.findall(r'^\s*ok \d+ - (.+)$',text,re.M),
        'legacyImport':{'path':str(path),'sha256':digest(path),'note':'Original retained TAP before the JSON focused runner; no new execution.'}})
    print(label,counts)
