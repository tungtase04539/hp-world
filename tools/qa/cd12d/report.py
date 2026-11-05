"""All report numbers derive from preserved raw outputs; missing is never zero."""
import argparse, collections, datetime, gzip, hashlib, importlib.util, json, statistics, subprocess, sys, time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3];E=Path('/work/evidence');D=E/'e2b'
p=argparse.ArgumentParser();p.add_argument('--candidate');p.add_argument('--status',default='NO-GO / in progress');a=p.parse_args()
inputs={}
def read(p,default=None):
 p=Path(p)
 if not p.exists():return default
 inputs[str(p)]=hashlib.sha256(p.read_bytes()).hexdigest()
 with (gzip.open(p,'rt') if p.suffix=='.gz' else p.open()) as f:return json.load(f)
def fmt(v):
 if v is None:return '—'
 if isinstance(v,float):return f'{v:.2f}'
 if isinstance(v,(list,tuple)):return ', '.join(fmt(x) for x in v)
 return str(v)
lines=['# E2bF — Traffic CD12-D','',f'STATUS: {a.status}','','## Nguồn và tiến độ','',
 'Git trong hộp rút gọn tại `fcc93c8`; không có object `1d47e512`. Runtime được kiểm bằng replay raw CD11. Không sửa observer, seed, plan hay gate. Gián đoạn API làm trễ checkpoint chẩn đoán; các job dở được chạy tiếp bằng cùng nguồn seal. Báo cáo checkpoint đã commit trước khi có sửa runtime.',
 '', 'Mọi số dưới đây sinh bởi `tools/qa/cd12d/report.py`; manifest input SHA256: `e2b/report-inputs.json.gz`. Dấu — là chưa đo. Không có repair qua gate thì full A/B, safety dài và CPU không được coi là đạt.']
def para(s):lines.extend(['',s])
def table(headers,rows):
 lines.extend(['','| '+' | '.join(headers)+' |','| '+' | '.join(['---']*len(headers))+' |'])
 for row in rows:lines.append('| '+' | '.join(fmt(v) for v in row)+' |')
timeline=read(D/'timeline.json',{});para('Task clock gốc: '+str(timeline.get('taskStartUTC'))+'. Scheduler baseline bắt đầu sau phần đọc luật/runner; không ghi nhầm scheduler time là T+0. API gián đoạn nhiều lần: report đầu vẫn commit sớm, nhưng diagnosis đầy đủ trễ T+70. P1 đã quyết định/revert trước T+110; attribution sau đó được sửa và chạy lại bằng nguồn seal. Không mở P2/O. Phần còn lại dùng để khép bằng chứng và suite; runtime được revert trước stop-and-report.')
task_start=datetime.datetime.fromisoformat(timeline['taskStartUTC']) if timeline.get('taskStartUTC') else None
table(['Commit','UTC','T+ phút','Checkpoint'],[[r['commit'][:8],r['at'],(datetime.datetime.fromisoformat(r['at'])-task_start).total_seconds()/60 if task_start else None,r['subject']] for r in timeline.get('commits',[]) if r['subject'].startswith(('fix(traffic):','docs(E2b):'))])
r=read(D/'reproduction.json.gz',{});para(f"Replay: {sum(x.get('equal',False) for x in r.get('files',[]))}/{len(r.get('files',[]))} tệp xác định bằng CD11; passed={r.get('passed')}. Loại trừ đúng provenance và wall time theo cd12b/reproduce.py.")
c=read(D/'census.json.gz',{});para('## Diagnosis — P census')
table(['Box','Số member','Headline area','Mismatch','Ambiguous','Unresolved'],[[b['center'],b['members'],b['headlineAreas'],len(b['differences']),len(b['ambiguous']),len(b['unresolved'])] for b in c.get('boxes',[]) if b['differences'] or b['ambiguous']])
para('Totals: '+json.dumps(c.get('totals',{}))+'. Tâm và radius đọc từ raw headline; distinct ties không chọn theo array order. Toàn bộ box/ref/origin/heading trong `e2b/census.json.gz`.')
attrs=[]
for tier,seed in [(3,3),(1,1),(3,2),(1,2)]:
 p=D/'base-repro-finaldiag'/f't{tier}-s{seed}-attribution.json.gz';raw=read(p)
 if raw is None:raw=read(D/'base-repro-v2'/f't{tier}-s{seed}-attribution.json.gz');revision='v2 provisional'
 else:revision='finaldiag: approach separate' 
 if raw:
  for i,row in enumerate(raw['rows']):attrs.append(dict(tier=tier,seed=seed,area=i,diagnosticRevision=revision,**row))
para('## Diagnosis — P hold attribution')
check=read(D/'base-repro-finaldiag-reproduction.json.gz',{});para('Sidecar finaldiag deterministic replay: '+str(check.get('passed'))+'; '+str(sum(r.get('equal',False) for r in check.get('files',[])))+'/'+str(len(check.get('files',[])))+' raw files equal. Chưa đủ file thì chưa kết luận non-interference.')
para('Đơn vị vehicle-tick / walker-tick sau mỗi prepare. (i) holdReason=ped nhưng crossing segment thật không chạm profile còn lại; (ii) admitted/passing, không ped hold, có giao hình học và front arrival ước lượng ở 12 m/s ≤ thời gian walker còn lại + 1 s; (iii) ownersTowards thật trả true nhưng rear đã qua hoặc path đi arm khác. Geometry độc lập, không gọi runtime conflict budget. Walker call-site truyền thêm identity chỉ trong bản observed riêng. Off-chain không xác định bị loại và đếm riêng. Bản actual pending crossing dựng mouth/zebra sắp xin từ walker geometry; v2 provisional dùng arm cho refusal và gộp approach vào non-final, chưa tách intermediate. Finaldiag tách missedApproach riêng; chỉ finaldiag được dùng để kết luận link trung gian. Các bản cũ và run bị dừng được giữ trong evidence. Các cột link không nhất thiết loại trừ nhau: một vehicle-tick có thể gặp nhiều crossing. Đây là phép lấy mẫu trạng thái ở prepare; không tuyên bố collision thực từ missed count.')
keys=['pedTicks','falseVehicle','missedFinal','missedIntermediate','missedApproach','walkerRefused','falseWalker','rearPassed','differentArm','unknown']
table(['Tier/seed/area','Revision']+keys,[[[r['tier'],r['seed'],r['area']],r['diagnosticRevision']]+[sum(b.get(k,0) for b in r['boxes'].values()) if k!='missedApproach' or r['diagnosticRevision'].startswith('finaldiag') else None for k in keys] for r in attrs])
para('Per area = toàn bubble của headline cell theo centre/seed/tier; census headline membership dùng radius 300 m của junctionDetail. Per box (chỉ box có số đếm khác 0):')
table(['Tier/seed/area','Box','i false','ii final','ii intermediate','iii false','unknown'],[[[r['tier'],r['seed'],r['area']],b['center'],b['falseVehicle'],b['missedFinal'],b['missedIntermediate'],b['falseWalker'],b['unknown']] for r in attrs for b in r['boxes'].values() if any(b[k] for k in ['falseVehicle','missedFinal','missedIntermediate','falseWalker','unknown'])])
locks=[r for r in attrs if r['tier']==3 and r['seed']==3 and r['area']==0]
for r in locks:para('Centre T3 s3 lock attribution: '+json.dumps(r['lock'],ensure_ascii=False)+'.')
base=read('/work/attach/E2a-in/cd11-final/summary.json.gz',{})
raw=read(E/'base-repro/matrix-15/t3-s3.json.gz',{})
table(['T3 s3 area','Box x,z','D4 held s','D4 green s','D4 fraction'],[[i,[b['x'],b['z']],b['D4HeldS'],b['D4GreenS'],b['D4']] for i,r in enumerate(raw.get('results',[])) for b in r['junctionDetail']['junctions'] if b['D4HeldS']])
para('## Diagnosis — O stall causes')
stalls=[]
for tier,index in [(3,25),(1,25),(1,10),(3,10),(1,22)]:
 d=read(D/'base-repro-v2'/f't{tier}-b{index}-stalls.json.gz')
 if d:stalls.append(d)
para('Mỗi owner >120 s, sample 5 s: S2 trước nếu wait-cycle có committed owner; S3 nếu recorded non-owner blocker thật nằm trong swept path/box; S1 chỉ khi exit storage đầy và có dependency hiện hành; còn lại S4. Conditions chồng lấn lưu nguyên trong raw. Owner class theo modal sample; tie vào S4 và ghi tiedClasses. Owner-seconds toàn interval lấy đúng cd12b owner observer; post-threshold seconds tích phân sample. S4 không được đồng nhất với spillback hay lỗi control.')
table(['Cell','Class','Owner episodes','Owner-seconds','Samples','Post-threshold s'],[[[d['tier'],d['index']],k,v['owners'],v['ownerSeconds'],v['samples'],v['postThresholdSeconds']] for d in stalls if (d['tier'],d['index']) in [(3,25),(1,10)] for k,v in d['classes'].items()])
table(['Cell','Class','Fraction owner-seconds %','Samples in wait cycle','Samples committed cycle','Samples own exit full'],[[[d['tier'],d['index']],k,100*v['ownerSeconds']/sum(x['ownerSeconds'] for x in d['classes'].values()) if sum(x['ownerSeconds'] for x in d['classes'].values()) else 0,sum(bool(s['cycles']) for r in d['episodes'] for s in r['samples'] if s['class']==k),sum(bool(s['conditions']['committedCycle']) for r in d['episodes'] for s in r['samples'] if s['class']==k),sum(not s['exit']['ok'] for r in d['episodes'] for s in r['samples'] if s['class']==k)] for d in stalls if (d['tier'],d['index']) in [(3,25),(1,10)] for k,v in d['classes'].items()])
para('cycleSamples của harness đếm mọi wait-cycle mỗi tick; sample S2 là membership của long owner mỗi 5 s, không cộng hai metric như cùng một đơn vị. Một owner chờ owner khác chưa chắc nằm trong cycle; leader/merge/slot của trường hợp đó được giữ S4.')
table(['Cell','Owner max','Native stationary max','cycleSamples','Floor native/cycles equal'],[[[d['tier'],d['index']],d['ownerMetric']['max'],d['nativeMax'],d['cycleSamples'],(lambda raw: raw is not None and raw['cells'][0]['nativeMaxStationary']==d['nativeMax'] and raw['cells'][0]['cycleSamples']==d['cycleSamples'])(read(E/'base-repro'/f"harness/t{d['tier']}-b{d['index']}.json.gz"))] for d in stalls])
stallCandidates=[]
if a.candidate:
 for tier,index in [(3,25),(1,25),(1,10),(3,10),(1,22)]:
  d=read(D/(a.candidate+'-v2')/f't{tier}-b{index}-stalls.json.gz')
  if d:stallCandidates.append(d)
table(['Cell','Owner','Box','Duration s','Class','Tied classes'],[[[d['tier'],d['index']],r['id'],r['junction'],r['end']-r['start'],r['class'],r.get('tiedClasses')] for d in stalls if (d['tier'],d['index']) in [(3,25),(1,10)] for r in d['episodes']])
blockRows=[]
for d in stalls:
 if (d['tier'],d['index']) not in [(3,25),(1,10)]:continue
 counts=collections.Counter((tuple(k for k,v in s['blockers'].items() if v),s['owner'].get('holdReason'),s['bodyMargin2']) for r in d['episodes'] for s in r['samples'] if s['class']=='S4')
 blockRows.extend([[[d['tier'],d['index']],','.join(k[0]),k[1],k[2],v] for k,v in counts.most_common()])
table(['Cell','S4 blocker fields','holdReason','Body margin 2','Samples'],blockRows)
para('Piece O: DIAGNOSIS ONLY. S4 áp đảo ở T3 b25 và T1 b10; điều kiện S2/S3 clearly dominates chưa đạt. Không thử release/admission cũ, không có candidate O.')
candidate=read(E/a.candidate/'summary.json.gz',{}) if a.candidate else {}
para('## Piece ledger / probes')
para('P1 thay map bằng physical origin + heading; loại false holds bằng crossing geometry, kiểm mọi link còn lại; xe chưa admitted dùng earliest arrival 20 m/s và safety margin 1 s; ownersTowards theo rear progress. Sáu assertion đỏ trên base và xanh trên P1. Candidate dùng được cả arm object sao chép. Một biến thể đã đo; không thử biến thể 2 sau nhiều regression lớn. P1 được revert thực bằng git revert; regression giữ TODO/skip và patch gốc ở e2b/rejected/01-p1.patch.gz. Không giữ KNOWLEDGE section của repair bị loại. P1 chưa có safety proof; đường swept lấy mẫu 0.5 m và strip có margin. Bản QA cuối sửa cách lấy lateral của mouth trước khi đổi cạnh (dùng latCur thay vì prevLat); source P1 đã đo giữ nguyên logic cũ này, không sửa hậu nghiệm hay gắn số cũ cho code mới.')
ledger=read(D/'ledger.json',[])
table(['Piece','Commit','Disposition','Probe'],[[r.get('piece'),r.get('commit'),r.get('disposition')+(' / revert '+r['revert'][:8] if r.get('revert') else ''),r.get('probe')] for r in ledger])
if not ledger:para('Chưa có sửa runtime được quyết định. Regression P đã chạy trên base; TAP ở `e2b/tests/`.')
if a.candidate:
 ab=read(E/f'AB-cd9-{a.candidate}.json.gz',{})
 para('Probe coverage: '+json.dumps(ab.get('counts',{}))+'. gateWorse='+str(len(ab.get('gateWorse',[])))+'; oneSeedDProbes='+str(len(ab.get('oneSeedDProbes',[])))+'. DMeanFailures trống do thiếu bộ ba seed không chứng minh đạt mean gate. Không xin noise waiver: T1 b25 và T3 b10 tăng >10%, Centre T3 s3 trượt ngưỡng tuyệt đối; không cần seed thêm để kết luận loại.')
 table(['Kind','Cell','Metric','Base','P1','Delta %'],[[r['kind'],r['cell'],r['metric'],r['before'],r['after'],100*r['relative'] if r.get('relative') is not None else None] for r in ab.get('gateWorse',[])])
 table(['Headline cell','Base D4','P1 D4','Delta %'],[[r['cell'],r['before'],r['after'],100*(r['after']/r['before']-1) if r['before'] else None] for r in ab.get('changes',[]) if r['metric']=='D.D4'])

def hkey(r):return (r['tier'],r['index'])
def qkey(r):return (r['minutes'],r['tier'],r['seed'],r['area'])
ch={hkey(r):r for r in candidate.get('harness',[])};cq={qkey(r):r for r in candidate.get('headline',[])}
def metric(r):return None if not r else [r['max'],r['episodes'],r['cycleSamples']]
para('## Năm guard cells và Centre T3 s3')
table(['Cell','Base max/episodes/cycles','Candidate','Base owner-hold','Candidate owner-hold'],[[hkey(r),metric(r),metric(ch.get(hkey(r))),next((d['ownerMetric']['max'] for d in stalls if (d['tier'],d['index'])==hkey(r)),None),next((d['ownerMetric']['max'] for d in stallCandidates if (d['tier'],d['index'])==hkey(r)),None)] for r in base.get('harness',[]) if hkey(r) in [(3,25),(1,25),(1,10),(3,10),(1,22)]]+[[qkey(r),metric(r['lock']),metric(cq.get(qkey(r),{}).get('lock')),None,None] for r in base.get('headline',[]) if qkey(r)==(15,3,3,0)])
para('## Walker queues')
para('Frozen sidecar có max queue và waiter-seconds/900 s (mean queue), KHÔNG đo mean individual waiting time. Không gọi mean queue là mean wait. Mean wait cần sidecar riêng nếu repair được giữ.')
queueRows=[]
for tier,seed in [(3,3),(1,1),(3,2),(1,2)]:
 before=read(E/'base-walk/walk-queues'/f'matrix-15-t{tier}-s{seed}.json.gz',[])
 after=read(E/(a.candidate+'-walk')/'walk-queues'/f'matrix-15-t{tier}-s{seed}.json.gz',[]) if a.candidate else []
 for i,r in enumerate(before):
  x=after[i] if len(after)>i else None
  queueRows.append([[tier,seed,i],max([v['max'] for v in r['crossings'].values()] or [0]),r['totalWaiterSeconds']/r['seconds'],max([v['max'] for v in x['crossings'].values()] or [0]) if x else None,x['totalWaiterSeconds']/x['seconds'] if x else None])
table(['Tier/seed/area','Base max per crossing','Base mean total queue','Candidate max per crossing','Candidate mean total queue'],queueRows)
waitRows=[]
for tier,seed in [(3,3),(1,1),(3,2),(1,2)]:
 before=read(D/'base-repro-finaldiag'/f't{tier}-s{seed}-waits.json.gz',{})
 after=read(D/((a.candidate or '')+'-finaldiag')/f't{tier}-s{seed}-waits.json.gz',{})
 for area in range(3):
  b=before.get('rows',[])[area] if len(before.get('rows',[]))>area else None;cqwait=after.get('rows',[])[area] if len(after.get('rows',[]))>area else None
  waitRows.append([[tier,seed,area],b and b.get('episodes'),b and b['maxQueue'],b and b['meanObservedWait'],b and b['maxObservedWait'],cqwait and cqwait.get('episodes'),cqwait and cqwait['maxQueue'],cqwait and cqwait['meanObservedWait'],cqwait and cqwait['maxObservedWait']])
para('Mean individual wait từ `queue_wait.mjs`: mỗi episode stationary chưa đăng ký crossing; bao gồm thời gian đã quan sát của episode chưa kết thúc (censored), không suy diễn phần chờ tương lai.')
table(['Tier/seed/area','Base episodes','Base max total queue','Base mean wait s','Base max wait s','P1 episodes','P1 max total queue','P1 mean wait s','P1 max wait s'],waitRows)
para('## Target P attribution trước/sau')
for filename in ['base-repro-finaldiag-reproduction.json.gz','e2b-p1-finaldiag-reproduction.json.gz']:
 check=read(D/filename,{})
 para(filename+': deterministic equality='+str(check.get('passed'))+'.')
targetRows=[]
for tier,seed in [(3,3),(1,1),(3,2),(1,2)]:
 cattr=read(D/((a.candidate or '')+'-finaldiag')/f't{tier}-s{seed}-attribution.json.gz',{})
 for area in range(3):
  br=next((r for r in attrs if (r['tier'],r['seed'],r['area'])==(tier,seed,area)),None);ar=cattr.get('rows',[])[area] if len(cattr.get('rows',[]))>area else None
  for metricName in ['falseVehicle','missedFinal','missedIntermediate','falseWalker']:
   targetRows.append([[tier,seed,area],metricName,sum(b[metricName] for b in br['boxes'].values()) if br else None,sum(b[metricName] for b in ar['boxes'].values()) if ar else None])
table(['Tier/seed/area','Metric','Base ticks','P1 ticks'],targetRows)
table(['Metric','Base complete areas','P1 complete areas','Base total ticks','P1 total ticks'],[[metricName,sum(r[2] is not None for r in targetRows if r[1]==metricName),sum(r[3] is not None for r in targetRows if r[1]==metricName),sum(r[2] for r in targetRows if r[1]==metricName) if all(r[2] is not None for r in targetRows if r[1]==metricName) else None,sum(r[3] for r in targetRows if r[1]==metricName) if all(r[3] is not None for r in targetRows if r[1]==metricName) else None] for metricName in ['falseVehicle','missedFinal','missedIntermediate','falseWalker']])
para('## 54-cell harness')
table(['Tier/bubble','Center','CD11 max/episodes/cycles','Candidate'],[[hkey(r),r['center'],metric(r),metric(ch.get(hkey(r)))] for r in base.get('harness',[])])
para('## 36-cell headline')
table(['Minutes/tier/seed/area','CD11 max/episodes/cycles','Candidate'],[[qkey(r),metric(r['lock']),metric(cq.get(qkey(r),{}).get('lock'))] for r in base.get('headline',[])])
para('## D means ba seed')
rows=[]
for minutes in [15,30]:
 for tier in [1,3]:
  for area in range(3):
   br=[r for r in base.get('headline',[]) if (r['minutes'],r['tier'],r['area'])==(minutes,tier,area)];ar=[r for r in candidate.get('headline',[]) if (r['minutes'],r['tier'],r['area'])==(minutes,tier,area)]
   if len(br)==3:rows.append([[minutes,tier,area]]+[statistics.mean(r['D'][k] for r in br) for k in ['D1','D2','D3','D3s','D4','D5mean','D5p90','D5max','D6','D8']]+[statistics.mean(r['D']['D4'] for r in ar) if len(ar)==3 else None])
table(['Minutes/tier/area','D1','D2','D3','D3s','D4','D5mean','D5p90','D5max','D6','D8','Candidate D4'],rows)
para('## Safety, tests, CPU, waterbfs')
validation=read(D/'validation.json',{})
if validation:
 table(['Suite','Complete','Files done/total','Tests','Pass','Fail','Skip','TODO'],[[k,v['complete'],[v['completed'],v['files']],v['counts']['tests'],v['counts']['pass'],v['counts']['fail'],v['counts']['skipped'],v['counts']['todo']] for k,v in validation.get('tests',{}).items() if v])
 compare=validation.get('testComparison') or {}
 para('Whole-suite named comparison: complete='+str(compare.get('complete'))+', new='+str(len(compare.get('new',[])))+', inherited='+str(len(compare.get('inherited',[])))+', resolved='+str(len(compare.get('resolved',[])))+', missingBaseFiles='+str(len(compare.get('missingBaseFiles',[])))+', pass='+str(compare.get('pass'))+'. Raw mọi tên lỗi: `e2b/test-comparison.json.gz` và `tests/*.json`.')
 if compare.get('new'):para('New failing names: '+json.dumps(compare['new'],ensure_ascii=False))
 if compare.get('resolved'):para('Resolved names do khác lần chạy/timeout, không nhận là sửa runtime: '+json.dumps(compare['resolved'],ensure_ascii=False))
 table(['Focused TAP','Tests','Pass','Fail','Skip','TODO'],[[k]+[v.get(f) for f in ['tests','pass','fail','skipped','todo']] for k,v in validation.get('focused',{}).items()])
 table(['Observer source','Harness cells','Headline cells','Harness safety','Headline safety fields'],[[k,v['harnessCells'],v['headlineCells'],v['harnessSafety'],json.dumps(v['headlineSafety'])] for k,v in validation.get('observer',{}).items()])
 para('Waterbfs: '+json.dumps(validation.get('waterbfs'))+'. Runtime + KNOWLEDGE bằng byte base='+str(validation.get('runtimeEqualsBase'))+'; changedFiles chỉ trong allowlist='+str(validation.get('allowedFilesOnly'))+'.')
else:para('Validation đang chạy; không công bố số 0 thay cho phép đo thiếu.')
verification=read(D/'source-verification.json',{});para('Nguồn đóng gói: '+json.dumps(verification)+'. Archives ở sources/base-repro.zip và sources/e2b-p1.zip; patch + revert trong e2b/commits.patch.gz; không có kept piece để export vào pieces/.')
para('Không có node_modules được cung cấp và không cài gói. Whole-suite giữ nguyên các lỗi thiếu dependency/history/môi trường trong raw; không tạo exception list để bỏ tên lỗi mới. Strict suite không có lỗi. Waterbfs là kiểm CPU chức năng, không phải đo GPU.')
para('Safety invariant unit/3 seeds × 2 tiers × 5 centres: KHÔNG CHẠY vì không kept piece. Observer safety 0 không thay thế admission invariant. CPU T1/T2 theo area, 4+4 quiet pairs: KHÔNG CHẠY sau probe fail. Full 54/36 candidate matrix: KHÔNG CHẠY; các dòng candidate — giữ nguyên là thiếu. Không chạy Chrome/GPU; host phụ trách diag/tour.')

para('## Still open')
para('- Ref 42: E3.\n- Walker signal windows/replan: E1aF/E1b.\n- P0-3: chưa sửa; P1 bị loại do flow gate. Cần giữ false-hold giảm mà không tạo thêm queue downstream.\n- Owner hold: S4/chuỗi blocker vẫn mở; không giữ sửa owner trong lượt này.')
para('STATUS: '+a.status)
(ROOT/'docs/E2b_REPORT.md').write_text('\n'.join(lines)+'\n')
with gzip.open(D/'diagnosis.json.gz','wt') as f:json.dump({'census':c,'attribution':attrs,'stalls':stalls,'sourceFiles':list(inputs)},f)
with gzip.open(D/'report-inputs.json.gz','wt') as f:json.dump(inputs,f)
print(json.dumps({'attributionRows':len(attrs),'stallCells':len(stalls),'reportLines':len(lines),'inputs':len(inputs)}))
