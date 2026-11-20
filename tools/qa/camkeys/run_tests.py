# CAMKEYS1: bounded, serial plain/preload regression files; no full-suite command.
import json, os, subprocess, time
from pathlib import Path
root=Path(__file__).resolve().parents[3]
out=Path('/Users/macstudio/hp-world-work/jobs-out/CAMKEYS1/tests')
out.mkdir(parents=True,exist_ok=True)
required=['tests/camkeys1_movement.test.mjs','tests/camkeys1_outside.test.mjs','tests/camkeys1_continuity.test.mjs','tests/camkeys1_joystick_axes.test.mjs','tests/camkeys1_joystick_diagonals.test.mjs','tests/staircam1_provenance.test.mjs','tests/nq/nqend1_provenance.test.mjs','tests/nqrooms2_provenance.test.mjs','tests/hvtturn2_geometry.test.mjs','tests/staircam1_camera.test.mjs','tests/hff_nq_camera.test.mjs','tests/nqcam3_camera.test.mjs','tests/nqcollide6_stairs.test.mjs','tests/nqcollide7_natural_stairs.test.mjs','tests/nqwall1_stairwell_closed.test.mjs','tests/e10_hermetic_census.test.mjs','tests/gfx_patch_audit.test.mjs','tests/nq/nqend1_corridor.test.mjs']
rows=[]
for file in required:
 for mode in ['plain','preload']:
  command=['timeout','240','node']+(['--import','./tests/net/register.mjs'] if mode=='preload' else [])+['--test',file]
  name=file.replace('/','__')+'.'+mode+'.log'
  started=time.monotonic()
  with (out/name).open('w') as log:
   result=subprocess.run(command,cwd=root,stdout=log,stderr=subprocess.STDOUT)
  row={'file':file,'mode':mode,'code':result.returncode,'seconds':round(time.monotonic()-started,3),'log':name}
  rows.append(row);(out/'results.json').write_text(json.dumps(rows,indent=2)+'\n')
  print(json.dumps(row),flush=True)
