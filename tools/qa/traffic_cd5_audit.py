"""Independently check CD5 report inputs, selected metrics and final verdict."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path


def read(path):
    path = Path(path)
    if not path.exists():
        path = Path(str(path) + '.gz')
    data = path.read_bytes()
    return json.loads(gzip.decompress(data) if path.suffix == '.gz' else data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--evidence', type=Path, required=True)
    parser.add_argument('--repo', type=Path, default=Path(__file__).resolve().parents[2])
    args = parser.parse_args()
    evidence, repo = args.evidence.resolve(), args.repo.resolve()
    analysis = read(evidence/'REPORT_ANALYSIS.json.gz')
    manifest = read(evidence/'REPORT_INPUTS.json')
    for name, row in manifest.items():
        data = Path(name).read_bytes()
        assert len(data) == row['bytes'], name
        assert hashlib.sha256(data).hexdigest() == row['sha256'], name

    areas = ['Centre', 'ĐBP', 'Cầu Đất']
    expected = {(area, tier, seed) for area in areas for tier in [1, 3] for seed in [1, 2, 3]}
    key = lambda row: (row['area'], row['tier'], row['seed'])
    assert {key(row) for row in analysis['cells']} == expected
    assert {(*key(row), row['minutes']) for row in analysis['locks']} == {
        (*cell, minutes) for cell in expected for minutes in [15, 30]}
    assert {key(row) for row in analysis['d7']} == expected
    assert len(analysis['cycles']) == sum(row['cycles'] for row in analysis['locks'])

    checks = 0
    for cell in analysis['cells']:
        data = read(evidence/f"final3/t{cell['tier']}-s{cell['seed']}.json")
        result = data['results'][areas.index(cell['area'])]
        approaches = [a for j in result['junctions'] for a in j['approaches']]
        held = sum(a['green']['heldWhileGreen'] + a['green']['stillNotHeld'] for a in approaches)
        green = sum(a['green']['T'] for a in approaches)
        assert abs(cell['metrics']['CD5']['D4'] - held/green*100) < 1e-9
        assert cell['metrics']['CD5']['D3s'] == result['globalMetrics']['boxConflictVehS']
        checks += 2
    for row in analysis['d4']:
        data = read(evidence.parent/f"cd2/pending-owner-matrix-live/t{row['tier']}-s{row['seed']}.json")
        result = data['results'][areas.index(row['area'])]
        assert row['liveBoxStopAll'] == result['globalMetrics']['boxStopVehSAll']
        assert row['liveBoxVehS'] == result['globalMetrics']['boxConflictVehS']
        checks += 2
    for row in analysis['deadends']:
        assert row['covered'] == row['nodes']
        assert row['bubbles'] == len(row['cells'])
        actual = read(evidence/f"deadends3-t{row['tier']}.json")
        assert len(actual['cells']) == len(actual['plan'])
        assert row['cycles'] == sum(c['cycles'] for c in actual['cells'])
        assert row['maxSpur'] == max(s['maxStationary'] for c in actual['cells'] for s in c['spurs'])

    report = (repo/'docs/TRAFFIC-CD5_REPORT.md').read_bytes()
    assert report == (repo.parent/'traffic/TRAFFIC-CD5_REPORT.md').read_bytes()
    failed = [name for name, gate in analysis['gates'].items() if not gate['pass']]
    last = report.decode('utf-8').rstrip().splitlines()[-1]
    assert last == ('STATUS: NO-GO: ' + '; '.join(failed) if failed else 'STATUS: GO')
    result = dict(passAudit=True, rawFilesHashed=len(manifest), independentMetricChecks=checks,
                  reportSha256=hashlib.sha256(report).hexdigest(), failedShipGates=failed)
    (evidence/'REPORT_AUDIT.json').write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding='utf-8')
    print(json.dumps(result, ensure_ascii=False))


if __name__ == '__main__':
    main()
