"""Build A4 local review artifacts; never imported into the game or published."""
from pathlib import Path
import argparse
import hashlib
import json
from PIL import Image, ImageDraw, ImageFont

parser = argparse.ArgumentParser()
parser.add_argument('--source', default='weather_qa_v2', help='Sibling QA directory, or absolute path')
parser.add_argument('--suffix', default='_v2')
parser.add_argument('--reports-only', action='store_true')
args = parser.parse_args()
root = Path(__file__).resolve().parents[3]
source = root / args.source
worktree = Path(__file__).resolve().parents[2]
app_files = ['js/main.js', 'js/daynight.js', 'js/weatherfx.js', 'js/weather.js', 'js/roadtex.js', 'js/skymodel.js']
current_hashes = {name: hashlib.sha256((worktree / name).read_bytes()).hexdigest() for name in app_files}


def source_check(report):
    hashes = report.get('sourceHashes', {})
    missing = [name for name in app_files if name not in hashes]
    mismatches = [name for name in app_files if name in hashes and hashes[name] != current_hashes[name]]
    valid = not missing and not mismatches
    return valid, ('current source SHA256 matches' if valid else 'REFERENCE, NOT FINAL SOURCE; missing=' + ','.join(missing) + '; mismatches=' + ','.join(mismatches))

views = ['street', 'junction', 'opera', 'center', 'lake', 'river', 'quay', 'east']
states = [('clear', 'Nắng'), ('overcast', 'Âm u'), ('drizzle', 'Mưa phùn'), ('showers', 'Mưa rào'), ('fog', 'Sương')]
groups = [('dgpu_full', 'dGPU / full'), ('igpu_auto', 'iGPU / auto')]

if not args.reports_only:
    font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 18)
    small = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 14)
    # 80 images, decoded one at a time: 2000 x 4040 output, no full-size montage.
    canvas = Image.new('RGB', (2000, 4040), '#162027')
    draw = ImageDraw.Draw(canvas)
    for group_index, (name, label) in enumerate(groups):
        top = group_index * 2020
        report_path = source / name / 'report.json'
        report = json.loads(report_path.read_text(encoding='utf-8'))
        draw.text((12, top + 4), f"{label} — __hp.tier={report['tier']} — {report['gpu']}", font=small, fill='white')
        for col, (_, title) in enumerate(states):
            draw.text((col * 400 + 10, top + 25), title, font=font, fill='white')
        for row, view in enumerate(views):
            y = top + 60 + row * 245
            for col, (state, _) in enumerate(states):
                with Image.open(source / name / f'{state}_{view}.png') as original:
                    im = original.convert('RGB')
                    im.thumbnail((400, 225), Image.Resampling.LANCZOS)
                    canvas.paste(im, (col * 400, y))
                    im.close()
                draw.text((col * 400 + 8, y + 226), view, font=small, fill='white')
    contact = root / f'weather_contact{args.suffix}.jpg'
    canvas.save(contact, quality=91)
    canvas.close()
    print(contact)

rows = [
    '# A4 weather performance evidence', '',
    'Measurements use one pinned browser session per GPU, frozen 08:00, the same street camera, DPR and traffic settings. '
    'Each enabled state is compared with the mean of its adjacent disabled controls. '
    'CPU p95 measures the complete actual `animate` callback (updates and all render submissions). '
    'The earlier timestamp-to-next-task CPU measurement included scheduler/compositor delay and is invalid as a CPU execution measurement; '
    '`rafToTaskP95` preserves that latency separately. Frame p95 is still measured and retains scheduler effects. '
    'GPU timer queries sum all renderer passes per frame; incomplete/disjoint results cannot certify a GPU pass. '
    'No A3/F4 threshold is relaxed. Dynamic traffic, GC and concurrent host CPU work can still affect paired deltas.', '',
    '| GPU / TIER | State | Frame p50 / p95 ms | CPU p95 ms | Legacy latency p95 ms | Controller p95 ms | GPU p95 ms | Calls median / p95 | Heap MB |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|',
]
notes = []
gates = [
    '| GPU / TIER | State | ΔCPU p95 / cap ms | ΔGPU p95 / cap ms | Δcalls p95 / cap | Frame p95 regression / cap | CPU | GPU | Calls | Frame |',
    '|---|---|---:|---:|---:|---:|---|---|---|---|',
]

def number(value, digits=3):
    return 'unavailable' if value is None else f'{value:.{digits}f}'

def status(value):
    return 'PASS' if value is True else 'FAIL' if value is False else 'UNVERIFIED'

for name in ['dgpu_full', 'igpu_auto', 'igpu_lite', 'software']:
    file = source / name / 'report.json'
    if not file.exists():
        notes.append(f'{name}: report unavailable; not certified.')
        continue
    report = json.loads(file.read_text(encoding='utf-8'))
    source_valid, source_note = source_check(report)
    notes.append(f'{name}: {source_note}.')
    notes.append(f"{name}: `__hp.tier={report['tier']}`; `__hp.gpu={report['gpu']}`; JS/probe errors: {len(report.get('errors', []))}; source: `{file}`.")
    if report.get('method'):
        notes.append(f"{name} method: `{json.dumps(report['method'], ensure_ascii=False)}`.")
    for p in report.get('perf', []):
        rows.append(f"| {name} / {p['tier']} | {p['state']} | {p['p50']} / {p['p95']} | {p['cpuP95']} | {p.get('rafToTaskP95', 'unavailable')} | {p.get('weatherCpuP95', 'unavailable')} | {p['gpuP95']} | {p['calls']} / {p['callsP95']} | {number(p.get('heapMB'), 1)} |")
    pairs = report.get('pairs', [])
    if not pairs and report.get('perf'):
        notes.append(f'{name}: paired budget results missing; not certified.')
    for pair in pairs:
        if not pair.get('valid'):
            gates.append(f"| {name} / {report['tier']} | {pair['state']} | unavailable | unavailable | unavailable | unavailable | UNVERIFIED | UNVERIFIED | UNVERIFIED | UNVERIFIED |")
            notes.append(f"{name}/{pair['state']}: {pair.get('reason', 'invalid pair')}.")
            continue
        delta, cap, passed = pair['delta'], pair['caps'], pair['pass'] if source_valid else {}
        frame = delta.get('frameRegression')
        gates.append(f"| {name} / {pair['tier']} | {pair['state']} | {number(delta.get('cpuP95'))} / {cap['cpu']} | {number(delta.get('gpuP95'))} / {cap['gpu']} | {number(delta.get('callsP95'), 1)} / {cap['calls']} | {number(None if frame is None else frame * 100, 1)}% / 10% | {status(passed.get('cpu'))} | {status(passed.get('gpu'))} | {status(passed.get('calls'))} | {status(passed.get('frame'))} |")
        baseline = pair.get('baseline', {})
        notes.append(f"{name}/{pair['state']}: disabled frame p95 baseline {number(baseline.get('frameP95'))} ms; disabled CPU p95 {number(baseline.get('cpuP95'))} ms.")

trace_rows = [
    '## Optional execution CPU trace evidence', '',
    'These separate trace runs do not replace the untraced A3/F4 gates above. '
    'Execution CPU uses complete same-process/thread marker timestamp differences (`end.tts - begin.tts`); '
    'it excludes scheduler preemption and blocked driver waits that remain in callback wall time. '
    'Whole-callback wall CPU and frame regression remain visible. '
    'Tracing has observer overhead, including when only `blink.user_timing` is enabled; '
    'compare only paired controls from the same trace run. Missing or incomplete thread clocks remain unverified.', '',
    '| Trace GPU / TIER | State | Thread CPU p95 ms | ?thread CPU / A3 cap ms | Thread gate | ?wall CPU / cap ms | Wall gate | Frame regression / 10% cap | Frame gate | Coverage |',
    '|---|---|---:|---:|---|---:|---|---:|---|---|',
]
trace_notes = []
for name in ['dgpu_trace', 'igpu_trace', 'lite_trace']:
    file = source / name / 'report.json'
    if not file.exists():
        trace_notes.append(f'{name}: no trace report; execution CPU unverified.')
        continue
    report = json.loads(file.read_text(encoding='utf-8'))
    trace_source_valid, trace_source_note = source_check(report)
    trace_label = name if trace_source_valid else name + ' (reference)'
    trace_notes.append(f'{name}: {trace_source_note}; trace remains diagnostic only.')
    trace_notes.append(f"{name}: `__hp.tier={report['tier']}`; `__hp.gpu={report['gpu']}`; JS/probe errors: {len(report.get('errors', []))}; source: `{file}`.")
    active = [p for p in report.get('perf', []) if p.get('state') != 'off']
    pairs = report.get('pairs', [])
    for p in active:
        # Keep repeated occurrences paired in order rather than silently selecting
        # the last state when a trace session repeats the same weather preset.
        pair = next((entry for entry in pairs if entry.get('state') == p['state']), {})
        if pair:
            pairs = pairs[pairs.index(pair) + 1:]
        coverage = p.get('cpuThreadTrace', {})
        valid = coverage.get('valid') is True
        coverage_text = f"{'complete' if valid else 'UNVERIFIED'} {coverage.get('samples', '?')}/{coverage.get('expected', '?')}"
        if not valid and coverage.get('reason'):
            coverage_text += f" ({coverage['reason']})"
        delta, cap, passed = pair.get('delta', {}), pair.get('caps', {}), pair.get('pass', {})
        frame = delta.get('frameRegression')
        trace_rows.append(f"| {trace_label} / {p['tier']} | {p['state']} | {number(p.get('cpuThreadP95'))} | {number(delta.get('cpuThreadP95'))} / {cap.get('cpu', 'unavailable')} | {status(passed.get('cpuThread'))} | {number(delta.get('cpuP95'))} / {cap.get('cpu', 'unavailable')} | {status(passed.get('cpu'))} | {number(None if frame is None else frame * 100, 1)}% | {status(passed.get('frame'))} | {coverage_text} |")
    for p in report.get('perf', []):
        coverage = p.get('cpuThreadTrace', {})
        trace_notes.append(f"{name}/{p['state']}: coverage {coverage.get('samples', '?')}/{coverage.get('expected', '?')}, valid={coverage.get('valid', False)}; method: {coverage.get('method', 'unavailable')}.")

# Smoke results are explicitly separate from the acceptance measurements.
for file in sorted(source.glob('*smoke*/report.json')):
    report = json.loads(file.read_text(encoding='utf-8'))
    values = report.get('perf', [])
    valid = sum(p.get('cpuThreadTrace', {}).get('valid') is True for p in values)
    _, smoke_source_note = source_check(report)
    trace_notes.append(f'{file.parent.name}: {smoke_source_note}.')
    trace_notes.append(f"Smoke only `{file.parent.name}`: TIER {report.get('tier', '?')}, `{report.get('gpu', 'unknown GPU')}`; valid thread-clock coverage in {valid}/{len(values)} samples; JS/probe errors {len(report.get('errors', []))}. This is availability evidence, not the full acceptance run.")

night_file = source / 'night' / 'report.json'
if night_file.exists():
    night_report = json.loads(night_file.read_text(encoding='utf-8'))
    _, night_source_note = source_check(night_report)
    notes.append(f'Night source artifact `{night_file}`: {night_source_note}; no implicit claim about later visual edits.')
else:
    notes.append('Night source report pending.')

reference_rows = ['', '## Before-shadow reference', '',
                  'The earlier untraced matrix recorded six CPU wall gate failures across 27 pairs. These remain historical failures; trace/controller CPU results never replace main wall gates. Reports below are source artifacts from before shadow-refresh suppression.']
for name in ['dgpu_full', 'igpu_auto', 'igpu_lite']:
    file = source / name / 'report_before_shadow.json'
    if file.exists():
        report = json.loads(file.read_text(encoding='utf-8'))
        failed = sum(p.get('pass', {}).get('cpu') is False for p in report.get('pairs', []))
        reference_rows.append(f'{name}: {failed} CPU wall gate failures; reference `{file}`.')

rows += ['', '## Paired A3 / F4 gates', '', *gates, '', *notes,
         '', *trace_rows, '', *trace_notes, *reference_rows,
         '', 'Software fallback is not hardware GPU certification. A passing delta does not establish the absolute 60 FPS TIER2/3 or 30 FPS TIER1 target. Missing reports, invalid queries and missing paired controls remain unverified.']
perf = root / f'weather_perf{args.suffix}.md'
perf.write_text('\n'.join(rows) + '\n', encoding='utf-8')
print(perf)
