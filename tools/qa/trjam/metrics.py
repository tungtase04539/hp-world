"""Derive the TRJAMR BASE envelope/cap from two complete, frozen CD10 runs."""
import argparse
import gzip
import hashlib
import json
import math
from pathlib import Path
import statistics


def read(path):
    with gzip.open(path, 'rt') if path.suffix == '.gz' else path.open() as stream:
        return json.load(stream)


def collect(root):
    summary = read(root / 'summary.json.gz')
    assert len(summary['harness']) == 54 and len(summary['headline']) == 36, 'incomplete matrix'
    for meta in root.glob('**/*.run.json'):
        assert read(meta)['exit'] == 0, str(meta)
    units = {}
    churn = []
    for tier in (1, 3):
        harness = [r for r in summary['harness'] if r['tier'] == tier]
        units[f'harness/T{tier}/episodes'] = sum(r['episodes'] for r in harness)
        speeds, stopped = [], []
        for row in harness:
            stem = f't{tier}-b{row["index"]}'
            units[f'harness/{stem}/max'] = row['max']
            units[f'harness/{stem}/episodes'] = row['episodes']
            sidecar = [r for r in read(root / 'sidecar/harness' / (stem + '.json.gz')) if r['samples']]
            assert len(sidecar) == 1
            data = sidecar[0]
            assert data['samples'] and len(data['churn']) == 3
            speeds.append(statistics.mean(s['meanSpeed'] for s in data['samples']))
            stopped.append(statistics.mean(s['stoppedShare'] for s in data['samples']))
            churn.extend({'cell': stem, **bin, 'total': bin['spawn'] + bin['despawn']}
                         for bin in data['churn'])
        units[f'harness/T{tier}/meanSpeed'] = statistics.mean(speeds)
        units[f'harness/T{tier}/stoppedShare'] = statistics.mean(stopped)
    for minutes in (15, 30):
        for tier in (1, 3):
            for seed in (1, 2, 3):
                rows = [r for r in summary['headline']
                        if (r['minutes'], r['tier'], r['seed']) == (minutes, tier, seed)]
                assert len(rows) == 3 and all('lock' in r for r in rows)
                units[f'headline/{minutes}/T{tier}/s{seed}/episodes'] = sum(r['lock']['episodes'] for r in rows)
            for area in range(3):
                rows = [r for r in summary['headline']
                        if (r['minutes'], r['tier'], r['area']) == (minutes, tier, area)]
                units[f'headline/{minutes}/T{tier}/area{area}/meanLockMax'] = statistics.mean(r['lock']['max'] for r in rows)
    return units, churn


def scalar_payload(path):
    data = read(path)
    data = data['cells'] if 'cells' in data else data['results']
    def clean(value, parent=''):
        if isinstance(value, dict):
            return {k: clean(v, k) for k, v in value.items()
                    if k != 'wallS' and not (parent == 'fleet' and k == 'ms')}
        if isinstance(value, list):
            return [clean(v, parent) for v in value]
        return value
    return clean(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--base', default='base1')
    parser.add_argument('--repeat', default='base2')
    args = parser.parse_args()
    a, churn_a = collect(args.out / 'ev' / args.base)
    b, churn_b = collect(args.out / 'ev' / args.repeat)
    assert a.keys() == b.keys()
    churn_median = statistics.median(r['total'] for r in churn_a)
    cap = max(1, min(2, math.floor(.02 * churn_median)))
    identity = []
    for path in sorted((args.out / 'ev' / args.base).glob('harness/*.json.gz')):
        relative = path.relative_to(args.out / 'ev' / args.base)
        identity.append({'file': str(relative), 'identical': scalar_payload(path) == scalar_payload(args.out / 'ev' / args.repeat / relative)})
    for path in sorted((args.out / 'ev' / args.base).glob('matrix-*/*.json.gz')):
        if '.diag.' in path.name:
            continue
        relative = path.relative_to(args.out / 'ev' / args.base)
        identity.append({'file': str(relative), 'identical': scalar_payload(path) == scalar_payload(args.out / 'ev' / args.repeat / relative)})
    inputs = {}
    for label in (args.base, args.repeat):
        root = args.out / 'ev' / label
        for path in sorted(root.glob('**/*')):
            if path.is_file() and (path.suffix == '.gz' or path.name.endswith('manifest.json')):
                inputs[str(path.relative_to(args.out))] = hashlib.sha256(path.read_bytes()).hexdigest()
    result = {'base': args.base, 'repeat': args.repeat, 'retireCap10min': cap,
              'churnMedian': churn_median, 'churnPolicy': 'road spawn+despawn, all 54 bubbles, three disjoint 600 s bins, initial fill included',
              'units': {k: {'base': a[k], 'repeat': b[k], 'envelope': abs(a[k] - b[k])} for k in a},
              'churnBase': churn_a, 'churnRepeat': churn_b, 'rawIdentity': identity, 'inputs': inputs}
    (args.out / 'base-envelope.json').write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps({'units': len(a), 'nonzeroEnvelope': sum(abs(a[k]-b[k]) != 0 for k in a),
                      'rawIdentical': sum(r['identical'] for r in identity), 'rawFiles': len(identity),
                      'churnMedian': churn_median, 'RETIRE_CAP_10MIN': cap}))


if __name__ == '__main__':
    main()
