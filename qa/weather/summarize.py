"""Snapshot local A4 QA evidence without replacing acceptance gates."""
from datetime import datetime, timezone
from pathlib import Path
import hashlib
import json
import re

WORKTREE = Path(__file__).resolve().parents[2]
SOURCE = WORKTREE.parent / 'weather_qa_v2'
OUTPUT = WORKTREE / 'qa' / 'weather' / 'results_v2.json'
GATES = ('cpu', 'gpu', 'calls', 'frame')
APP_FILES = ('js/main.js', 'js/daynight.js', 'js/weatherfx.js', 'js/weather.js', 'js/roadtex.js', 'js/skymodel.js')
CURRENT_HASHES = {name: hashlib.sha256((WORKTREE / name).read_bytes()).hexdigest() for name in APP_FILES}


def source_match(report):
    hashes = report.get('sourceHashes', {})
    missing = [name for name in APP_FILES if name not in hashes]
    mismatches = [name for name in APP_FILES if name in hashes and hashes[name] != CURRENT_HASHES[name]]
    return {'matchesCurrentSource': not missing and not mismatches,
            'missing': missing, 'mismatches': mismatches,
            'classification': 'current-source' if not missing and not mismatches else 'reference-not-final-source'}


def load_report(name, filename='report.json'):
    path = SOURCE / name / filename
    result = {'source': str(path), 'status': 'pending'}
    if not path.exists():
        result['reason'] = 'Report absent'
        return result
    try:
        report = json.loads(path.read_text(encoding='utf-8-sig'))
    except (OSError, ValueError) as error:
        result.update(status='incomplete', reason=str(error))
        return result
    result.update(status='recorded', report=report, sourceValidation=source_match(report),
                  sourceModifiedAt=datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).isoformat())
    return result


def gates_summary(pairs):
    totals = {key: {'pass': 0, 'fail': 0, 'unverified': 0} for key in GATES}
    for pair in pairs:
        for key in GATES:
            value = pair.get('pass', {}).get(key) if pair.get('valid') is True else None
            label = 'pass' if value is True else 'fail' if value is False else 'unverified'
            totals[key][label] += 1
    return totals


def read_log(path):
    raw = path.read_bytes()
    if raw.startswith((b'\xff\xfe', b'\xfe\xff')):
        return raw.decode('utf-16', errors='replace')
    if raw[:400].count(b'\x00') > 40:
        return raw.decode('utf-16-le', errors='replace')
    return raw.decode('utf-8-sig', errors='replace')


def diag(name):
    path = SOURCE / ('diag_' + name + '.log')
    result = {'source': str(path), 'status': 'pending'}
    if not path.exists():
        result['reason'] = 'Log absent'
        return result
    text = read_log(path)
    # This is the exact final success marker emitted by tools/diag.mjs.
    marker = 'T\u1ea4T C\u1ea2 TH\u1ef0C TH\u1ec2 OK \u2014 0 l\u1ed7i JS'
    if marker in text and not re.search(r'(?m)^JS:|pageerror:|V\u1ea4N \u0110\u1ec0:', text):
        result.update(status='pass', zeroJSErrors=True)
    elif re.search(r'(?m)^JS:|pageerror:|V\u1ea4N \u0110\u1ec0:|Error:', text):
        result.update(status='fail', zeroJSErrors=False)
    else:
        result.update(reason='No explicit final diagnostic success marker; run may be pending')
    result['tail'] = text[-1600:]
    return result


def tests():
    path = SOURCE / ('tests_head.log' if (SOURCE / 'tests_head.log').exists() else 'tests.log')
    result = {'source': str(path), 'status': 'pending', 'counts': {}}
    if not path.exists():
        result['reason'] = 'Log absent'
        return result
    text = read_log(path)
    # Supports Node spec reporter and TAP summary output.
    for key in ('tests', 'suites', 'pass', 'fail', 'cancelled', 'skipped', 'todo'):
        matches = re.findall(r'(?m)^\s*(?:\u2139|#)?\s*' + key + r'\s+(\d+)\s*$', text)
        if matches:
            result['counts'][key] = int(matches[-1])
    counts = result['counts']
    required = ('tests', 'pass', 'fail', 'cancelled', 'skipped')
    if all(key in counts for key in required):
        result['status'] = 'pass' if counts['fail'] == counts['cancelled'] == 0 and counts['tests'] == counts['pass'] + counts['skipped'] else 'fail'
    else:
        result['reason'] = 'Complete Node test summary not yet present'
    result['tail'] = text[-1200:]
    return result


result = {
    'baselineCommit': '7e092ab',
    'measuredAt': datetime.now(timezone.utc).isoformat(),
    'measuredAtMeaning': 'UTC evidence snapshot time; each source report retains its file timestamp',
    'sourceRoot': str(SOURCE),
    'currentSourceHashes': CURRENT_HASHES,
    'status': 'incomplete',
    'method': {
        'mainCPU': 'Actual whole animate callback wall duration, including update/render submission and blocked driver waits; not controller-only CPU.',
        'historicalCPU': 'Earlier RAF timestamp-to-task latency was invalid as CPU execution time.',
        'executionCPU': 'Optional separate trace marker thread-tick deltas with complete callback coverage. Excludes blocked waits/preemption. Tracing has observer overhead.',
        'acceptance': 'Main untraced CPU/GPU/calls/frame gates remain authoritative here; trace/smoke never replace a failed main gate.',
        'night': 'Source artifact evidence only; current-source validation requires all six app SHA256 hashes to match. Missing or mismatched hashes cannot validate later edits.',
    },
    'main': {}, 'totals': {key: {'pass': 0, 'fail': 0, 'unverified': 0} for key in GATES},
    'traces': {}, 'smoke': {}, 'beforeShadowReferences': {},
    'historicalReference': 'Before-shadow untraced matrix had 6 CPU wall gate failures across 27 pairs; retained as reference, never replaced by trace/controller results.',
    'pendingOrFailed': [],
}
for name in ('dgpu_full', 'igpu_auto', 'igpu_lite'):
    entry = load_report(name)
    report = entry.get('report', {})
    pairs = report.get('pairs', [])
    entry['reportedGates'] = gates_summary(pairs)
    final_source = entry.get('sourceValidation', {}).get('matchesCurrentSource') is True
    entry['gates'] = gates_summary(pairs if final_source else [dict(pair, valid=False) for pair in pairs])
    if not final_source:
        result['pendingOrFailed'].append(name + ': source hashes missing or mismatch; reported gates are reference only')
    result['beforeShadowReferences'][name] = load_report(name, 'report_before_shadow.json')
    result['main'][name] = entry
    if not report or not pairs:
        result['pendingOrFailed'].append(name + ': main report or paired controls absent')
    if report.get('errors'):
        result['pendingOrFailed'].append(name + ': recorded JavaScript/tool errors')
    for key in GATES:
        for label in ('pass', 'fail', 'unverified'):
            result['totals'][key][label] += entry['gates'][key][label]
        if entry['gates'][key]['fail'] or entry['gates'][key]['unverified']:
            result['pendingOrFailed'].append(name + ': ' + key + ' gate failed or unverified')

for name in ('dgpu_trace', 'igpu_trace', 'lite_trace'):
    result['traces'][name] = load_report(name)
for path in sorted(SOURCE.glob('*smoke*')):
    if path.is_dir():
        result['smoke'][path.name] = load_report(path.name)
result['night'] = load_report('night')
result['daytimeCaptures'] = {}
for name in ('dgpu_shots_final', 'igpu_shots_final'):
    entry = load_report(name)
    entry['imageCount'] = len(list((SOURCE / name).glob('*.png')))
    result['daytimeCaptures'][name] = entry
    if entry['imageCount'] != 40 or not entry.get('sourceValidation', {}).get('matchesCurrentSource') or entry.get('report', {}).get('errors'):
        result['pendingOrFailed'].append(name + ': final 40-view capture absent, source mismatch, or browser errors')
result['diagnostics'] = {name: diag(name) for name in ('full', 'lite')}
result['tests'] = tests()
for name, entry in result['diagnostics'].items():
    if entry['status'] != 'pass':
        result['pendingOrFailed'].append('diag ' + name + ': ' + entry['status'])
if result['tests']['status'] != 'pass':
    result['pendingOrFailed'].append('tests: ' + result['tests']['status'])
if result['night']['status'] != 'recorded':
    result['pendingOrFailed'].append('night source report pending')
elif not result['night'].get('sourceValidation', {}).get('matchesCurrentSource'):
    result['pendingOrFailed'].append('night source hashes missing or mismatch; reference only')
elif result['night'].get('report', {}).get('errors'):
    result['pendingOrFailed'].append('night source report contains errors')
# Passing this evidence summary still does not certify final visual acceptance.
if not result['pendingOrFailed']:
    result['status'] = 'recorded-gates-pass-visual-review-required'
OUTPUT.write_text(json.dumps(result, ensure_ascii=True, indent=2) + '\n', encoding='utf-8')
print(str(OUTPUT))
print('status=' + result['status'])
print('main gate totals=' + json.dumps(result['totals'], sort_keys=True))
print('tests=' + json.dumps(result['tests']['counts'], sort_keys=True))
