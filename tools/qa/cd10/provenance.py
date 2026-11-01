"""Preserve the imported historical ledger without inventing missing raw evidence."""
from common import *
import re

report=OUT/'continuation/inherited-report.md'
historical=[]
for line in report.read_text().splitlines():
    cells=[c.strip() for c in line.split('|')[1:-1]]
    if len(cells)!=8 or not re.fullmatch(r'[0-9a-f]{7,40}',cells[1]):continue
    name,commit,status,revert=cells[:4]
    if commit=='cdefbf7':continue # Retained pose has fresh independent evidence.
    if commit=='c6fe025':status='rejected in later inherited KNOWLEDGE entry'
    historical.append({'name':name,'commit':commit,'status':status,'revert':revert or 'original object unavailable','source':str(report)})
historical.extend([
    {'name':'P0-3 physical mouth clearance','commit':'809b22a','status':'rejected in inherited KNOWLEDGE entry','revert':'original object unavailable','source':'KNOWLEDGE.md'},
    {'name':'P0-3 connector fixture correction','commit':'c1c8121','status':'withdrawn with rejected runtime','revert':'original object unavailable','source':'KNOWLEDGE.md'}
])
objects={revision:subprocess.run(['git','cat-file','-e',revision+'^{commit}'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0 for revision in ['32ce237c','8bb21eca']}
save(OUT/'analysis/provenance.json',{'inputRoot':BASE,'hostObjectsAvailable':objects,'historicalPieces':historical,'historicalReportSha256':digest(report),'rawEvidenceAvailable':False})
print({'historicalPieces':len(historical),'hostObjectsAvailable':objects,'rawEvidenceAvailable':False})
