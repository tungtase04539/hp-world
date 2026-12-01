"""Run unchanged acceptance tests on isolated production mutations in evidence."""
import argparse, json, os, shutil, subprocess, sys
from pathlib import Path

p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);a=p.parse_args()
root=Path(__file__).resolve().parents[3];out=a.out.resolve();folder=out/'mutations';folder.mkdir(exist_ok=True)
results=[]
for name in ['cream-shafts','eight-tip-floor','legacy-collider','duplicate-pavilion','restored-legacy']:
    tree=folder/name;tree.mkdir(exist_ok=True)
    shutil.copytree(root/'js',tree/'js',dirs_exist_ok=True)
    for rel in ['lib','tests','content']:
        if not (tree/rel).exists():(tree/rel).symlink_to(root/rel,target_is_directory=True)
    module=tree/'js/lm/nhaken.js';source=module.read_text()
    if name=='cream-shafts':
        assert 'shaft: 0xc49a66' in source;module.write_text(source.replace('shaft: 0xc49a66','shaft: 0xe9dfc9'))
    elif name=='eight-tip-floor':
        f=tree/'js/lm/nhaken_floor.js';s=f.read_text();assert 'sector < 16' in s;f.write_text(s.replace('sector < 16','sector < 8'))
    elif name=='legacy-collider':
        assert 'k.frameFace(k.face, k.lm);' in source;module.write_text(source.replace('k.frameFace(k.face, k.lm);','k.frameFace(k.face, k.lm); k.collider(0,0,5.4);'))
    elif name=='duplicate-pavilion':
        marker="  return { survey: 'NHAKEN2-2026-11-14-estimates'"
        assert marker in source
        extra="  const duplicate=k.builder(); duplicate.use('nhaken_floor',mosaic(k),{raw:true}).color(0xffffff); duplicate.poly(deck.slice().reverse().map(([x,z])=>[x,D.deckY,z]),deck.slice().reverse().map(([x,z])=>[x/10.4+.5,z/10.4+.5]));\n"
        module.write_text(source.replace(marker,extra+marker))
    else:
        f=tree/'js/world.js';s=f.read_text();marker='  // Cung Văn hóa Thanh Niên';assert marker in s
        f.write_text(s.replace(marker,(out/'legacy-block.js').read_text()+marker))
    env=dict(os.environ,TEST_TARGET_ROOT=str(tree));env.pop('NODE_TEST_CONTEXT',None)
    with (out/('mutation-'+name+'.log')).open('w') as log:
        r=subprocess.run([sys.executable,str(out/'deadline.py'),'240','node','--import','./tests/net/register.mjs','--test','tests/nhaken2_geometry.test.mjs','tests/nhaken2_integration.test.mjs'],cwd=root,env=env,stdout=log,stderr=subprocess.STDOUT)
    text=(out/('mutation-'+name+'.log')).read_text()
    row={'name':name,'exit':r.returncode,'caught':r.returncode!=0,'assertionFailure':'ERR_ASSERTION' in text,'importError':'ERR_MODULE_NOT_FOUND' in text,'log':'mutation-'+name+'.log'}
    results.append(row);print(json.dumps(row),flush=True)
(out/'mutations.json').write_text(json.dumps(results,indent=2))
raise SystemExit(0 if all(r['caught'] and r['assertionFailure'] and not r['importError'] for r in results) else 1)
