"""Immutable CD6 sources and historical exploratory runs (no browser launch).

The harness subcommand preserves the original continuous-PRNG experiment.
Final acceptance uses traffic_cd6_seeded_harness.py, with a fresh seed for
every bubble; never promote these historical harness runs to final evidence.
"""
from pathlib import Path
import argparse, gzip, hashlib, io, json, os, shutil, subprocess, tarfile, time

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.environ.get('TRAFFIC_EVIDENCE', ROOT.parents[1] / 'traffic-cd-out' / 'cd6'))

def snapshot(label, revision=None):
    target = OUT / label
    if (target / 'manifest.json').exists():
        return target
    target.mkdir(parents=True, exist_ok=True)
    if revision:
        data = subprocess.check_output(['git', 'archive', revision, 'js'], cwd=ROOT)
        with tarfile.open(fileobj=io.BytesIO(data)) as arc:
            for member in arc.getmembers():
                path = target / member.name
                if member.isdir(): path.mkdir(parents=True, exist_ok=True)
                elif member.isfile() and Path(member.name).parts[0] == 'js' and '..' not in Path(member.name).parts:
                    path.parent.mkdir(parents=True, exist_ok=True)
                    path.write_bytes(arc.extractfile(member).read())
    else:
        shutil.copytree(ROOT / 'js', target / 'js')
    manifest = {str(p.relative_to(target)).replace('\\', '/'): hashlib.sha256(p.read_bytes()).hexdigest()
                for p in sorted((target / 'js').rglob('*.js'))}
    (target / 'manifest.json').write_text(json.dumps({'revision': revision, 'files': manifest}, indent=2))
    return target

def blob_snapshot(label, revision):
    """Export literal Git blobs; git archive may apply core.autocrlf on Windows."""
    target=OUT/label
    listing=subprocess.check_output(['git','ls-tree','-rz','--full-tree',revision,'js'],cwd=ROOT)
    entries=[]
    for record in listing.split(b'\0'):
        if not record:continue
        metadata,name=record.split(b'\t',1);mode,kind,oid=metadata.split()
        if kind!=b'blob':raise RuntimeError('Unexpected source object: '+kind.decode())
        entries.append((name.decode('utf-8'),oid.decode()))
    payload=subprocess.check_output(['git','cat-file','--batch'],input=''.join(oid+'\n' for _,oid in entries).encode(),cwd=ROOT)
    offset=0;oids={}
    for name,oid in entries:
        end=payload.index(b'\n',offset);object_id,kind,length=payload[offset:end].split();size=int(length)
        data=payload[end+1:end+1+size];offset=end+size+2
        assert object_id.decode()==oid and kind==b'blob' and len(data)==size
        assert hashlib.sha1(b'blob '+str(size).encode()+b'\0'+data).hexdigest()==oid
        path=target/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data);oids[name]=oid
    manifest={str(p.relative_to(target)).replace('\\','/'):hashlib.sha256(p.read_bytes()).hexdigest()
        for p in sorted((target/'js').rglob('*.js'))}
    (target/'manifest.json').write_text(json.dumps({'revision':revision,'extraction':'literal git cat-file blobs','gitOids':oids,'files':manifest},indent=1),encoding='utf-8')
    return target

def run(args):
    dest = OUT / args.label
    dest.parent.mkdir(parents=True, exist_ok=True)
    cmd = ['node', '--import', './tests/net/register.mjs', 'tools/qa/traffic_cd6_observer.mjs',
           str(OUT / args.source), str(dest.with_suffix('.json.gz')),
           str(OUT.parent / 'cd5/deadend-plan.json.gz')]
    env = {**os.environ, 'HP_TIER': str(args.tier), 'CD6_FRAMES': str(args.frames)}
    if args.index is not None:
        env['CD6_ONLY_INDEX'] = str(args.index)
    started = time.time()
    with dest.with_suffix('.log').open('wb') as log:
        code = subprocess.call(cmd, cwd=ROOT, env=env, stdout=log, stderr=subprocess.STDOUT)
    dest.with_suffix('.run.json').write_text(json.dumps({'command': cmd, 'source': args.source,
        'tier': args.tier, 'frames': args.frames, 'index': args.index, 'started': started,
        'wall': time.time()-started, 'exit': code}, indent=2))
    print(args.label, code, round(time.time()-started, 1), flush=True)
    return code

if __name__ == '__main__':
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest='mode', required=True)
    s = sub.add_parser('snapshot'); s.add_argument('label'); s.add_argument('revision', nargs='?')
    b = sub.add_parser('blob-snapshot'); b.add_argument('label'); b.add_argument('revision')
    r = sub.add_parser('harness'); r.add_argument('source'); r.add_argument('label'); r.add_argument('tier', type=int)
    r.add_argument('--frames', type=int, default=36000); r.add_argument('--index', type=int)
    a = p.parse_args()
    if a.mode == 'snapshot': print(snapshot(a.label, a.revision))
    elif a.mode == 'blob-snapshot': print(blob_snapshot(a.label, a.revision))
    else: raise SystemExit(run(a))
