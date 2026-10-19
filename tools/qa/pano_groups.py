# pano_groups.py — gộp kết quả gom cụm DeepSeek (tools/ai/ds_pano_cluster.mjs) thành nhóm nguyên nhân gốc đã Opus soát,
# đếm lại CHÍNH XÁC từ phân loại từng dòng, và ước lượng "điểm mất" mỗi nhóm bằng hồi quy (không LLM):
#   matchPct(view) ≈ b0 + Σ_g β_g · sev_g(view)   (sev_g = tổng mức các lỗi của nhóm g trong view; OLS trên mọi view sạch)
#   điểm mất TB mỗi view của nhóm g = −β_g · mean(sev_g)  → trần lợi ích nếu sửa HẾT nhóm g (theo thang của giám khảo DS).
# Dùng: python tools/qa/pano_groups.py <report_dir>     (đọc clusters/{groups,counts,assign,tax_*}.json + issues_all.jsonl + per_view.csv)
import csv, json, os, sys
from collections import defaultdict
import numpy as np

# cụm DeepSeek bỏ sót ở bước reduce → Opus gán tay (ghi rõ trong báo cáo)
EXTRA = {'P19': 'G28', 'T07': 'G22', 'R07': 'G11', 'R11': 'G15', 'B06': 'G09', 'B10': 'G19', 'H10': 'G05'}
SHARDS = {'P': ['props/street life'], 'B': ['footprint/building data'], 'F': ['facade program/atlas'], 'T': ['trees'],
          'R': ['road network/markings'], 'H': ['hero building kit', 'landmark GLB', 'camera/position', 'terrain/water', 'sky/light']}


def shard_of(sub):
    for k, v in SHARDS.items():
        if sub in v:
            return k
    return 'H'


def main():
    rep = sys.argv[1]
    cl = os.path.join(rep, 'clusters')
    G = json.load(open(os.path.join(cl, 'groups.json'), encoding='utf-8'))['groups']
    m2g = {m: g['id'] for g in G for m in g['members']}
    for k, v in EXTRA.items():
        m2g.setdefault(k, v)
    asg = json.load(open(os.path.join(cl, 'assign.json'), encoding='utf-8'))
    # cùng thứ tự với ds_pano_cluster: issues sạch, theo mảnh, theo thứ tự tệp
    idx = defaultdict(int)
    per_view = defaultdict(lambda: defaultdict(float))
    gstat = defaultdict(lambda: {'n': 0, 'sevSum': 0, 'views': set(), 'panos': set(), 'ex': []})
    for line in open(os.path.join(rep, 'issues_all.jsonl'), encoding='utf-8'):
        i = json.loads(line)
        if not i['clean']:
            continue
        s = shard_of(i['likelySubsystem'])
        n = idx[s]; idx[s] += 1
        cid = asg.get(f'{s}:{n}', 'UNASSIGNED')
        g = m2g.get(cid, 'G28')
        sev = int(i.get('severity') or 0)
        per_view[i['view']][g] += sev
        st = gstat[g]; st['n'] += 1; st['sevSum'] += sev; st['views'].add(i['view']); st['panos'].add(i['view'][:8])
        st['ex'].append((sev, -i['pct'], i['view'], i['what'][:220]))
    rows = list(csv.DictReader(open(os.path.join(rep, 'per_view.csv'), encoding='utf-8')))
    rows = [r for r in rows if r['clean'] == 'True']
    gids = [g['id'] for g in G]
    X = np.array([[per_view[r['id']].get(g, 0.0) for g in gids] for r in rows])
    y = np.array([float(r['matchPct']) for r in rows])
    A = np.hstack([np.ones((len(rows), 1)), X])
    beta, *_ = np.linalg.lstsq(A, y, rcond=None)
    pred = A @ beta
    r2 = 1 - ((y - pred) ** 2).sum() / ((y - y.mean()) ** 2).sum()
    out = []
    for k, g in enumerate(G):
        st = gstat[g['id']]
        b = beta[k + 1]
        loss = -b * X[:, k].mean()
        ex = sorted(st['ex'], reverse=True)[:6]
        out.append({**{x: g.get(x) for x in ('id', 'name', 'rootCause', 'fixApproach', 'needs', 'estGainPct', 'effort', 'why')},
                    'members': sorted(set(g['members']) | {m for m, v in EXTRA.items() if v == g['id']}),
                    'count': st['n'], 'sevSum': st['sevSum'], 'views': len(st['views']), 'panos': len(st['panos']),
                    'viewShare': round(len(st['views']) / len(rows), 3), 'betaPerSev': round(float(b), 3), 'olsLossPct': round(float(loss), 2),
                    'examples': [{'view': e[2], 'severity': e[0], 'pct': -e[1], 'what': e[3]} for e in ex]})
    out.sort(key=lambda r: -r['olsLossPct'])
    res = {'nViews': len(rows), 'r2': round(float(r2), 3), 'intercept': round(float(beta[0]), 2), 'extraMapping': EXTRA, 'groups': out}
    json.dump(res, open(os.path.join(rep, 'groups_final.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(json.dumps({'r2': res['r2'], 'intercept': res['intercept'], 'sumLoss': round(sum(g['olsLossPct'] for g in out), 1)}))
    for g in out:
        print(g['id'], g['count'], g['views'], g['olsLossPct'], g['betaPerSev'], g['name'][:70])


if __name__ == '__main__':
    main()
