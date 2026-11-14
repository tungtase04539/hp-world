#!/usr/bin/env python3
"""Invert only the reviewed scoped world edits, then compare every BASE byte."""
import pathlib,subprocess,hashlib,json,sys
R=pathlib.Path(__file__).resolve().parents[3];BASE='f6e1f446f64fc6706b24cb35e2c10411e7ec06ce'
base=lambda p:subprocess.check_output(['git','show',BASE+':'+p],cwd=R).decode()
p=R/'js/world.js';current=p.read_text();s=current;old=base('js/world.js')
def replace(a,b):
 global s
 assert s.count(a)==1,a[:120]
 s=s.replace(a,b)
replace("import { centralstripPlan, stripContains, stripDropPlant, stripAccessClear, queueStripTrees, buildCentralStrip } from './lm/centralstrip.js';",'')
replace('  const stripPlan = centralstripPlan();\n  // Queue exact replacements first; original generators still consume their\n  // normal slots and RNG. buildTrees detaches skipped original colliders.\n  const stripQueued = queueStripTrees(stripPlan, veg, addCollider);\n','')
a=s.index('  // Petrol, ornamental/tall lamps');b=s.index('  // ---------- CHỮ 3D "HẢI PHÒNG"',a)
a0=old.index('  // ---------- TRẠM XĂNG MÉP ĐÔNG');b0=old.index('  // ---------- CHỮ 3D "HẢI PHÒNG"',a0)
s=s[:a]+old[a0:b0]+s[b:]
replace('            if (stripContains(stripPlan, tx, tz)) { nLamp++; continue; }\n','')
replace('dropAt: (x, z) => underDeck(x, z) || stripDropPlant(stripPlan, x, z)','dropAt: underDeck')
replace(' || stripAccessClear(stripPlan, x, z)','')
replace('  const strip = buildCentralStrip(scene, { world, groundHeightNoDeck, addCollider, plan: stripPlan });\n  strip.queuedTrees = stripQueued;\n\n','')
assert s==old,'non-scoped world bytes changed'
protected=['js/lm/kit.js','js/lm/index.js','js/trees.js','js/roadnet.js','js/traffic_signals.js','js/traffic_rules.js','js/roadmarks.js','js/v2/flag.js','js/v2/world_meshes.js','content/v2/transit.json','content/v2/transit_geo.json','js/lm/nhaken.js','js/lm/registry.js','js/mapdata.js','js/main.js','js/foot_surface.js','js/opera_banners.js','js/lm/nhaken_floor.js','js/lm/nhaken_materials.js']
rows=[]
for name in protected:
 data=(R/name).read_bytes()
 if name=='js/lm/registry.js':
  expected=base(name).replace('{ 3: 300000, 1: 130000 }','{ 3: 340000, 1: 142000 }')
  assert data==expected.encode(),name+' only authorised total caps may change'
 else:assert data==base(name).encode(),name
 rows.append({'file':name,'sha256':hashlib.sha256(data).hexdigest(),'unchanged':name!='js/lm/registry.js',**({'allowedChange':'APPROACH_CENTRALSTRIP caps T3=340000/T1=142000'} if name=='js/lm/registry.js' else {})})
out={'base':BASE,'worldInverseScopedEditsEqualsBase':True,'worldSha256':hashlib.sha256(current.encode()).hexdigest(),'protected':rows}
pathlib.Path(sys.argv[1]).write_text(json.dumps(out,indent=2)+'\n');print('CENTRALSTRIP_SOURCE_AUDIT PASS')
