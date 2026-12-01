"""Commit only HLOD payloads to assets-storage using an isolated index; never push."""
import os,pathlib,json,subprocess,tempfile,re,sys
root=pathlib.Path(__file__).resolve().parent.parent
def git(*args,env=None,input=None):return subprocess.check_output(['git',*args],cwd=root,env=env,input=input).decode().strip()
m=json.loads((root/'content/horizon/manifest.json').read_text())
oldhead=git('rev-parse','refs/heads/assets-storage');parent=oldhead
if '--amend' in sys.argv:
    if git('log','-1','--format=%s',oldhead)!='D13b: open-data horizon terrain and paired HLOD tiles':raise RuntimeError('Refusing to amend another asset package')
    parent=git('rev-parse',oldhead+'^')
index=root.parent/'horizon-assets.index'
if index.exists():raise RuntimeError('Isolated index already exists')
env=dict(os.environ,GIT_INDEX_FILE=str(index))
try:
    git('read-tree',parent,env=env)
    paths=[f['path'] for f in m['files']]
    oids=git('hash-object','-w','--stdin-paths',input=('\n'.join(paths)+'\n').encode()).splitlines()
    if len(oids)!=len(paths):raise RuntimeError('Incomplete storage object batch')
    records=''.join('100644 '+oid+'\t'+path+'\n' for oid,path in zip(oids,paths))
    git('update-index','--index-info',env=env,input=records.encode())
    tree=git('write-tree',env=env)
    sha=git('commit-tree',tree,'-p',parent,input=b'D13b: open-data horizon terrain and paired HLOD tiles\n')
    git('update-ref','refs/heads/assets-storage',sha,oldhead)
    p=root/'js/assets.js';s=p.read_text(encoding='utf8');s=re.sub(r"ASSETS_SHA = '[0-9a-f]+'",f"ASSETS_SHA = '{sha}'",s);p.write_text(s,encoding='utf8')
    print(sha)
finally:
    if index.exists():index.unlink()
