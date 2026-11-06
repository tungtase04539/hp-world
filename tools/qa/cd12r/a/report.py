"""Generate raw-derived CD12Ra tables; report text never invents measured cells."""
import gzip,json,sys,statistics
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
E=Path('/work/evidence/cd12ra');O=Path('/work/evidence')
def read(p):
    with gzip.open(p,'rt') if str(p).endswith('.gz') else open(p) as f:return json.load(f)
def f(x):return f'{x:.2f}' if isinstance(x,(float,int)) else str(x)
def table(headers,rows):return '\n'.join(['| '+' | '.join(headers)+' |','| '+' | '.join(['---']*len(headers))+' |']+['| '+' | '.join(map(str,r))+' |' for r in rows])+'\n'
def tables():
    census=read(E/'census-v2/analysis.json.gz');base=read(O/'base-repro/summary.json.gz');out=[]
    out.append('## Census: coverage và root đã đo\n')
    out.append(f"Coverage đầy đủ: {census['completeCoverage']}; hàng thiếu: {census['missingRows']}. Hàng thiếu là FAIL, không phải số0.\n")
    out.append('Root-seconds trong bảng này là tích phân mẫu 5 s, chỉ phần sau ngưỡng owner >60 s / stationary >120 s. Membership đầy đủ được phân loại riêng theo modal root; không đổi định nghĩa metric giữa các hàng. `RC-other` gồm cycle có thành viên chưa committed, red, moving/non-waiting và thiếu route đủ rõ; không được đọc là đường trống.\n')
    out.append(table(['Cell / area','RC-exit owner/stat s','RC-claim owner/stat s','RC-cycle owner/stat s','RC-geom owner/stat s','RC-other owner/stat s'],[
        [r['file'].replace('.json.gz','')+'/'+str(r['area'])]+[f(r['postThresholdClasses'][c]['ownerSeconds'])+' / '+f(r['postThresholdClasses'][c]['stationarySeconds']) for c in ['RC-exit','RC-claim','RC-cycle','RC-geom','RC-other']] for r in census['rows']]))
    out.append('### Full membership của owner >60 s, phân loại modal\n')
    out.append(table(['Cell / area','RC-exit','RC-claim','RC-cycle','RC-geom','RC-other'],[[r['file'].replace('.json.gz','')+'/'+str(r['area'])]+[f(r['fullMembershipClasses'][c]['ownerSeconds']) for c in ['RC-exit','RC-claim','RC-cycle','RC-geom','RC-other']] for r in census['rows']]))
    out.append('### Owner hold và blocking claim so với native stationary\n')
    out.append(table(['Cell / area','Owner max s','Claim total owner-s','Native stationary max s','Open memberships'],[[r['file'].replace('.json.gz','')+'/'+str(r['area']),f(r['maxOwnerHold']),f(r['blockingClaimSeconds']),f(r['maxNativeStationary']),sum(b['openMemberships'] for b in r['boxes'])] for r in census['rows']]))
    out.append('Per-junction membership/claim/max/open tables và từng owner interval ở `census-v2/analysis.json.gz` và `classified-owners/`. Claim-time ghi theo blocker đã được runtime chọn, không phải tổng mọi xung đột hình học tiềm năng; phép đo không gọi cache để tìm thêm blocker.\n')
    out.append('### Top 10 root theo owner-seconds\n')
    rows=[]
    for r in census['top10Roots']:
        ex=r['example'];walk=ex['walk'];cycles=walk.get('cycles',[]);bodies=cycles[0]['bodies'] if cycles else [x['body'] for x in walk['terminals']]
        body='; '.join(f"{b['id']}@({f(b['x'])},{f(b['z'])}) ref{b['ref']}" for b in bodies[:5])
        rows.append([r['file'].replace('.json.gz','')+'/'+str(r['area']),r['class'],f(r['ownerSeconds']),f(r['stationarySeconds']),f(r['first'])+'–'+f(r['last']),body])
    out.append(table(['Cell','Class','Owner-s','Stationary-s','Sim time s','Root bodies'],rows))
    out.append('Mỗi ví dụ giữ đầy đủ cạnh leader/slot/merge/kinematic/rollback/parked/path/conflict/yield/election và terminal trong gzip events. Cycle quay vòng theo điểm bắt đầu có thể xuất hiện thành nhiều root; tổng class không đếm lại subject.\n')
    out.append('### Phân bố no-drain của tất cả headline rows\n')
    out.append(table(['Job / area','Centre','N','p50 s','p95 s','Max s','Open'],[[r['file'].replace('.json.gz','')+'/'+str(r['area']),str(r['center']),r['noDrain']['count'],f(r['noDrain']['p50']),f(r['noDrain']['p95']),f(r['noDrain']['max']),r['noDrain']['open']] for r in census['rows'] if r['file'].startswith('matrix-')]))
    out.append(f"Max no-drain trên các hàng đã hoàn tất = {f(census['headlineMaxNoDrain'])} s; ngưỡng toàn cohort = **{f(census['T_stall'])}** (None nếu thiếu hàng); lower bound quan sát = {f(census['observedThresholdLowerBound'])} s. Ngưỡng không được áp vào runtime. Distribution mỗi junction/exit/lane, swap/reset và interval mở được lưu trong `census-v2/distributions/` cùng sidecars. Reset conservatively khi tail/anchor-route/lane đổi, tail lùi hoặc tiến >=1 m; dùng sample prepare hiện hữu.\n")
    out.append('## BASE full: native harness 54 ô\n')
    out.append('Đây là số đo mới của BASE; không có cột candidate vì không tạo runtime candidate. Max CD10 harness là maxStationaryAnywhere (theo tiến >=1 m); maxNativeStationary của census giữ riêng ở bảng trên. Không thay một metric bằng metric kia.\n')
    out.append(table(['Cell','Bubble centre','Native harness max s','Episodes >120','cycleSamples','Safety'],[[f"T{r['tier']} b{r['index']}",str(r['center']),f(r['max']),r['episodes'],r['cycleSamples'],r['safety']] for r in base['harness']]))
    out.append('## BASE headline 36 ô\n')
    out.append(table(['minutes/tier/seed/area','Lock max s','Episodes >120','cycleSamples','Check overlap/wrongWay'],[[f"{r['minutes']}/{r['tier']}/{r['seed']}/{r['area']}",f(r['lock']['max']),r['lock']['episodes'],r['lock']['cycleSamples'],str(r['check'].get('overlap'))+'/'+str(r['check'].get('wrongWay'))] for r in base['headline']]))
    out.append('## D: từng seed và mean ba seed BASE\n')
    out.append('Không có delta candidate: runtime chưa thay đổi. Floor alias chỉ hợp lệ khi closure/spot proof đạt. Các số below được tính lại từ raw CD10, không lấy từ báo cáo lịch sử.\n')
    groups={}
    for r in base['headline']:groups.setdefault((r['minutes'],r['tier'],r['area']),[]).append(r)
    rows=[]
    for k,rr in sorted(groups.items()):
        rr.sort(key=lambda r:r['seed'])
        for m in rr[0]['D']:
            vals=[r['D'][m] for r in rr];rows.append(['/'.join(map(str,k)),m,*[f(v) for v in vals],f(statistics.mean(vals))])
    out.append(table(['minutes/tier/area','D','Seed1','Seed2','Seed3','Mean'],rows))
    (E/'tables.md').write_text('\n'.join(out));return '\n'.join(out)
if __name__=='__main__':tables()
