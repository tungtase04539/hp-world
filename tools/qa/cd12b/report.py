"""Generate the complete E2aB NO-GO report from raw evidence and Git history."""
import gzip,json,statistics,hashlib,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3];OUT=Path('/work/evidence');E=OUT/'e2aB';ATTACH=Path('/work/attach/E2a-in/cd11-final')
inputs={}
def read(p):
 p=Path(p);inputs[str(p)]=hashlib.sha256(p.read_bytes()).hexdigest()
 with gzip.open(p,'rt') if p.suffix=='.gz' else p.open() as f:return json.load(f)
def optional(p):return read(p) if Path(p).exists() else None
def num(x):return '—' if x is None else f'{x:.2f}' if isinstance(x,float) else str(x)
def triplet(r):return f"{num(r['max'])} / {r['episodes']} / {r['cycleSamples']}" if r else 'chưa chạy'
def hk(r):return r['tier'],r['index']
def headkey(r):return r['minutes'],r['tier'],r['seed'],r['area']
floor=read(ATTACH/'summary.json.gz');base={hk(r):r for r in floor['harness']};head={headkey(r):r for r in floor['headline']}
labels=['e2aB-handoff','e2aB-storage'];summaries={l:optional(OUT/l/'summary.json.gz') for l in labels};comparisons={l:optional(OUT/f'AB-cd9-{l}.json.gz') for l in labels}
for l in labels:
 if summaries[l] is None:summaries[l]={'harness':[],'headline':[]}
probes={l:{hk(r):r for r in summaries[l]['harness']} for l in labels};heads={l:{headkey(r):r for r in summaries[l]['headline']} for l in labels}
owners={}
for short,label in [('base','e2aB-diagnosis-base'),('handoff','e2aB-diagnosis-handoff'),('storage','e2aB-diagnosis-storage')]:
 owners[short]={}
 for p in sorted((E/label).glob('*.owners.json.gz')):
  for c in read(p)['cells']:
   if c['center'] is not None:owners[short][(c['tier'],c['index'])]=c
repro=read(E/'reproduction.json.gz');verification=optional(E/'verification.json.gz')
wholeBase=read(OUT/'tests/base-e2aB-all.json');wholeFinal=optional(OUT/'tests/e2aB-final-all.json');strict=optional(OUT/'tests/e2aB-final-strict-traffic.json');testCompare=optional(OUT/'analysis/test-comparison.json')
focus={l:optional(E/'tests'/f'{l}.json') for l in ['release-base','release-base-final','storage-base','release-handoff','release-storage']}
lines=[]
def add(s=''):lines.append(s)
add('# E2aB — Traffic CD12-B: kết quả NO-GO')
add('\nHai biến thể đã bị loại và revert bằng commit riêng. Toàn bộ runtime `js/` cuối cùng khớp byte với base nhập. Không có repair được giữ; không có tuyên bố đạt mục tiêu flow, invariant hoặc CPU. E2b và E3 không được thử.')
add('\nCây hộp bị làm phẳng thành `d6f8311`; object/nhánh `noibo` không có. Kiểm phạm vi dùng input commit và manifest runtime đã seal. Không push, không ảnh/GPU. Bắt đầu 2026-11-04 18:16 UTC; dùng tối đa 4 workers, cùng 5 slot CD9 và heap 512 MiB.')
add('\n## Diagnosis')
add('\nBa hướng được ghi trong draft commit `b6f73ad` trước repair: (1) release theo toàn thân và dung lượng exit; (2) tách vòng đời quyền chiếm nút khỏi reservation downstream, ưu tiên bàn giao sang nút mới; (3) thu hồi/replan quyền chưa cam kết khi exit bị chặn. E2aB chọn hướng 2 để thử trigger khác với positional release. `elect` đã dùng `followBound` cho crossing có profile thật, nên chỉ thêm so vị trí sẽ lặp cơ chế hiện tại.')
add('\nMetric owner-hold là max thời gian liên tục cùng object agent nằm trong `s.owners` của cùng junction, trên toàn cell, gồm nút có đèn. Đọc sau từng `prepare()` và `update()`; start theo grantAt quan sát được, end khi mất quyền hoặc hết mô phỏng. Không đồng nhất owner-hold với stationary hay thời gian một front bị chặn. Observer gốc không đổi; loader QA chỉ bọc `createTraffic` của sealed runtime. Mỗi cell nền có '+str(next(iter(owners['base'].values()))['prepares'])+' lần prepare. OBB/disc intersection xét cả cạnh thân, không chỉ bốn góc; margin 0 và 2 được lưu riêng.')
target=owners['base'][(1,10)];long=target['longOwners'];outside=[h for h in long if any(not s['body2']['intersects'] for s in h['snapshots'])]
add(f"\nT1 b10 có {len(long)} interval >120 s, {len(outside)} interval có mẫu thân ra ngoài margin 2. Max {num(target['maxHold'])} s; các owner lâu nhất vẫn ở approach đã controlPassed hoặc link nội bộ, nên không thể xoá chỉ bằng physical departure mà vẫn giữ safety.")
b25=owners['base'][(3,25)];holder=next(h for h in b25['longOwners'] if h['id']==377)
detailed=read(E/'e2aB-diagnosis-detailed/t3-b25.owners.json.gz')['cells'][-1];h=next(h for h in detailed['longOwners'] if h['id']==377)
add(f"\nT3 b25: car {h['id']} ở nút {h['junction']['x']},{h['junction']['z']} (single member, có đèn) giữ owner {num(holder['duration'])} s từ {num(holder['start'])} đến {num(holder['end'])}. Thân ra khỏi margin 2 lúc {num(h['firstOutside']['at'])} s, được nút kế tiếp nhận movement lúc {num(h['firstHandoff']['at'])} s, nhưng record cũ vẫn tồn tại. Không tái hiện đúng con số 608 s của review: phép đo 30 phút này cho thời gian giữ quyền dài hơn; owner-hold max cả cell là {num(b25['maxHold'])} s do owner khác còn trong box.")
add('\nRoot cause được tái hiện: route dừng ở vành margin 0 trong khi `internal()` dùng margin 2; xe đi tiếp sang cạnh ngoài chain nên `onLast=false`, `movementPosition=0`. Owner không kill, không exited, không uncommitted-stopped. Việc gán movement mới không xoá record cũ. Với owner vẫn trong box, không có bằng chứng cho phép release an toàn; chúng góp phần lớn vào metric max.')
add('\nDanh mục đầy đủ mỗi interval dài ở T3 b25 và T1 b10, kèm tên từng điều kiện release không đạt, nằm trong `e2aB/long-owners.json.gz`, sinh bởi `summarize_diagnosis.py`.\n')
add('\n`e2aB/diagnosis.json.gz` chứa mọi interval >120 s của cả năm cell, chain refs, approach/next, e/dir/s, controlPassed, vận tốc, OBB margin 0/2, front bị chặn trực tiếp và exitRoom (free/need/tail). `e2aB/e2aB-diagnosis-detailed/` bổ sung firstOutside/firstHandoff. Metric membership lấy mỗi update/prepare; detail của long hold được lấy mỗi giây mô phỏng, giữ các lần đổi lý do/front và checkpoint 30 s. Các ref trong raw là quan sát, fixture không dùng số ref cố định.')
add('\n| T1 b10 owner | Type | Junction | Hold s | e/dir/s tại mẫu cuối | Điều kiện release không đạt | Body margin 0/2 |')
add('| --- | --- | --- | ---: | --- | --- | --- |')
for h in sorted(long,key=lambda h:-h['duration']):
 s=h['last'];reason='vẫn approach đã cam kết' if not s['release']['notApproach'] else 'link giữa chain, internal'
 add(f"| {h['id']} | {h['type']} | ({h['junction']['x']:.2f},{h['junction']['z']:.2f}), {h['junction']['members']} member | {num(h['duration'])} | {s['e']}/{s['dir']}/{s['s']:.2f} | {reason} | {s['body0']['intersects']}/{s['body2']['intersects']} |")
add('\n## Replay và tính trung tính của QA')
add(f"\nReplay nền: {sum(r.get('equal',False) for r in repro['files'])}/{len(repro['files'])} tệp khớp tất cả trường xác định với CD11. Chỉ loại root/revision/sourceHashes/source/wallS và fleet.ms theo CD10 reproduce; samplerHash, planHash và mọi quan sát traffic đều được so.")
if verification:
 add('\nFloor summary CD9/CD11: '+', '.join(f"{k} {v['cells']} cells equal={v['equal']}" for k,v in verification.get('CD9EqualsCD11',{}).items())+'.')
 rows=verification['observerNeutrality'];add(f"\nReplay kèm owner hook: {sum(r.get('equal',False) for r in rows)}/{len(rows)} raw harness khớp sealed run không hook (base và cả hai biến thể). Runtime cuối khớp manifest base: {verification['runtimeMatchesBase']}. Scope ngoài allowlist: {len(verification['scope']['disallowed'])}. Xem `e2aB/verification.json.gz`.")
add('\n## Piece ledger')
add('\n| Piece | Trạng thái | Cơ chế / bằng chứng |')
add('| --- | --- | --- |')
add('| `1a73750` | giữ QA | Owner observer, replay comparison, fixture runner; không đổi frozen observer |')
add('| `7c350d3`, fixture `af69df2` | revert `b6d6bba` | Bàn giao chỉ sau body margin 2, owner mới active, exitRoom mới đủ; bảo toàn pending của nút mới |')
add('| `35deb09` | revert `c549ade` | Commit/reserve continuation qua vành trước admission; release ở final storage chỉ sau rear/OBB và body+gap |')
add('| `80db4a8` | giữ test TODO | Hai ca đỏ còn replay được với CD12B_REPLAY_REJECTED=1; không dùng repair đã bị loại làm gate |')
add('\nHandoff cố ý chờ admission ở nút kế tiếp, thay vì generic positional release. Probe cho thấy clearance của xe đã rời nút không bảo đảm cách đặt chỗ của xe kế tiếp: chain mới vẫn có thể chỉ giữ link vành. Storage thử sửa đích đặt chỗ trước admission, nhưng vẫn làm tăng tắc downstream. Không bản nào đủ điều kiện giữ; hai fixture safety không thay thế được floor mô phỏng.')
add('\nKhông có kept repair để xuất vào `pieces/`. Genuine format-patch của repair, correction và revert nằm trong `e2aB/rejected-pieces/`; lịch sử không squash/amend/rebase. Source patch/manifest của mỗi probe vẫn được giữ.')
for l in labels:
 ab=comparisons[l]
 if not ab:add(f'\n{l}: probe chưa hoàn tất.');continue
 add(f"\n**{l}**: {ab['counts']['harness']} harness + {ab['counts']['headline']} headline cells; gateWorse={len(ab['gateWorse'])}, DMeanFailures={len(ab['DMeanFailures'])}. DMeanFailures rỗng ở probe một seed không phải bằng chứng cho mean ba seed.")
 add()
 for c in ab['gateWorse']:
  percent='n/a' if c['relative'] is None else format(100*c['relative'],'+.2f')+'%'
  add(f"- {c['kind']} {','.join(map(str,c['cell']))}: {c['metric']} {num(c['before'])} → {num(c['after'])} ({percent}).")
 add('\nCycle samples harness được kiểm riêng vì comparator CD10 không đưa chúng vào gateWorse:\n')
 worse=[c for c in ab['changes'] if c['kind']=='harness' and c['metric']=='cycleSamples' and c['worse']]
 for c in worse:add(f"- T{c['cell'][0]} b{c['cell'][1]}: {c['before']} → {c['after']} ({100*c['relative']:+.2f}%).")
add('\nKhông sử dụng noise band hoặc second-seed waiver: mỗi biến thể có ít nhất một mức tăng >10% ở guard cell nên bị loại trực tiếp. Không bisect vì hai repair đã đo độc lập từ base, mỗi repair một commit. Không chạy full A/B 66 job sau khi cả hai trượt probe, theo stop-and-report rule.')
add('\n## Năm cell mục tiêu')
add('\nMỗi ô: owner-hold s; max stationary s; episodes >120 s. Delta so cùng raw CD11/CD9. Final là runtime base đã phục hồi, không phải một candidate final được đo full.')
add('\n| Cell | Base | Handoff | Delta handoff | Storage | Delta storage |')
add('| --- | --- | --- | --- | --- | --- |')
for k in [(3,25),(1,25),(1,10),(3,10),(1,22)]:
 b=base[k];bv=[owners['base'][k]['maxHold'],b['max'],b['episodes']];vals=[]
 for short,l in [('handoff',labels[0]),('storage',labels[1])]:
  r=probes[l].get(k);o=owners[short].get(k)
  if not r or not o:vals+=['chưa đủ','—'];continue
  v=[o['maxHold'],r['max'],r['episodes']];vals+=['; '.join(num(x) for x in v),'; '.join(f'{x-y:+.2f}' for x,y in zip(v,bv))]
 add(f"| T{k[0]} b{k[1]} | {'; '.join(num(x) for x in bv)} | {' | '.join(vals)} |")
add('\nKhông biến thể nào giảm owner-hold ở cả T3 b25 và T1 b10. Nút (-541,-470) có đèn là nơi firstHandoff trực tiếp được xác nhận; body-outside không giải thích các owner unsignalled còn nằm trong vùng ở T1 b10.')
add('\n## 54-cell harness')
add('\nBase lấy toàn bộ CD11 final raw summary (được CD9 xác nhận bằng flow floor). Candidate chỉ có năm cell được chạy; dấu — nghĩa là không chạy, không suy diễn pass. Format max s / episodes / cycleSamples.')
add('\n| Cell | Centre x,z | CD11/CD9 base | Handoff | Storage |')
add('| --- | --- | --- | --- | --- |')
for k,r in sorted(base.items()):add(f"| T{k[0]} b{k[1]} | {r['center'][0]:.2f},{r['center'][1]:.2f} | {triplet(r)} | {triplet(probes[labels[0]].get(k)) if k in probes[labels[0]] else '—'} | {triplet(probes[labels[1]].get(k)) if k in probes[labels[1]] else '—'} |")
add('\n## 36-cell headline')
add('\nArea 0 = centre (-5,72), 1 = (150,-455), 2 = (260,450). Mỗi cột lock là max stationary s / episodes / cycleSamples. Mỗi job probe chạy cả ba centre, dùng seed theo hợp đồng.')
add('\n| Minutes / tier / seed / area | CD11/CD9 lock | Handoff lock | Storage lock |')
add('| --- | --- | --- | --- |')
for k,r in sorted(head.items()):
 vals=[triplet(r.get('lock'))]
 for l in labels:vals.append(triplet(heads[l][k].get('lock')) if k in heads[l] else '—')
 add(f"| {' / '.join(map(str,k))} | {' | '.join(vals)} |")
add('\n## D means ba seed')
add('\nChỉ CD11 floor có đủ ba seed. Hai candidate chỉ có một seed/tier ở 15 phút; không có candidate D mean, không được coi DMeanFailures=[] là gate đạt.')
metrics=list(dict.fromkeys(m for row in head.values() for m in row['D']))
add('\n| Minutes / tier / area | '+ ' | '.join(metrics)+' | Candidate |')
add('| --- | '+' | '.join('---:' for _ in metrics)+' | --- |')
for minutes in [15,30]:
 for tier in [1,3]:
  for area in range(3):
   rows=[r for k,r in head.items() if (k[0],k[1],k[3])==(minutes,tier,area)]
   means=[statistics.mean(r['D'][m] for r in rows) if all(m in r['D'] for r in rows) else None for m in metrics]
   add(f"| {minutes} / {tier} / {area} | {' | '.join(num(x) for x in means)} | chưa chạy |")
add('\n## Safety, CPU và kiểm thử')
for l in labels:
 s=summaries[l];hs=sum(r['safety'] for r in s['harness']);cs=sum(sum(r['safety'].values())+r.get('check',{}).get('overlap',0)+r.get('check',{}).get('wrongWay',0) for r in s['headline'])
 add(f"\n{l}: observer harness overlapSamples sum={hs}; headline safety/check sum={num(cs)} trong {len(s['harness'])}/{len(s['headline'])} cell đã đo. Đây không phải owner-safety invariant ba seed.")
add('\nCác lần release trong diagnostic có nhãn releasesOutsideLegacyConditions (raw đầu dùng releasesByNewRule) bao gồm cả breakRings/replan; không dùng tổng đó như số lần trigger repair. Muốn quy nguyên nhân chính xác phải xét movement mới, điều kiện old release và phase prepare.\n')
add('\nOwner-safety 3 seeds × 2 tiers × 5 centres: **không chạy**, vì không ứng viên nào qua floor probes. Không xuất một owner-safety.json giả có zero violations. Bản module invariant đang soạn đã bỏ khỏi cây, không giao công cụ chưa kiểm. Safety unit của từng ứng viên có 4 ca: body/exit blocked; owner compatible; re-admission path; ownersTowards. Fixture tìm cạnh theo endpoint, không hard-code ref/control key/edge index.')
add('\nCPU TIER 1/TIER 2, cả ba area, 4+4 pairs: **không chạy** sau NO-GO. Không báo phần trăm giả từ runtime giống base; không tuyên bố đạt +5%. Host vẫn cần đo nếu sau này có repair khác được chọn.')
add('\n| Focused run | Pass | Fail | TODO | Exit |')
add('| --- | ---: | ---: | ---: | ---: |')
for l,r in focus.items():
 if r:add(f"| {l} | {r['counts']['pass']} | {r['counts']['fail']} | {r['counts'].get('todo',0)} | {r['exit']} |")
add('\nTAP đỏ gốc được giữ ở `e2aB/tests/release-base.tap.gz`; fixture sửa front có TAP riêng `release-base-final.tap.gz`. `storage-base.tap.gz` fail tại release assertion. Candidate pass logs là `release-handoff.tap.gz` và `release-storage.tap.gz`. TODO của repair đầu không tính là safety pass.')
add('\n| Suite | Complete | Tests | Pass | Fail | Cancelled | Skip | TODO |')
add('| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |')
for label,r in [('base-e2aB-all',wholeBase),('e2aB-final-all',wholeFinal),('e2aB-final-strict-traffic',strict)]:
 if r:add(f"| {label} | {r['complete']} | "+' | '.join(str(r['counts'].get(k,0)) for k in ['tests','pass','fail','cancelled','skipped','todo'])+' |')
 else:add(f'| {label} | pending | — | — | — | — | — | — |')
add('\nLượt mang nhãn e2aB-final-strict ban đầu thiếu --strict, thực tế khởi động lại whole suite. Đã huỷ lượt lặp, giữ raw partial; chỉ e2aB-final-strict-traffic với --strict được dùng ở bảng nghiệm thu. e2aB/strict-run-correction.json ghi lệnh và lý do.')
if testCompare:
 add(f"\nSo failure name bằng runner gốc: new={len(testCompare['new'])}, inherited={len(testCompare['inherited'])}, resolved={len(testCompare['resolved'])}, missingBaseFiles={len(testCompare['missingBaseFiles'])}, pass={testCompare['pass']}.")
 add('\nTên lỗi resolved do lần chạy khác (runtime không thay đổi; không nhận là sửa lỗi):\n')
 for name in testCompare['resolved']:add('- '+name)
 add('\nDanh sách đầy đủ tên lỗi kế thừa và log từng file nằm trong analysis/test-comparison.json và tests/e2aB-final-all.json; không dùng exception list để bỏ lỗi mới.')
if verification:
 add('\nWater BFS base/final: '+', '.join(f"{r['file']} equal={r['equal']}" for r in verification['water'])+'. Raw log và PNG đều giữ trong evidence. Không chạy diag/tour/Chrome; phần host do reviewer thực hiện.')
add('\n## Still open')
add('\n- Owner-release chưa được sửa: cả hai thử nghiệm đều phá flow floor và không giảm target owner-hold.')
add('- E2b: pedestrian exclusion bởi first same-direction exitArm — không thử, runtime khôi phục nguyên bản.')
add('- E3: stop line ref 42 / roadnet — không thử; mọi fixture mới tìm cạnh bằng geometry để chịu được renumber.')
add('- Cần admission/exit storage đồng bộ với physical blocking qua các nút chồng lấn; kết quả hiện tại không chứng minh rằng riêng release có thể khép mục tiêu.')
add('\n## Nguồn số liệu và verdict')
add('\nBáo cáo được sinh bởi `python3 tools/qa/cd12b/report.py`; mọi số đo lấy từ raw/summary/TAP metadata, SHA256 input ở `e2aB/report-inputs.json.gz`. Full matrix, invariant và CPU chưa đo được ghi rõ; không dùng stop rule để gọi NO-GO thành PARTIAL.')
add('\nSTATUS: NO-GO: cả hai repair phá sàn b25; đã revert toàn bộ runtime.')
(ROOT/'docs/E2aB_REPORT.md').write_text('\n'.join(lines)+'\n')
with gzip.open(E/'report-inputs.json.gz','wt') as f:json.dump(inputs,f)
print('report lines',len(lines),'raw inputs',len(inputs))
