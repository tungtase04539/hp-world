"""CD12Rb observation helpers; never modify the frozen runners or live JS."""
import gzip
import hashlib
import json
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[4]
os.environ.setdefault('CD9_ATTACH', '/work/attach/CD10')
sys.path.insert(0, str(ROOT / 'tools/qa'))
from traffic_cd9_run import OUT, SOURCES, digest, jobs, launch, save, snapshot, verify_snapshot


def read(path):
    path = Path(path)
    with (gzip.open(path, 'rt') if path.suffix == '.gz' else path.open()) as f:
        return json.load(f)


def hashes(root):
    root = Path(root)
    return {str(p.relative_to(root)): digest(p) for p in sorted((root / 'js').rglob('*.js'))}


def normalized(value, path=''):
    # Exactly the existing CD10/E1b reproducibility normalization. No metric,
    # agent snapshot, observer count or safety value is excluded.
    if isinstance(value, dict):
        return {k: normalized(v, path + '.' + k) for k, v in value.items()
                if k not in {'root', 'revision', 'sourceHashes', 'source', 'wallS'}
                and not (k == 'ms' and path.endswith('.fleet'))}
    if isinstance(value, list):
        return [normalized(v, path + '[]') for v in value]
    return value


def raw_equal(before, after):
    before, after = Path(before), Path(after)
    rows = []
    for pattern in ('harness/*.json.gz', 'matrix-*/*.json.gz'):
        for p in sorted(after.glob(pattern)):
            q = before / p.relative_to(after)
            rows.append({'file': str(p.relative_to(after)), 'before': str(q), 'after': str(p),
                         'beforeHash': digest(q) if q.exists() else None, 'afterHash': digest(p),
                         'equal': q.exists() and normalized(read(q)) == normalized(read(p))})
    return {'files': rows, 'pass': bool(rows) and all(r['equal'] for r in rows)}
