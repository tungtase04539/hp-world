# pano_stats.py — thống kê KHÔNG dùng LLM cho kết quả giám khảo DeepSeek REAL↔GAME (pano_full, 551 pano × 8 hướng).
# Dùng:
#   python tools/qa/pano_stats.py <ds_dir> <report_dir> [--index audit/pano_index.json,audit/pano_index2.json]
# Đọc <ds_dir>/<view>.json (ds_pano_compare.mjs, PROMPT v3), ghi vào <report_dir>:
#   per_view.csv, per_pano.csv, stats.json (phân bố, ≥80 %, thành phần, vùng, hệ × mức), issues_all.jsonl (mọi lỗi, cho bước gom cụm),
#   map.png (bản đồ nhiệt % khớp theo pano trên nền đường/nhà từ js/mapdata.js qua tools/qa/pano_mapbg.mjs).
# Ánh xạ thô sang thang Opus (hiệu chuẩn 160 view, KNOWLEDGE §8b): opus10 ≈ 0.093 × pct + 0.23 — chỉ đúng trong dải đo 38–62 %.
import csv, glob, json, math, os, statistics as st, subprocess, sys
from collections import Counter, defaultdict

# ảnh thật hỏng đã biết (trang YouTube / sai cảnh) — luôn loại khỏi số "sạch", dù DeepSeek có gắn realUsable hay không
KNOWN_JUNK = {'pano_001_h000', 'pano_535_h090'}
COMPS = ['layout', 'buildings', 'facades', 'vegetation', 'streetlife', 'markings', 'light']
AREA_CELL = 250.0   # m — ô lưới để tóm theo vùng


def opus10(p):
    return round(0.093 * p + 0.23, 2)


def pct(vals, q):
    s = sorted(vals)
    if not s:
        return None
    k = (len(s) - 1) * q
    f, c = math.floor(k), math.ceil(k)
    return s[f] if f == c else s[f] + (s[c] - s[f]) * (k - f)


def desc(vals):
    if not vals:
        return {}
    return {'n': len(vals), 'mean': round(st.mean(vals), 2), 'median': pct(vals, .5), 'sd': round(st.pstdev(vals), 2),
            'p10': pct(vals, .1), 'p90': pct(vals, .9), 'min': min(vals), 'max': max(vals)}


def hist(vals, step=10):
    h = Counter(int(v // step * step) for v in vals)
    return {f'{b}-{b + step - 1}': h.get(b, 0) for b in range(0, 100, step)}


def main():
    a = sys.argv[1:]
    if len(a) < 2:
        print('dùng: python tools/qa/pano_stats.py <ds_dir> <report_dir> [--index a.json,b.json]'); sys.exit(2)
    ds_dir, out = a[0], a[1]
    idx_files = ['audit/pano_index.json', 'audit/pano_index2.json']
    if '--index' in a:
        idx_files = a[a.index('--index') + 1].split(',')
    root = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
    pos = {}
    for f in idx_files:
        p = f if os.path.isabs(f) else os.path.join(root, f)
        if not os.path.exists(p):   # worktree có thể không có audit/ (không commit) → thử repo chính
            p = os.path.join('C:/Users/Admin/hp-world', f)
        for r in json.load(open(p, encoding='utf-8')):
            pos[r['id']] = (r['X'], r['Z'])
    os.makedirs(out, exist_ok=True)

    views = []
    issues_out = open(os.path.join(out, 'issues_all.jsonl'), 'w', encoding='utf-8')
    for f in sorted(glob.glob(os.path.join(ds_dir, 'pano_*.json'))):
        d = json.load(open(f, encoding='utf-8'))
        vid = d['id']
        clean = bool(d.get('realUsable', True)) and vid not in KNOWN_JUNK
        v = {'id': vid, 'pano': d['pano'], 'heading': d['heading'], 'matchPct': d['matchPct'], 'clean': clean,
             'gameBroken': bool(d.get('gameBroken')), 'confidence': d.get('confidence'), 'nIssues': len(d.get('issues', [])),
             'maxSev': max([i.get('severity', 0) for i in d.get('issues', [])] or [0]), 'flags': d.get('flags', [])}
        for c in COMPS:
            v['c_' + c] = (d.get('components') or {}).get(c)
        views.append(v)
        for k, i in enumerate(d.get('issues', [])):
            issues_out.write(json.dumps({'view': vid, 'k': k, 'clean': clean, 'pct': d['matchPct'], **{x: i.get(x) for x in
                                         ['what', 'where', 'category', 'severity', 'likelySubsystem', 'fix']}}, ensure_ascii=False) + '\n')
    issues_out.close()

    cv = [v for v in views if v['clean']]
    # ---- theo pano (trung bình các hướng sạch) ----
    by_pano = defaultdict(list)
    for v in views:
        by_pano[v['pano']].append(v)
    panos = []
    for pid, vs in sorted(by_pano.items()):
        c = [v for v in vs if v['clean']]
        X, Z = pos.get(pid, (None, None))
        row = {'pano': pid, 'X': X, 'Z': Z, 'nViews': len(vs), 'nClean': len(c),
               'mean': round(st.mean([v['matchPct'] for v in c]), 2) if c else None,
               'min': min([v['matchPct'] for v in c]) if c else None, 'max': max([v['matchPct'] for v in c]) if c else None,
               'meanAll': round(st.mean([v['matchPct'] for v in vs]), 2)}
        for comp in COMPS:
            xs = [v['c_' + comp] for v in c if v['c_' + comp] is not None]
            row['c_' + comp] = round(st.mean(xs), 1) if xs else None
        row['opus10'] = opus10(row['mean']) if row['mean'] is not None else None
        panos.append(row)
    pclean = [p for p in panos if p['mean'] is not None and p['nClean'] >= 4]

    # ---- hệ × mức ----
    sub_sev = defaultdict(Counter)
    cat_sev = defaultdict(Counter)
    sub_views = defaultdict(set)
    for line in open(os.path.join(out, 'issues_all.jsonl'), encoding='utf-8'):
        i = json.loads(line)
        if not i['clean']:
            continue
        s = i.get('likelySubsystem') or '?'
        sub_sev[s][int(i.get('severity') or 0)] += 1
        cat_sev[i.get('category') or '?'][int(i.get('severity') or 0)] += 1
        sub_views[s].add(i['view'])

    def table(dd, views_map=None):
        rows = []
        for k, c in dd.items():
            n = sum(c.values())
            r = {'key': k, 'n': n, 'sev': {str(s): c.get(s, 0) for s in range(1, 6)},
                 'meanSev': round(sum(s * m for s, m in c.items()) / n, 2), 'weight': sum(s * s * m for s, m in c.items())}
            if views_map is not None:
                r['views'] = len(views_map[k]); r['viewShare'] = round(len(views_map[k]) / len(cv), 3)
            rows.append(r)
        tot = sum(r['weight'] for r in rows)
        for r in rows:
            r['weightShare'] = round(r['weight'] / tot, 3)
        return sorted(rows, key=lambda r: -r['weight'])

    # ---- vùng (ô lưới) ----
    cells = defaultdict(list)
    for p in pclean:
        if p['X'] is None:
            continue
        cells[(math.floor(p['X'] / AREA_CELL), math.floor(p['Z'] / AREA_CELL))].append(p)
    areas = []
    for (cx, cz), ps in cells.items():
        areas.append({'cell': f'{cx},{cz}', 'xRange': [cx * AREA_CELL, (cx + 1) * AREA_CELL], 'zRange': [cz * AREA_CELL, (cz + 1) * AREA_CELL],
                      'nPanos': len(ps), 'mean': round(st.mean(p['mean'] for p in ps), 2),
                      'worstPano': min(ps, key=lambda p: p['mean'])['pano'], 'bestPano': max(ps, key=lambda p: p['mean'])['pano']})
    areas.sort(key=lambda r: r['mean'])

    # ---- tương quan thành phần ↔ matchPct ----
    def corr(xs, ys):
        mx, my = st.mean(xs), st.mean(ys)
        sx = math.sqrt(sum((x - mx) ** 2 for x in xs)); sy = math.sqrt(sum((y - my) ** 2 for y in ys))
        return round(sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / (sx * sy), 3) if sx and sy else None

    comp_stats = {}
    for comp in COMPS:
        xs = [v['c_' + comp] for v in cv if v['c_' + comp] is not None]
        comp_stats[comp] = {**desc(xs), 'r_vs_match': corr(xs, [v['matchPct'] for v in cv if v['c_' + comp] is not None])}

    m_all = [v['matchPct'] for v in views]
    m_cl = [v['matchPct'] for v in cv]
    p_m = [p['mean'] for p in pclean]
    th = {}
    for t in (50, 60, 65, 70, 75, 80):
        th[str(t)] = {'views': sum(x >= t for x in m_cl), 'viewsShare': round(sum(x >= t for x in m_cl) / len(m_cl), 4),
                      'panos': sum(x >= t for x in p_m), 'panosShare': round(sum(x >= t for x in p_m) / len(p_m), 4)}
    stats = {
        'source': os.path.abspath(ds_dir), 'nViewFiles': len(views), 'nPanos': len(by_pano),
        'excluded': sorted(v['id'] for v in views if not v['clean']), 'nClean': len(cv), 'nPanosClean': len(pclean),
        'gameBroken': [v['id'] for v in views if v['gameBroken']],
        'view_all': desc(m_all), 'view_clean': desc(m_cl), 'pano_clean': desc(p_m),
        'hist_view_clean': hist(m_cl), 'hist_pano_clean': hist(p_m),
        'thresholds': th,
        'opus10_mean_view': opus10(st.mean(m_cl)), 'opus10_mean_pano': opus10(st.mean(p_m)),
        'by_heading': {str(h): desc([v['matchPct'] for v in cv if v['heading'] == h]) for h in range(0, 360, 45)},
        'components': comp_stats,
        'subsystem_x_severity': table(sub_sev, sub_views),
        'category_x_severity': table(cat_sev),
        'areas_worst10': areas[:10], 'areas_best10': areas[-10:][::-1], 'areaCell_m': AREA_CELL, 'nAreas': len(areas),
        'worst_views': sorted(({'id': v['id'], 'pct': v['matchPct']} for v in cv), key=lambda r: r['pct'])[:40],
        'best_views': sorted(({'id': v['id'], 'pct': v['matchPct']} for v in cv), key=lambda r: -r['pct'])[:40],
        'worst_panos': [{'pano': p['pano'], 'mean': p['mean']} for p in sorted(pclean, key=lambda p: p['mean'])[:25]],
        'best_panos': [{'pano': p['pano'], 'mean': p['mean']} for p in sorted(pclean, key=lambda p: -p['mean'])[:25]],
    }
    json.dump(stats, open(os.path.join(out, 'stats.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    keys = list(views[0].keys())
    with open(os.path.join(out, 'per_view.csv'), 'w', newline='', encoding='utf-8') as fh:
        w = csv.DictWriter(fh, fieldnames=keys); w.writeheader()
        for v in views:
            w.writerow({**v, 'flags': ';'.join(v['flags'])})
    with open(os.path.join(out, 'per_pano.csv'), 'w', newline='', encoding='utf-8') as fh:
        w = csv.DictWriter(fh, fieldnames=list(panos[0].keys())); w.writeheader(); w.writerows(panos)

    draw_map(root, out, pclean)
    print(json.dumps({'views': len(views), 'clean': len(cv), 'panos': len(pclean), 'meanView': stats['view_clean']['mean'],
                      'meanPano': stats['pano_clean']['mean'], 'views80': th['80']['views'], 'panos80': th['80']['panos']}))


def draw_map(root, out, pclean):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib.collections import LineCollection, PolyCollection
    xs = [p['X'] for p in pclean if p['X'] is not None]; zs = [p['Z'] for p in pclean if p['X'] is not None]
    pad = 150
    x1, x2, z1, z2 = min(xs) - pad, max(xs) + pad, min(zs) - pad, max(zs) + pad
    bg_file = os.path.join(out, '_mapbg.json')
    subprocess.run(['node', os.path.join(root, 'tools', 'qa', 'pano_mapbg.mjs'), bg_file, str(x1), str(z1), str(x2), str(z2)], check=True,
                   capture_output=True)
    bg = json.load(open(bg_file, encoding='utf-8'))
    # trục: X sang đông, Z sang NAM (three.js) → vẽ y = -Z để bắc ở trên
    fig, ax = plt.subplots(figsize=(14, 14 * (z2 - z1) / (x2 - x1) + 1.2), dpi=110)
    fig.patch.set_facecolor('white'); ax.set_facecolor('#f6f6f4')
    ax.add_collection(PolyCollection([[(x, -z) for x, z in w] for w in bg['water']], facecolors='#d6e4ee', edgecolors='none', zorder=0))
    ax.add_collection(PolyCollection([[(x, -z) for x, z in b] for b in bg['buildings']], facecolors='#e4e1dc', edgecolors='none', zorder=1))
    ax.add_collection(LineCollection([[(x, -z) for x, z in r['pts']] for r in bg['roads']], colors='#c9c6c0', linewidths=1.0, zorder=2))
    pts = sorted([p for p in pclean if p['X'] is not None], key=lambda p: -p['mean'])   # pano kém vẽ sau cùng (nằm trên)
    sc = ax.scatter([p['X'] for p in pts], [-p['Z'] for p in pts], c=[p['mean'] for p in pts], cmap='Blues', vmin=35, vmax=70,
                    s=46, edgecolors='white', linewidths=0.8, zorder=4)
    worst = sorted(pts, key=lambda p: p['mean'])[:12]
    for p in worst:
        ax.annotate(f"{p['pano'][5:]} · {p['mean']:.0f}%", (p['X'], -p['Z']), xytext=(6, 4), textcoords='offset points', fontsize=8,
                    color='#333333', zorder=5)
    for name, (x, z) in bg['lm']:
        ax.plot([x], [-z], marker='s', ms=5, color='#555555', zorder=3)
        ax.annotate(name, (x, -z), xytext=(5, -10), textcoords='offset points', fontsize=7.5, color='#666666', zorder=3)
    ax.set_xlim(x1, x2); ax.set_ylim(-z2, -z1); ax.set_aspect('equal')
    ax.set_xlabel('X (m, đông →)', color='#555555'); ax.set_ylabel('−Z (m, bắc ↑)', color='#555555')
    ax.tick_params(colors='#777777', labelsize=8)
    for s in ax.spines.values():
        s.set_color('#cccccc')
    cb = fig.colorbar(sc, ax=ax, fraction=0.025, pad=0.01)
    cb.set_label('% khớp (DeepSeek, TB các hướng ảnh thật dùng được)', color='#444444')
    ax.set_title(f'Hải Phòng 3D — % khớp game ↔ ảnh Street View theo pano ({len(pts)} pano, đậm = khớp hơn; nhãn = 12 pano kém nhất)',
                 fontsize=11, color='#222222', loc='left')
    fig.tight_layout()
    fig.savefig(os.path.join(out, 'map.png'))
    plt.close(fig)


if __name__ == '__main__':
    main()
