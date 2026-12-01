"""Generate the E2a report exclusively from preserved raw measurements."""
import gzip, json, subprocess
from pathlib import Path
R=Path(__file__).resolve().parents[3];E=Path('/work/evidence');D=E/'e2a'
def read(p):
    with gzip.open(p,'rt') if str(p).endswith('.gz') else open(p) as f:return json.load(f)
def num(v):return '—' if v is None else f'{v:.2f}' if isinstance(v,float) else str(v)
def table(headers,rows):
    return '\n'.join(['| '+' | '.join(headers)+' |','| '+' | '.join(['---']*len(headers))+' |']+['| '+' | '.join(num(x) for x in row)+' |' for row in rows])
def generate():
    repro=read(D/'reproduction.json.gz');base=read(E/'cd9/summary.json.gz')
    diagnosis=[]
    for t,b in [(3,25),(1,25),(1,10),(3,10),(1,22)]:
        p=D/f'diagnosis-base-r2/t{t}-b{b}.json.gz'
        if p.exists():diagnosis.append(read(p))
    with gzip.open(D/'diagnosis.json.gz','wt') as f:json.dump({'cells':diagnosis,'metric':'continuous same agent/junction owners membership, including release boundary; max across every junction, including signalled; samples after every prepare and update','historical608':'A hold >=608 seconds is reproduced if present; an exact 608-second episode is separately checked.'},f)
    target=[]
    for d in diagnosis:
        raw=read(E/f'base-repro/harness/t{d["tier"]}-b{d["index"]}.json.gz')['cells'][0]
        target.append([d['tier'],d['index'],d['max'],d['maxUnsignalled'],raw['maxStationaryAnywhere'],sum(e['max']>120 for e in raw['episodes']),raw['cycleSamples']])
    text=['# E2a — CD12-B: giải phóng quyền sở hữu nút giao','',
          'Trạng thái: đang đo; chưa có bản sửa được chấp nhận. Base host yêu cầu `3c347219`; lịch sử hộp được làm phẳng thành `17c7750`. Không có ref `noibo` trong hộp; so sánh tệp dùng commit nhập này.','',
          '## Diagnosis','',f'Replay base: {sum(r["equal"] for r in repro["files"])}/{len(repro["files"])} tệp bằng từng trường xác định với CD11 final. Chỉ bỏ provenance và wall time theo reproduce.py. Bằng chứng: `e2a/reproduction.json.gz`.','',
          'Owner-hold là thời gian liên tục một agent thuộc `s.owners` của cùng một junction. Theo dõi sau mỗi `prepare()` và mỗi update, tách lần release/re-admission theo movement identity; lấy cực đại trên mọi nút, kể cả nút có đèn. Báo riêng cực đại nút không đèn để tránh đổi định nghĩa theo kết quả. Không dùng `grantAt` thay thế việc quan sát membership.','',
          'Bộ đọc độc lập giữ nguyên frozen observer. Đa giác thân xe là OBB theo heading, nửa chiều dài thực và nửa chiều rộng; kiểm giao chính xác OBB–đĩa cho từng member, margin 0 và 2. Mỗi owner >120 s có pose, approach/next/chain, controlPassed, v, điều kiện release thất bại, các front thực đang bị giữ và exitRoom trong `e2a/diagnosis.json.gz`.','',
          table(['TIER','bubble','owner-hold base (s)','không đèn (s)','max stationary base (s)','episodes >120','cycleSamples'],target),'',
          '### Các owner >120 s tại hai ô đích','']
    rows=[]
    for d in diagnosis:
        if (d['tier'],d['index']) not in [(3,25),(1,10)]:continue
        for e in sorted(d['episodes'],key=lambda e:-e['duration']):
            s=e['samples'][0];o=s['owner'];m=s['movement'];j=e['junction']
            rows.append([f'T{d["tier"]} b{d["index"]}',e['id'],e['type'],f'{j["x"]:.2f},{j["z"]:.2f}',j['memberCount'],j['signal'],e['duration'],f'{m["approach"]}/{m["next"]}/{m["chain"]}',f'{o["e"]}/{o["dir"]}/{o["s"]:.3f}',o['controlPassed'],o['v'],f'{s["body"]["margin0"]}/{s["body"]["margin2"]}',','.join(str(a['id']) for a in s['held']) or '—'])
    text += [table(['ô','id','loại','junction x,z','members','signal','hold s','approach/next/chain','e/dir/s','passed','v','body m0/m2','held ids'],rows),'']
    exact=[(d['tier'],d['index'],e['id'],e['duration']) for d in diagnosis if d['tier']==3 and d['index']==25 for e in d['episodes'] if abs(e['duration']-608)<.1]
    text += [f'Episode đúng 608 s (±0,1 s): {exact or "không có"}. Các khoảng giữ dài hơn 608 s được giữ đầy đủ trong raw; không coi số 608 là định nghĩa cực đại.','',
          '## Piece ledger','', 'Chưa có repair commit; QA chẩn đoán chạy trước sửa runtime.','',
          '## 54-cell harness floor','',table(['T','b','max s','episodes >120','cycleSamples','safety'],[[r['tier'],r['index'],r['max'],r['episodes'],r['cycleSamples'],r['safety']] for r in base['harness']]),'',
          '## 36-cell headline floor','',table(['min','T','seed','area','max s','episodes >120','cycleSamples'],[[r['minutes'],r['tier'],r['seed'],r['area'],r.get('lock',{}).get('max'),r.get('lock',{}).get('episodes'),r.get('lock',{}).get('cycleSamples')] for r in base['headline']]),'',
          '## Three-seed D means','', 'Chưa đo candidate.','', '## Owner safety','', 'Chưa đo candidate; không có kết luận an toàn.','',
          '## CPU','', 'Chưa đo. Chỉ chạy sau khi mọi functional job kết thúc.','', '## Base và final tests','']
    tests=E/'tests/base-e2a-all.json'
    if tests.exists():
        t=read(tests);text += [f'Base: {t["completed"]}/{t["files"]} tệp; counts `{json.dumps(t["counts"])}`. Không cài thêm dependency. Final chưa chạy.']
    text += ['', '## Still open','', '- E2b: pedestrian exclusion bởi first same-direction exitArm — không thử.', '- E3: ref 42 stop line / roadnet — không thử.', '- Host diag/tour và ảnh: không chạy trong hộp; không tuyên bố kết quả hình ảnh.','']
    (R/'docs/E2a_REPORT.md').write_text('\n'.join(text))
if __name__=='__main__':generate()
