"""Scope/byte-preservation evidence for the NO_CANDIDATE diagnostic handoff."""
import argparse,hashlib,json,subprocess,re,shutil
from pathlib import Path
HERE=Path(__file__).resolve().parent;ROOT=HERE.parents[3]
E=Path('/work/evidence/cd12ra')
def sha(b):return hashlib.sha256(b).hexdigest()
def git(*args):return subprocess.check_output(['git',*args],cwd=ROOT)
def audit(base):
    paths=git('diff','--name-only',base).decode().splitlines()
    allowed=lambda p:p in ['js/traffic_control.js','tests/net/traffic_cd12b_release.test.mjs','docs/CD12Ra_REPORT.md','KNOWLEDGE.md'] or p.startswith('tools/qa/cd12r/a/') or re.fullmatch(r'tests/net/traffic_cd12r_a_[^/]+\.test\.mjs',p)
    runtime=[]
    entries=git('ls-tree','-rz',base,'js').split(b'\0')
    for entry in entries:
        if not entry:continue
        meta,name=entry.split(b'\t');p=ROOT/name.decode();data=git('cat-file','blob',meta.split()[2].decode())
        runtime.append({'path':name.decode(),'base':sha(data),'current':sha(p.read_bytes()),'equal':data==p.read_bytes()})
    oldknowledge=git('show',base+':KNOWLEDGE.md');knowledge=(ROOT/'KNOWLEDGE.md').read_bytes()
    baseline_tests=json.loads((E/'base-traffic-test-hashes.json').read_text())
    tests={p:sha((ROOT/p).read_bytes())==h for p,h in baseline_tests.items()}
    foreign=git('diff','--name-only',base,'--','js/traffic.js','js/roadnet.js','js/roadgraph.js','js/mapdata.js','server','assets','assets_lite').decode().splitlines()
    newpaths=git('diff','--diff-filter=A','--name-only',base).decode().splitlines()
    validnew=all(p=='docs/CD12Ra_REPORT.md' or p.startswith('tools/qa/cd12r/a/') or re.fullmatch(r'tests/net/traffic_cd12r_a_[^/]+\.test\.mjs',p) for p in newpaths)
    changed=E/'changed-files';changed.mkdir(exist_ok=True)
    for p in paths:
        q=changed/p;q.parent.mkdir(parents=True,exist_ok=True)
        # The user requests changed TEXT, preserving paths; don't re-scan the
        # inherited 2.5 MB knowledge prefix as a new contribution.
        if p=='KNOWLEDGE.md':q.write_bytes(knowledge[len(oldknowledge):])
        else:q.write_bytes((ROOT/p).read_bytes())
    stat=git('diff','--stat',base).decode();(E/'diff-stat.txt').write_text(stat)
    (E/'diff-name-status.txt').write_bytes(git('diff','--name-status',base))
    r={'base':base,'paths':paths,'scopePass':all(allowed(p) for p in paths) and validnew and not foreign,'newPaths':newpaths,'foreign':foreign,'runtimeAllEqual':all(r['equal'] for r in runtime),'runtime':runtime,'existingTestBytesEqual':all(tests.values()),'testHashesEqual':tests,'knowledgePrefixEqual':knowledge.startswith(oldknowledge),'knowledgeBaseBytes':len(oldknowledge),'knowledgeBaseSHA256':sha(oldknowledge),'knowledgeAppendSHA256':sha(knowledge[len(oldknowledge):]),'knowledgeSections':len(re.findall(rb'^## CD12Ra \(',knowledge[len(oldknowledge):],re.M)),'changedTextHashes':{p:sha((changed/p).read_bytes()) for p in paths}}
    (E/'scope-source-audit.json').write_text(json.dumps(r,indent=2)+'\n');print(json.dumps({k:r[k] for k in ['scopePass','runtimeAllEqual','existingTestBytesEqual','knowledgePrefixEqual','knowledgeSections']}))
    return r
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--base',required=True);a=p.parse_args();r=audit(a.base)
    assert r['scopePass'] and r['runtimeAllEqual'] and r['existingTestBytesEqual'] and r['knowledgePrefixEqual'] and r['knowledgeSections']==1
