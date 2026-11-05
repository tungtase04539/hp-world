"""Compare every raw probe file using exactly reproduce.py's normalization."""
import argparse, gzip, json
from shared import OUT, save, digest

EXCLUDED = {'root', 'revision', 'sourceHashes', 'source', 'wallS'}
def norm(x, path=''):
    if isinstance(x, dict):
        return {k: norm(v, path + '.' + k) for k, v in x.items()
                if k not in EXCLUDED and not (k == 'ms' and path.endswith('.fleet'))}
    if isinstance(x, list):
        return [norm(v, path + '[]') for v in x]
    return x

def differences(x, y, path=''):
    if type(x) != type(y):
        return [path]
    if isinstance(x, dict):
        return ([path + '.keys'] if x.keys() != y.keys() else []) + [p for k in x.keys() & y.keys() for p in differences(x[k], y[k], path + '.' + k)]
    if isinstance(x, list):
        return ([path + '.length'] if len(x) != len(y) else []) + [p for i, (u, v) in enumerate(zip(x, y)) for p in differences(u, v, f'{path}[{i}]')]
    return [path] if x != y else []

def compare(a, b):
    files = lambda root: {p.relative_to(root) for pattern in ['matrix-*/*.json.gz', 'harness/*.json.gz'] for p in root.glob(pattern)}
    left, right = OUT / a, OUT / b
    names = files(left) | files(right)
    rows = []
    for rel in sorted(names):
        x, y = left / rel, right / rel
        row = {'file': str(rel), 'equal': False, 'missing': [str(p) for p in [x, y] if not p.exists()]}
        if not row['missing']:
            with gzip.open(x, 'rt') as f: u = norm(json.load(f))
            with gzip.open(y, 'rt') as f: v = norm(json.load(f))
            row.update(equal=u == v, differingPaths=differences(u, v), beforeSHA256=digest(x), afterSHA256=digest(y))
        rows.append(row)
    result = {'a': a, 'b': b, 'excluded': sorted(EXCLUDED) + ['results[].fleet.ms'],
              'files': rows, 'pass': bool(rows) and all(r['equal'] for r in rows)}
    save(OUT / 'e1b' / f'same-{a.replace("/","_")}-{b.replace("/","_")}.json.gz', result)
    print(json.dumps({'pass': result['pass'], 'files': len(rows), 'differences': [r for r in rows if not r['equal']]}))
    return result

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('a'); p.add_argument('b'); a = p.parse_args()
    assert compare(a.a, a.b)['pass']
