"""Build the requested local review artifact, never a game asset."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageStat

root = Path(__file__).resolve().parents[3]
shots = root / 'weather_qa' / 'dgpu_full'
font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 24)
small = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 18)
views = ['street', 'junction', 'opera', 'center', 'lake', 'river', 'quay', 'east']
states = [('clear', 'Nắng / quang'), ('showers', 'Mưa rào'), ('fog', 'Sương')]
canvas = Image.new('RGB', (1440, 8 * 294 + 50), '#162027')
draw = ImageDraw.Draw(canvas)
for col, (_, title) in enumerate(states):
    draw.text((col * 480 + 14, 10), title, font=font, fill='white')
for row, view in enumerate(views):
    for col, (state, _) in enumerate(states):
        im = Image.open(shots / f'{state}_{view}.png').convert('RGB')
        im.thumbnail((480, 270))
        canvas.paste(im, (col * 480, 50 + row * 294))
        draw.text((col * 480 + 8, 321 + row * 294), view, font=small, fill='white')
canvas.save(root / 'weather_contact.jpg', quality=92)

rows = ['| GPU / TIER | State | Frame p50 / p95 ms | CPU p95 ms | Weather controller p95 ms | GPU p95 ms | Calls median / p95 | Heap MB |',
        '|---|---|---:|---:|---:|---:|---:|---:|']
reports = []
notes = []
for name in ['dgpu_full', 'igpu_auto', 'igpu_lite', 'software']:
    file = root / 'weather_qa' / name / 'report.json'
    if not file.exists():
        continue
    report = json.loads(file.read_text(encoding='utf-8'))
    reports.append(report)
    for p in report['perf']:
        rows.append(f"| {name} / {p['tier']} | {p['state']} | {p['p50']} / {p['p95']} | {p['cpuP95']} | {p.get('weatherCpuP95', 'not sampled')} | {p['gpuP95']} | {p['calls']} / {p['callsP95']} | {p['heapMB']:.1f} |")
    notes.append(f"{name}: `{report['gpu']}`; JS errors: {len(report['errors'])}.")
proof = root / 'weather_qa' / 'sunny_proof'
comparison = proof if (proof / 'clear_street.png').exists() else shots
before = Image.open(comparison / 'before.png').convert('RGB')
after = Image.open(comparison / 'clear_street.png').convert('RGB')
diff = ImageChops.difference(before, after)
stats = {'source': str(comparison), 'mean_abs_rgb': ImageStat.Stat(diff).mean,
         'changed_pixels': sum(px != (0, 0, 0) for px in diff.getdata()),
         'total_pixels': before.width * before.height}
(root / 'weather_qa' / 'sunny_comparison.json').write_text(json.dumps(stats, indent=2))
budget = ['\nA3 estimates vs mean of the two bracketing disabled samples. Dynamic traffic and scheduler noise remain in full-frame deltas.',
          '\n| TIER | Max calls-p95 delta / cap | Max GPU p95 delta / cap ms | Max frame-p95 regression | Max whole-frame CPU p95 delta / cap ms | Controller CPU max p95 ms |',
          '|---|---:|---:|---:|---:|---:|']
for report in reports:
    off = [p for p in report['perf'] if p['state'] == 'off']
    active = [p for p in report['perf'] if p['state'] != 'off']
    if not off or not active:
        continue
    avg = lambda key: sum(p[key] for p in off) / len(off)
    tier = report['tier']
    gpu_delta = max(p['gpuP95'] for p in active) - avg('gpuP95') if all(p['gpuP95'] is not None for p in off + active) else None
    cpu_delta = max(p['cpuP95'] for p in active) - avg('cpuP95')
    calls_delta = max(p['callsP95'] for p in active) - avg('callsP95')
    frame_delta = (max(p['p95'] for p in active) / avg('p95') - 1) * 100
    controllers = [p['weatherCpuP95'] for p in active if p.get('weatherCpuP95') is not None]
    gpu_text = f"{gpu_delta:.3f} / {[.7,1,1.5,2][tier]}" if gpu_delta is not None else 'unavailable'
    if tier == 0:
        gpu_text += ' (software; not a hardware certification)'
    budget.append(f"| {tier} | {calls_delta:.1f} / {[2,4,8,12][tier]} | {gpu_text} | {frame_delta:.1f}% | {cpu_delta:.3f} / {[.3,.5,.7,1][tier]} | {max(controllers) if controllers else 'not sampled'} |")
(root / 'weather_perf.md').write_text('\n'.join(rows) + '\n\n' + '\n\n'.join(notes) + '\n\nSunny before/after: ' + json.dumps(stats) + '\n\n' + '\n'.join(budget), encoding='utf-8')
print(root / 'weather_contact.jpg')
print(root / 'weather_perf.md')
