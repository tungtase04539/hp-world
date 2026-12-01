"""Summarize kept-repair regression evidence without hiding intermediate logs."""
from common import *
import re
names=[('Inherited pose and walker idle','p05-idle-tap-base.tap','p05-idle-tap-candidate.tap'),
       ('Boot graph reuse','m03-boot-base.tap','m03-boot-candidate.tap'),
       ('Confirmed one-way marking','m05-oneway-base.tap','m05-oneway-candidate.tap'),
       ('Court clock lifetime','m02-clock-base.tap','m02-clock-candidate-corrected.tap')]
def parse(name):
    path=OUT/'continuation'/name;text=path.read_text()
    counts={key:int(values[-1]) if (values:=re.findall(r'^# '+key+r' (\d+)\s*$',text,re.M)) else None for key in ['tests','pass','fail']}
    failures=re.findall(r'^not ok \d+ - (.+)$',text,re.M)
    passes=re.findall(r'^ok \d+ - (.+)$',text,re.M)
    complete=all(v is not None for v in counts.values()) and counts['tests']>0 and counts['tests']==counts['pass']+counts['fail'] and counts['fail']==len(failures) and counts['pass']==len(passes)
    return {'path':str(path),'sha256':digest(path),'counts':counts,'failures':failures,'passes':passes,'complete':complete}
rows=[{'piece':name,'base':parse(before),'candidate':parse(after)} for name,before,after in names]
for r in rows:
    r['pass']=r['base']['complete'] and r['candidate']['complete'] and r['base']['counts']['fail']>0 and r['candidate']['counts']['fail']==0 and set(r['base']['failures'])<=set(r['candidate']['passes'])
save(OUT/'analysis/focused-tests.json',rows)
print([(r['piece'],r['base']['counts'],r['candidate']['counts']) for r in rows])
