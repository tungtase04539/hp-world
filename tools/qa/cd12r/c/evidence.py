"""Fail-closed dispatch preflight; a valid prior never replaces the P6 gate.

Only reads supplied evidence and the current tree. It does not reconstruct
missing provenance from reports or execute/retry simulation cells.
"""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path, PurePosixPath

FLOOR = 'cc18e55e7df7c9a00fbac78012363709991bf24f'


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def read(p):
    return json.loads(p.read_text(encoding='utf-8'))


def prior(args):
    directory = args.index.absolute().parent
    current = args.current.resolve()
    errors = []
    result = {'schema': 'cd12rc-prior-check/1', 'index': str(args.index),
              'current': str(current), 'floorCommit': FLOOR,
              'inventory': [str(p.relative_to(directory)) for p in sorted(directory.rglob('*')) if p.is_file()],
              'reports': {}, 'branch': None, 'errors': errors}

    def require(condition, message):
        if not condition:
            errors.append(message)
        return bool(condition)

    def supplied(name, hashes):
        if not isinstance(name, str):
            errors.append('Missing supplied artifact path')
            return None
        rel = PurePosixPath(name)
        if not require(not rel.is_absolute() and '..' not in rel.parts and '\\' not in name,
                       'Unsafe supplied path: ' + name):
            return None
        p = directory / name
        if not require(p.is_file() and not any(q.is_symlink() for q in [p, *p.parents] if q != directory.parent),
                       'Missing/non-regular supplied artifact: ' + name):
            return None
        if not require(name in hashes and digest(p) == hashes[name], 'Unbound/mismatched artifact: ' + name):
            return None
        return p

    # Report markers are corroboration, never a substitute for source manifests.
    for tag, filename in [('J', 'CD12Ra_REPORT.md'), ('P', 'CD12Rb_REPORT.md')]:
        p = current / 'docs' / filename
        if require(p.is_file(), 'Missing current report: ' + filename):
            matches = re.findall(r'^CD12R_' + tag + r'_DECIDED: (KEPT|REVERTED|NO_CANDIDATE)$', p.read_text(), re.M)
            require(len(matches) == 1, 'Missing/ambiguous current decision: ' + tag)
            result['reports'][tag] = {'sha256': digest(p), 'markers': matches}

    index = None
    if require(args.index.is_file() and not args.index.is_symlink(), 'Missing prior/index.json: dispatch provenance was not supplied'):
        try:
            index = read(args.index)
        except (ValueError, OSError) as error:
            errors.append('Unreadable prior index: ' + str(error))
    if isinstance(index, dict):
        require(index.get('schema') == 'cd12r-prior/1', 'Unsupported prior schema')
        require(index.get('floorCommit') == FLOOR, 'Wrong frozen floor')
        require(bool(re.fullmatch(r'[0-9a-f]{40}', str(index.get('combinedCommit', '')))), 'Missing combined commit provenance')
        require(index.get('laterMergedTag') in ['J', 'P'], 'Missing later-merge ordering')
        node = subprocess.check_output(['node', '--version'], text=True).strip()
        require(index.get('nodeVersion') == node, 'Incompatible Node version')
        for key in ['observerHashes', 'loaderHashes', 'planHash', 'seedPolicy']:
            require(bool(index.get(key)), 'Missing measurement environment: ' + key)
        hashes = index.get('files', {})
        if require(isinstance(hashes, dict) and bool(hashes), 'Missing supplied-file hashes'):
            for name, sha in hashes.items():
                require(bool(re.fullmatch(r'[0-9a-f]{64}', str(sha))), 'Invalid SHA256 for ' + name)
                supplied(name, hashes)
            unbound = set(result['inventory']) - {'index.json'} - set(hashes)
            require(not unbound, 'Unbound supplied files: ' + ', '.join(sorted(unbound)))
        final_sources = {}
        kept = []
        for tag, owned in [('J', 'js/traffic_control.js'), ('P', 'js/traffic.js')]:
            d = index.get('decisions', {}).get(tag, {})
            markers = result['reports'].get(tag, {}).get('markers', [])
            require(len(markers) == 1 and d.get('marker') == markers[0], 'Decision disagreement: ' + tag)
            report = supplied(d.get('report'), hashes)
            if report:
                require(digest(report) == result['reports'].get(tag, {}).get('sha256'), 'Report differs from current: ' + tag)
            manifests = []
            for key in ['parentSourceManifest', 'finalSourceManifest']:
                p = supplied(d.get(key), hashes)
                manifest = read(p) if p else {}
                files = manifest.get('files', {})
                require(isinstance(files, dict) and bool(files), 'Missing source manifest entries: ' + tag + '/' + key)
                if p:
                    for rel, sha in files.items():
                        actual = supplied(str((p.parent / rel).relative_to(directory)), hashes)
                        if actual:
                            require(digest(actual) == sha, 'Source manifest mismatch: ' + tag + '/' + rel)
                manifests.append(files)
            parent, final = manifests
            delta = sorted(k for k in set(parent) | set(final) if parent.get(k) != final.get(k))
            actual_kept = bool(delta)
            require(isinstance(d.get('runtimeKept'), bool) and d['runtimeKept'] == actual_kept,
                    'runtimeKept disagrees with actual source delta: ' + tag)
            require(not (set(delta) - {owned}), 'Unexpected runtime ownership delta: ' + tag)
            if tag == 'P':
                require(bool(d.get('pyDisposition')), 'Missing separate P-y disposition')
            if actual_kept:
                kept.append(tag)
                # Retention cannot be accepted from a marker or a generic pass flag.
                errors.append(tag + ' retained runtime requires complete raw/gate/strict/CPU/lockstep certification; this preflight supplies no such certificate')
            final_sources[tag] = final
        if all(final_sources.values()):
            for tag, files in final_sources.items():
                for rel, sha in files.items():
                    if rel in ['js/traffic_control.js', 'js/traffic.js'] and rel != ('js/traffic_control.js' if tag == 'J' else 'js/traffic.js'):
                        continue
                    p = current / rel
                    require(p.is_file() and digest(p) == sha, 'Combined tree does not match final ' + tag + ': ' + rel)
            result['branch'] = 'neither-kept' if not kept else ('both-kept' if len(kept) == 2 else 'exactly-one-kept')
    elif index is not None:
        errors.append('Prior index is not an object')
    result['pass'] = not errors
    result['integrationStatus'] = 'P6_REQUIRED' if result['pass'] else 'INTEGRATION_INCOMPLETE'
    args.out.mkdir(parents=True, exist_ok=True)
    output = args.out / 'prior.json'
    with output.open('x', encoding='utf-8') as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(json.dumps(result, ensure_ascii=False))
    return result['pass']


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest='command', required=True)
    c = sub.add_parser('prior')
    c.add_argument('--index', type=Path, required=True)
    c.add_argument('--current', type=Path, required=True)
    c.add_argument('--out', type=Path, required=True)
    args = p.parse_args()
    raise SystemExit(0 if prior(args) else 1)


if __name__ == '__main__':
    main()
