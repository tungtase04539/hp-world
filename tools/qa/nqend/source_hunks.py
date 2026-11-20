# NQEND1: record exact reviewable source hunks; the Node provenance test proves the undo.
import difflib, json, subprocess
from pathlib import Path
BASE='ff5fc93b148387af7e0b5af52a9be27516d7a7b7'
files=['js/lm/thptnq_campus.js','js/lm/thptnq_campus_materials.js','js/cam_stairs.js','js/nq/world/door_signs.js','js/lm/registry.js']
rows=[]
for file in files:
    a=subprocess.check_output(['git','show',BASE+':'+file],text=True,timeout=30).splitlines(keepends=True)
    b=Path(file).read_text().splitlines(keepends=True)
    blocks=[]
    for group in difflib.SequenceMatcher(None,a,b,autojunk=False).get_grouped_opcodes(3):
        blocks.append({'before':''.join(a[group[0][1]:group[-1][2]]),'after':''.join(b[group[0][3]:group[-1][4]])})
    if blocks: rows.append({'file':file,'blocks':blocks})
Path('tests/nqend1_source_hunks.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
