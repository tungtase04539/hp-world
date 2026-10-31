"""Compose independent immutable candidate edits against their recorded base."""
import argparse, difflib, shutil, time
from collections import defaultdict
from traffic_cd7_work import OUT, manifest, write

def compose(label,pieces,base='cd5'):
    destination=OUT/label
    assert not destination.exists(), 'Never mutate a measured source snapshot'
    reference=OUT/base
    edits=defaultdict(list)
    for piece in pieces:
        for path in (OUT/piece/'js').rglob('*.js'):
            relative=path.relative_to(OUT/piece)
            before=(reference/relative).read_text().splitlines(keepends=True)
            after=path.read_text().splitlines(keepends=True)
            for tag,i,j,k,l in difflib.SequenceMatcher(None,before,after,autojunk=False).get_opcodes():
                if tag!='equal':edits[relative].append((i,j,after[k:l],piece))
    shutil.copytree(reference/'js',destination/'js')
    for relative,changes in edits.items():
        lines=(reference/relative).read_text().splitlines(keepends=True)
        used=[]
        for start,end,replacement,piece in sorted(changes,key=lambda c:(c[0],c[1]),reverse=True):
            if any((start,end,replacement)==entry[:3] for entry in used):continue
            assert all(end<=other[0] or start>=other[1] for other in used), (relative,piece,used)
            lines[start:end]=replacement;used.append((start,end,replacement,piece))
        (destination/relative).write_text(''.join(lines))
    write(destination/'manifest.json',{'source':base,'pieces':pieces,'created':time.time(),'files':manifest(destination)})
    return destination

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('label');p.add_argument('pieces',nargs='+');p.add_argument('--base',default='cd5')
    a=p.parse_args();print(compose(a.label,a.pieces,a.base))
