"""Generate E1b tables from durable raw evidence, without changing any gate."""
import argparse, collections, gzip, hashlib, json, re, sys
from pathlib import Path
from shared import ROOT, OUT, save
sys.path.insert(0, str(ROOT / 'tools/qa/cd10'))
from analyze import compare
from traffic_cd9_analyze import summary, read, historical_cells, harness_row, key, METRICS, EXTRA30, SAFETY

E = OUT / 'e1b'
CLASSES = ['passThrough', 'junctionCorner', 'deadEnd']
CAUSES = ['replan', 'firstChoice', 'other']
AREAS = ['Centre', 'ĐBP', 'Cầu Đất']
def f(x):
    if x is None: return '—'
    if isinstance(x, float): return f'{x:.3f}'.rstrip('0').rstrip('.')
    return str(x)
def table(headers, rows):
    return '\n'.join(['| ' + ' | '.join(headers) + ' |', '| ' + ' | '.join(['---'] * len(headers)) + ' |'] +
                     ['| ' + ' | '.join(map(f, row)) + ' |' for row in rows])
def cell(kind, row):
    return ','.join(map(str, key(kind, row)))
def sidecars(label):
    result = {}
    for path in sorted((E / 'diag' / label).rglob('*-reversals.json.gz')):
        d = read(path)
        waits = read(path.with_name(path.name.replace('-reversals', '-waits')))['rows']
        for i, r in enumerate(d['rows']):
            if not r['frames']: continue  # Harness graph enumeration instance has no updates.
            k = path.parent.name + '/' + path.name.split('-reversals')[0] + '/' + ','.join(map(str, r['center']))
            assert waits[i]['center'] == r['center']
            result[k] = {**r, 'waits': waits[i]}
    return result
def fixture_counts(path):
    return [{'reversals': r['reversals'], 'pacing': r['pacing']} for r in read(path)['rows']]
def test_counts(path):
    with gzip.open(path, 'rt') as src: text = src.read()
    return {k: int(re.findall(r'^# ' + k + r' (\d+)$', text, re.M)[-1]) for k in ['tests', 'pass', 'fail', 'skipped', 'todo']}
def hard_fields(kind, row):
    if kind == 'harness': return {'max': row['max'], 'episodes': row['episodes'], 'safety': row['safety']}
    return {**{'lock.'+k: row['lock'][k] for k in ['max','episodes','cycleSamples']},
            **{'safety.'+k: row['safety'][k] for k in SAFETY},
            **{'safety.check.'+k: row['check'].get(k,0) for k in ['overlap','wrongWay']},
            **{'safety.'+k: row.get(k,0) or 0 for k in ['uncontrolled','uncontrolledEntries','headDisagreement']}}

def remaining_section(verdict, reason, comparisons):
    lines=['## Còn lại','']
    for name in ['V1','V2']:
        if name not in comparisons:continue
        deltas='; '.join(f'{r["kind"]} ({",".join(map(str,r["cell"]))}) {r["metric"]} {f(r["before"])}→{f(r["after"])}' for r in comparisons[name]['cd9']['gateWorse'])
        lines.append(f'- Đã thử {name}, hoàn nguyên vì {deltas}. Không thử thêm biến thể hay đổi seed/pha RNG.')
    lines += ['- Còn thiếu nghiệm thu cho một bản sửa giữ được sàn: full A/B, D trung bình ba seed và CPU. Các bước này không chạy sau probe trượt; không lấy cải thiện nơi khác bù cell xấu.',
              '- Runtime cuối đúng BASE; giữ test đỏ, test hành vi còn đúng, sidecar đã chứng minh chỉ đọc và toàn bộ raw/patch của hai lần thử.',
              '- Hướng tiếp theo cần giao riêng: tách việc chọn tuyến vỉa khỏi nguồn ngẫu nhiên toàn cục, đồng thời đo nhu cầu crossing và giữ nguyên gate. Không thực hiện hướng này trong E1b.',
              '', 'STATUS: '+verdict+('' if verdict=='GO' else ': '+reason)]
    return '\n'.join(lines)

def generate(verdict, reason):
    floors = {}
    raw = E / 'floor-raw'
    for label, relative in [('live','cd8/src-live'),('cd8','cd8/src-own'),('cd9','cd9/src-own')]:
        d = summary('e1b-floor-' + label, raw / relative)
        d['label'] = label
        if label == 'live':
            existing = {key('harness',r) for r in d['harness']}
            for tier in [1,3]:
                p = raw / f'cd6/archive-export-seeded-live-t{tier}.json.gz'
                d['harness'] += [harness_row(r,tier) for r in historical_cells(p) if (tier,r['index']) not in existing]
            d['harness'].sort(key=lambda r:key('harness',r))
        floors[label] = d
    labels = [('BASE','base-repro'),('null-300','null-300'),('null-450','null-450'),('V1','e1b-v1-diag'),('V2','e1b-v2-diag'),('final','e1b-final')]
    measured = {name: summary(label) for name,label in labels if (OUT / label).exists() and any((OUT / label).glob('matrix-*/*.json.gz'))}
    comparisons = {name: {floor: compare(d,s) for floor,d in floors.items()} for name,s in measured.items()}
    diagnostics = {name: sidecars(label) for name,label in [('BASE','base-repro'),('V1','e1b-v1'),('V2','e1b-v2')] if (E / 'diag' / label).exists()}
    replay = read(OUT / 'analysis/base-reproduction.json')
    proof = read(E / 'same-base-repro-base-repro-diag.json.gz')
    anchors = read(E / 'anchors.json')
    ledger = read(E / 'ledger.json') if (E / 'ledger.json').exists() else []
    digest = read(E / 'sidecar-final.json')['sha256']
    assert hashlib.sha256((ROOT/'tools/qa/e1b/reversal.mjs').read_bytes()).hexdigest() == digest
    numeric = {'comparisons': comparisons, 'diagnostics': diagnostics, 'ledger': ledger, 'proof': proof,
               'replay': replay, 'anchors': anchors, 'sidecarSHA256': digest}
    text = ['# E1b — quay đầu của người đi bộ qua replan xe',
            f'\nKết luận: **{verdict}**. {reason}',
            '\n## Baseline replay và chứng minh chỉ đọc',
            f'\nBASE hộp `{anchors["base"][:12]}` là bản nhập phẳng noibo `2d566f62`; không dùng lịch sử host để suy số đo. '
            f'Replay bắt buộc: {sum(r["equal"] for r in replay["files"])}/{len(replay["files"])} tệp bằng nhau. '
            f'So CD9 trên probe: {len(comparisons["BASE"]["cd9"]["changes"])} thay đổi, {len(comparisons["BASE"]["cd9"]["gateWorse"])} gateWorse.',
            f'\nSidecar proof: {sum(r["equal"] for r in proof["files"])}/{len(proof["files"])} raw bằng nhau, gồm headline, `.diag.json.gz` và harness. '
            'Chỉ loại root/revision/sourceHashes/source/wallS và results[].fleet.ms đúng `reproduce.py`; không bỏ trường quan sát. '
            f'SHA-256 `reversal.mjs`: `{digest}`. Đây là proof mới sau lần sửa attribution; bản đo trước được giữ ở `e1b/initial-marker/`. '
            'Raw và bản sao floor đều dưới `/work/evidence/`; `tools/qa/e1b/report.py` đọc lại raw, gọi bộ phân tích/gate hiện có và sinh các bảng này.',
            '\n## Cơ chế và số đếm sidecar',
            f'\nCác anchor runtime đã khớp BASE: traffic.js {anchors["lines"]} dòng, {anchors["rndOccurrences"]} lần `rnd()` trên {anchors["rndLines"]} dòng. '
            'Chi tiết từng anchor: `e1b/anchors.json`. Walker dùng tuổi làm stationary do progressAt chỉ được làm mới cho xe. '
            'Replan loại nhánh hiện tại; khi hết nhánh hợp lệ cùng vỉa, fallback có thể là quay đầu cùng cạnh. '
            'Chờ crossing trả về trước replan; chờ dài không thuộc sửa này. Vehicle storage vẫn được hỏi theo BASE.',
            '\nProvenance chỉ ghi ngoài agent: replanAt tăng và next đổi identity trong cùng update, đồng thời quan sát lời gọi release sẵn có trong khối nhận replan; giữ nguồn tới lúc đổi hướng cùng cạnh. '
            'Có prev: replan hoặc firstChoice; prev null: other (nhà/court). Node passThrough đòi đúng hai out và không control/walkControl trên approach; '
            'deadEnd có một out; còn lại junctionCorner. Pacing đếm walker duy nhất có ít nhất hai lần trong cửa sổ 120 s; replan pacing đòi hai sự kiện replan. '
            'Số triple luôn theo thứ tự passThrough / junctionCorner / deadEnd.',
            '\nBản observer đầu chỉ dùng dấu replanAt/identity nên nhận nhầm một số lựa chọn đầu do prepare cùng update với replan bị từ chối. '
            'Bản cuối bọc lời gọi release hiện có, gọi delegate đúng một lần với cùng receiver/args, không gọi thêm hàm điều khiển hay ghi agent. '
            'Sau sửa đã chạy lại proof BASE và replay đúng snapshot/seed V1/V2; mọi raw gate được so với bản đầu bằng same.py. '
            'Đây là sửa phép đo, không phải biến thể runtime hoặc đổi pha RNG.']
    decisive=[]
    for n in ['V1','V2']:
        if n in comparisons:
            decisive.append(n+': '+'; '.join(f'{r["kind"]} ({",".join(map(str,r["cell"]))}) {r["metric"]} {f(r["before"])}→{f(r["after"])}' for r in comparisons[n]['cd9']['gateWorse'])+'.')
    text[2:2]=['\n'+s for s in decisive]
    rows = []
    for k in diagnostics['BASE']:
        for name,data in diagnostics.items():
            if k not in data: continue
            r=data[k]
            rows.append([k,name,*[' / '.join(str(r['reversals'][c][kind]) for kind in CLASSES) for c in CAUSES],r['pacing']['total'],r['pacing']['replan'],r['pacing']['replanByClass']['passThrough'],r['crossingStarts']['zebra'],r['crossingStarts']['mouth'],r['markerOnlyChoices']])
    text += ['\n'+table(['Cell/area','Nguồn','Replan P/J/D','First P/J/D','Other P/J/D','Pacing','Pacing replan','Pacing replan P','Zebra start','Mouth start','Marker-only choice'],rows)]
    text += ['\nChờ crossing: thời gian quan sát của cả episode kết thúc và episode bị cắt ở cuối; không gọi đó là thời gian chờ cuối cùng.',
             '\n'+table(['Cell/area','Nguồn','Episode','Mean s','Max s','Max queue'],[[k,n,r['waits']['episodes'],r['waits']['meanObservedWait'],r['waits']['maxObservedWait'],r['waits']['maxQueue']] for k in diagnostics['BASE'] for n,d in diagnostics.items() if (r:=d.get(k))])]
    fixtures = {}
    for name,filename in [('BASE','base-confirmed-reversals.json.gz'),('V1','v1-confirmed-reversals.json.gz'),('V2','v2-confirmed-reversals.json.gz')]:
        p=E/'tests'/filename
        if p.exists():fixtures[name]=fixture_counts(p)
    numeric['fixtures']=fixtures
    text += ['\n'+table(['Fixture','Replan P/J/D','First P/J/D'],[[n,' / '.join(str(sum(r['reversals']['replan'][c] for r in data)) for c in CLASSES),' / '.join(str(sum(r['reversals']['firstChoice'][c] for r in data)) for c in CLASSES)] for n,data in fixtures.items()])]
    text += ['\n## Sổ ứng viên', '\n'+table(['Ứng viên','Commit','Trạng thái','Revert','GateWorse'],[[r['variant'],r['commit'],r['state'],r.get('revert','—'),len(comparisons[r['variant']]['cd9']['gateWorse']) if r['variant'] in comparisons else 'chưa xong'] for r in ledger]),
             '\nV1 chỉ thêm guard walk && next.e===a.e vào điều kiện nhận replan. V2 thêm phạm vi passThrough như định nghĩa bên trên. '
             'Trigger, chooseNext, bookkeeping, field và số draw giữ nguyên; không thêm bù draw. Mỗi ứng viên dùng đúng một snapshot/seed cohort. '
             'Patch ứng viên bị loại nằm `e1b/rejected/`, patch giữ lại nằm `pieces/`.',
             '\n## Null-control và delta probe',
             '\nNull chèn đúng một draw bỏ ở mốc 300 hoặc 450 s mỗi instance. Không phải ngoại lệ cho gate. '
             'Các hàng so cùng sáu job (sáu cell headline và bốn cell harness); D một seed chỉ thông tin.']
    text += ['\n'+table(['Nguồn','Headline cells','Harness cells','gateWorse','D một seed >10%'],[[n,c['cd9']['counts']['headline'],c['cd9']['counts']['harness'],len(c['cd9']['gateWorse']),len(c['cd9']['oneSeedDProbes'])] for n,c in comparisons.items() if n in ['null-300','null-450','V1','V2']])]
    if 'null-450' not in measured:text+=['\nKhông chạy null-450 để tránh chậm full A/B.']
    delta_rows=[]
    for n in ['null-300','null-450','V1','V2']:
        if n not in comparisons:continue
        for c in comparisons[n]['cd9']['changes']:
            gated = c['kind']=='headline' and (c['metric'].startswith('safety.') or c['metric'] in ['lock.max','lock.episodes','lock.cycleSamples']) or c['kind']=='harness' and c['metric'] in ['max','episodes','safety']
            if gated:delta_rows.append([n,c['kind'],','.join(map(str,c['cell'])),c['metric'],c['before'],c['after'],c['after']-c['before'],'TRƯỢT' if c['worse'] else 'tốt hơn'])
    text += ['\nMọi delta khác không của các chỉ số hard gate (các chỉ số còn lại bằng nhau):', '\n'+table(['Nguồn','Kind','Cell','Chỉ số','CD9','Probe','Delta','Gate'],delta_rows)]
    text += ['\n## Bảng headline CD9 / E1b', '\nCell headline = phút,tier,seed,area; area Centre/ĐBP/Cầu Đất theo thứ tự 0/1/2. Triplet = max s / episode >120 s / cycleSamples. Dấu — là chưa đo, không suy bằng nhau từ những cell khác.']
    if verdict=='NO-GO':text+=['\nRuntime cuối nguyên byte BASE. Các cột V1/V2 là số đo ứng viên đã hoàn nguyên; không có bản sửa cuối để đưa vào ma trận đầy đủ.']
    names=[n for n in ['BASE','V1','V2','final'] if n in measured]
    for kind,title,fields in [('headline',None,['max','episodes','cycleSamples']),('harness','\n## Bảng harness CD9 / E1b',['max','episodes','safety'])]:
        if title:text += [title,'\nCell harness = tier,index. Triplet = max s / episode >120 s / safety.']
        indexed={n:{key(kind,r):r for r in measured[n][kind]} for n in names}
        def values(r):
            d=r['lock'] if kind=='headline' else r
            return ' / '.join(f(d[k]) for k in fields)
        text += ['\n'+table(['Cell','CD9']+names,[[cell(kind,r),values(r)]+[values(indexed[n][key(kind,r)]) if key(kind,r) in indexed[n] else '—' for n in names] for r in sorted(floors['cd9'][kind],key=lambda r:key(kind,r))])]
    text += ['\n## Trung bình D ba seed']
    means=comparisons.get('final',{}).get('cd9',{}).get('DMeans',[])
    text += ['\n'+table(['Phút','Tier','Area','D','CD9','E1b','Gate'],[[r['minutes'],r['tier'],r['area'],r['metric'],r['before'],r['after'],'đạt' if r['passGate'] else 'TRƯỢT'] for r in means]) if means else '\nKhông chạy ma trận cuối vì probe bị loại; không có trung bình ba seed của E1b. Một seed không thay thế gate trung bình.']
    text += ['\n## Tốt hơn / bằng / xấu hơn so live, CD8, CD9', '\nĐếm theo scalar hard gate trên các cell đã đo, không coi các cell chưa đo là bằng. Harness dùng max/episodes/safety; headline dùng lock và toàn bộ safety.']
    count_rows=[]
    for n,s in measured.items():
        for floor,base in floors.items():
            for kind in ['headline','harness']:
                lookup={key(kind,r):r for r in base[kind]};c=collections.Counter()
                for r in s[kind]:
                    old=hard_fields(kind,lookup[key(kind,r)])
                    for k,v in hard_fields(kind,r).items():c['equal' if abs(v-old[k])<=1e-7 else 'better' if v<old[k] else 'worse']+=1
                count_rows.append([n,floor,kind,len(s[kind]),c['better'],c['equal'],c['worse']])
    numeric['betterEqualWorse']=count_rows
    text += ['\n'+table(['Nguồn','Sàn','Kind','Cells','Tốt hơn','Bằng','Xấu hơn'],count_rows)]
    flow_rows=[]
    for n in ['BASE','V1','V2','final']:
        if n not in measured:continue
        for floor,base in floors.items():
            for kind in ['headline','harness']:
                lookup={key(kind,r):r for r in base[kind]};columns=[]
                for metric in ['max','episodes','cycleSamples']:
                    c=collections.Counter()
                    for r in measured[n][kind]:
                        old=lookup[key(kind,r)];x=(old['lock'] if kind=='headline' else old).get(metric);y=(r['lock'] if kind=='headline' else r).get(metric)
                        if x is None or y is None:continue
                        c['equal' if abs(y-x)<=1e-7 else 'better' if y<x else 'worse']+=1
                    columns.append(' / '.join(str(c[k]) for k in ['better','equal','worse']))
                flow_rows.append([n,floor,kind,*columns])
    numeric['flowBetterEqualWorse']=flow_rows
    text += ['\nTách riêng chỉ số flow; mỗi ô là tốt hơn / bằng / xấu hơn. Cycle của harness chỉ thông tin.',
             '\n'+table(['Nguồn','Sàn','Kind','Max','Episode','Cycle samples'],flow_rows)]
    text += ['\n## Chi phí CPU theo tier và area']
    perf=OUT/'e1b/perf/summary.json.gz'
    if perf.exists():
        data=read(perf);numeric['perf']=data
        text+=['\n'+table(['Tier','Cặp','Area','Trước ms','Sau ms','Delta %'],[[r['tier'],r['pairs'],','.join(map(str,a['center'])),a['beforeMeanMs'],a['afterMeanMs'],(a['meanRatio']-1)*100] for r in data for a in r['areas']]),
               '\n'+table(['Tier','Cặp','Pooled delta %','Gate +5%'],[[r['tier'],r['pairs'],(r['meanRatio']-1)*100,'đạt' if r['pass'] else 'TRƯỢT'] for r in data]),'\nCPU hộp là kết quả tạm; cần chạy lại cohort trên host yên trước merge.']
    else:text+=['\nKhông chạy CPU sau khi probe trượt và runtime đã hoàn nguyên, đúng nhánh fail-fast. Không có kết luận FPS, GPU hoặc hình ảnh.']
    text += ['\n## So sánh test']
    taps=[]
    for n in ['base','v1','v2','final']:
        p=E/'tests'/(n+'.tap.gz')
        if p.exists():taps.append([n,*test_counts(p).values()])
    numeric['tapCounts']=taps
    text += ['\n'+table(['TAP','Tests','Pass','Fail','Skip','TODO'],taps)]
    suites=[]
    for n in ['e1b-base-all','e1b-final-all','e1b-final-strict']:
        p=OUT/'tests'/(n+'.json')
        if p.exists():
            d=read(p);suites.append([n,d['complete'],d['completed'],d['files'],*[d['counts'][k] for k in ['tests','pass','fail','skipped','todo']]])
    numeric['suiteCounts']=suites
    text += ['\n'+table(['Suite','Xong','Files xong','Tổng files','Tests','Pass','Fail','Skip','TODO'],suites)]
    validation=E/'validation.json'
    if validation.exists():
        v=read(validation);numeric['validation']=v
        text += ['\n'+table(['Test bắt buộc nguyên byte','Exit','Pass','Fail'],[[r['file'],r['exit'],r['counts']['pass'],r['counts']['fail']] for r in v['requiredTests']]),
                 f'\nStrict so theo tên với đúng phần traffic trong whole BASE: {len(v["strictComparison"]["new"])} lỗi mới, {len(v["strictComparison"]["missingBaseFiles"])} tệp BASE thiếu, pass={v["strictComparison"]["pass"]}.',
                 '\n'+table(['Nguồn','Cell','Replan reversal','Replan P','Pacing replan','Pacing replan P','Marker-only choice'],[[n,*[r[k] for k in ['cells','replan','replanPassThrough','pacingReplan','pacingReplanPassThrough','markerOnlyChoices']]] for n,r in v['sidecar'].items()])]
        text += [f'\nLỗi dựng null ban đầu được lưu riêng ở `e1b/null-300-setup-error`: {v["nullSetupAbort"]["startedJobs"]} job vừa mở bị dừng, {v["nullSetupAbort"]["completedRaw"]} raw hoàn tất; không dùng để so gate. '
                 'Hai null chính thức đều có manifest chỉ đổi traffic.js và đủ cùng cohort. Không loại hoặc chạy lại cell đã hoàn tất của null chính thức.']
    tc=OUT/'analysis/test-comparison.json'
    if tc.exists():
        d=read(tc);numeric['testComparison']=d
        text += [f'\nSo theo tên: {len(d["new"])} lỗi mới, {len(d["inherited"])} lỗi kế thừa, {len(d["resolved"])} lỗi hết; pass={d["pass"]}.']
    else:text+=['\nKhông chạy lại whole suite trên runtime đã hoàn nguyên; không tuyên bố so sánh whole final. Strict và test E1b là kiểm cuối của nhánh NO-GO.']
    text += ['\n## Điểm kiểm ảnh trên host']
    nodes=collections.Counter()
    for r in diagnostics['BASE'].values():
        if r['center']!=[-5,72]:continue
        for event in r['events']:
            if event['cause']=='replan':nodes[(event['x'],event['z'])]+=1
    spots=nodes.most_common(3);numeric['hostSpots']=spots
    text += ['\n'+table(['x','z','Replan reversal BASE Centre'],[[x,z,n] for (x,z),n in spots]),'\nCác điểm trên lấy từ sidecar; Claude kiểm trên host. Không chụp ảnh trong hộp.']
    text += ['\n'+remaining_section(verdict,reason,comparisons)]
    save(E/'report-data.json.gz',numeric)
    (ROOT/'docs/E1b_REPORT.md').write_text('\n'.join(text)+'\n')
    print(json.dumps({'verdict':verdict,'gateWorse':{n:len(c['cd9']['gateWorse']) for n,c in comparisons.items()},'proofFiles':len(proof['files']),'hostSpots':spots,'report':str(ROOT/'docs/E1b_REPORT.md')},ensure_ascii=False))

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--verdict',choices=['GO','PARTIAL','NO-GO'],required=True);p.add_argument('--reason',required=True);a=p.parse_args()
    generate(a.verdict,a.reason)
