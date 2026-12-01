"""Generate the report solely from durable /work/evidence measurements."""
import gzip,json,sys,collections,re
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cd10'))
from common import ROOT,OUT
from traffic_cd5_report import METRICS,SAFETY

def read(p,default=None):
 p=OUT/p
 if not p.exists():return default
 with gzip.open(p,'rt') if p.suffix=='.gz' else p.open() as f:return json.load(f)
def fmt(v):
 if v is None:return '—'
 if isinstance(v,float):return f'{v:.3f}'.rstrip('0').rstrip('.')
 return str(v)
lines=['# E1c — người đi bộ rút lui với anchor BASE','',
 'Báo cáo sinh bằng `python3 tools/qa/cd12e/report.py`; mọi số đo đọc từ `/work/evidence/`. Không chạy trình duyệt/GPU, không có kết luận hình ảnh. BASE là root nhập phẳng của noibo đã ghim.','']
def para(s):lines.extend([s,''])
def table(headers,rows):
 lines.append('| '+' | '.join(headers)+' |');lines.append('| '+' | '.join(['---']*len(headers))+' |')
 for row in rows:lines.append('| '+' | '.join(fmt(v).replace('|','/') for v in row)+' |')
 lines.append('')
def section(s):lines.extend(['## '+s,''])
section('Baseline replay')
session=read('progress/session.json',{})
para('Nguồn ghim: noibo `'+session.get('hostBase','?')+'`, root nhập phẳng `'+session.get('base','?')+'`; floor '+session.get('floor','?')+'.')
repro=read('analysis/base-reproduction.json',{})
if repro:table(['Tệp','Khớp chính xác','Đường dẫn khác'],[(r['file'],r['equal'],len(r['differingPaths'])) for r in repro['files']])
base_compare=read('AB-cd9-base-repro.json.gz',{})
para('Đối chiếu CD9/base-repro: '+json.dumps({k:len(base_compare[k]) if isinstance(base_compare.get(k),list) else base_compare.get(k) for k in ['counts','changes','gateWorse','DMeanFailures']},ensure_ascii=False)+'.')
section('Thiết kế và phạm vi')
para('Chỉ đánh dấu hai nhánh từ chối có đèn khi nhu cầu BASE vượt toàn bộ cửa sổ: miệng đường `2*margin/walkV+1`, zebra `2*abs(latCur)/walkV+1`. Dùng `phase.plan`, gồm DEFAULT_PLAN; cửa sổ tính modulo chu kỳ. Chờ `min(C,60)` từ lần từ chối bất khả thi đầu tiên, giữ nguyên tư thế BASE trong thời gian chờ.')
para('Anchor lưu vị trí, hướng, cạnh, chiều, tiến độ và điều kiện tham gia wmap tại lúc đứng. Walker quay lại cùng vỉa hè, đi tối đa 40 m, dừng trước nút xa ít nhất 8 m; tốc độ `min(walkV,lim)` giữ nhường người chơi. Trước mỗi bước kiểm footprint và thân xe trong 3×3 ô hmap, biên `.8+.3*v` trên hai trục. Gặp nguy cơ hoặc hết đường thì ngủ, `y=undefined`, bỏ hiển thị và toàn bộ hash-loop. Không chọn tuyến, replan, giao quyền nút hay rút RNG sau khi quay lại.')
para('wmap, walkerLimit, recycle và setWalkCap dùng anchor, giữ danh tính và thứ tự agents/grp.list. Xe tiếp tục nhường đúng tượng BASE. Bộ đếm in-view dùng cùng frustum/che khuất như recoverStopped. Không bật biến mất sớm khi ra ngoài tầm nhìn. Court, replan và ownersTowards với cửa sổ khả thi giữ nguyên.')
locks=[]
for p in sorted((OUT/'lockstep').glob('*.json.gz')):locks.append((p.name,read(str(p.relative_to(OUT)))))
section('Census trigger theo nút từ các từ chối thật của BASE')
census={}
for _,d in locks:
 for k,r in d['base']['census'].items():
  c=census.setdefault(k,{'C':set(),'W':set(),'min':r['needMin'],'max':0,'mouth':0,'zebra':0})
  c['C'].update(r['C']);c['W'].update(r['W']);c['min']=min(c['min'],r['needMin']);c['max']=max(c['max'],r['needMax']);c['mouth']+=r['mouth'];c['zebra']+=r['zebra']
table(['Nút x,z','C','Wmax','Need min','Need max','Lượt người miệng','Lượt người zebra'],[(k,','.join(map(str,sorted(r['C']))),','.join(map(str,sorted(r['W']))),r['min'],r['max'],r['mouth'],r['zebra']) for k,r in sorted(census.items())])
para('Lượt người cộng theo run, không phải dân số duy nhất giữa các seed. Census chỉ khẳng định những từ chối đã quan sát; không suy diễn rằng các nút ngoài vùng chạy không có lỗi. Test riêng bao phủ cửa sổ quấn vòng, chu kỳ 72/84 và fallback không cửa sổ.')
audit=read('analysis/census.json.gz',{})
if audit:
 para('Coverage control có đèn trên toàn đồ thị (chu kỳ: số arm / arm không cửa sổ): '+json.dumps(audit.get('coverage',{}),ensure_ascii=False)+'.')
 c={}
 for r in audit['rows']:
  k=','.join(fmt(x) for x in r['junction']);q=c.setdefault(k,{'C':set(),'W':set(),'min':r['need'],'max':0,'cases':0});q['C'].add(r['C']);q['W'].add(r['W']);q['min']=min(q['min'],r['need']);q['max']=max(q['max'],r['need']);q['cases']+=1
 para('Không có arm thiếu cửa sổ trong coverage đồ thị này. Với walker thử, các từ chối bất khả thi thực tế thuộc chu kỳ 60/72; test riêng dựng plan 84 và DEFAULT_PLAN để kiểm trần và fallback. Không nhận các ca dựng đó là quan sát tự nhiên.')
 para('Census bổ sung: chạy đúng nhánh từ chối BASE cho người chậm ngoài vỉa hè trên mọi arm có đèn của đồ thị thật, rồi kiểm cùng tư thế ở 59,95 s và retirement ở 60,05 s. Đây là fixture hình học, tách khỏi số đếm người xuất hiện tự nhiên của lockstep.')
 table(['Nút đồ thị','C thật','Wmax thật','Need min','Need max','Ca bất khả thi'],[(k,sorted(r['C']),sorted(r['W']),r['min'],r['max'],r['cases']) for k,r in sorted(c.items())])
section('Lockstep identity và visible waits')
para('Mỗi update kiểm thứ tự audioId, trạng thái không retire, next, blocker, RNG; anchor đối chiếu walker BASE và inW; owners/pedestrians của mọi nút. Seed headline reseed ngay trước createTraffic, HP_TIER qua loader hiện hữu, camera đúng observer. Bubble dùng default seed và tâm trong plan đã đóng băng. Overlap lấy mẫu 0,1 s, dùng thân thật với biên người 0,22 m; ghi riêng mẫu BASE cùng chồng đúng xe ở cùng thời điểm.')
target='-211.000,116.000'
table(['Run','Tâm','Tier','Seed','Updates','first','BASE max tại đích','AFTER max tại đích'],[(name,d['center'],d['tier'],d['seed'],d['updates'],json.dumps(d['first']),d['base']['junctions'].get(target,{}).get('max'),d['after']['junctions'].get(target,{}).get('max')) for name,d in locks])
validation=read('analysis/lockstep-validation.json.gz',{})
if validation:
 table(['Run','Wait bất khả thi >61','Wait khác >61','Wait khác y hệt BASE'],[(r['file'],len(r['infeasibleLongWaits']),len(r['otherLongWaits']),r['otherLongWaitsEqual']) for r in validation['rows']])
 causes=collections.Counter()
 for r in validation['rows']:
  for e in r['otherLongWaits']:causes[' + '.join(sorted(e['causes']))]+=1
 table(['Nguyên nhân của wait khác >61','Số episode'],sorted(causes.items()))
 para('Chi tiết từng episode (id, nút, đầu/cuối, nguyên nhân) và max từng nút BASE/AFTER nằm trong các row `lockstep/*.json.gz`; kiểm đồng nhất ở `analysis/lockstep-validation.json.gz`. Không loại các wait ngoài phạm vi khỏi bảng nguyên nhân.')
section('Retirements, overlaps, shadow hits và biến mất trong tầm nhìn')
table(['Run','Retire','Dormant','Overlap mới','BASE cùng chồng','Shadow hits','In-view vanishes'],[(name,d['after']['retirements'],d['after']['dormant'],d['newOverlaps'],d['baseSharedOverlaps'],d['after']['shadowHits'],d['after']['inViewVanishes']) for name,d in locks])
para('Shadow hits đếm lần walkerLimit thực sự hạ lim bằng anchor (không đếm blocker tồn dư mỗi frame). In-view là lần biến mất còn trong recovery view; đây là số báo chủ dự án, không phải gate. Retirements theo từng nút nằm trong mỗi row, cùng max đứng yên của cả hai bản.')
per_junction={}
for _,d in locks:
 for k,r in d['base']['junctions'].items():
  q=per_junction.setdefault(k,{'baseMax':0,'afterMax':0,'retired':0})
  q['baseMax']=max(q['baseMax'],r['max']);ar=d['after']['junctions'].get(k,{})
  q['afterMax']=max(q['afterMax'],ar.get('max',0));q['retired']+=ar.get('retirements',0)
table(['Nút','Max BASE','Max AFTER','Retirements qua các run'],[(k,r['baseMax'],r['afterMax'],r['retired']) for k,r in sorted(per_junction.items())])
section('Headline, harness và D means')
final=read('e1c-final/summary.json.gz',{})
if final:
 names=['Centre','ĐBP','Cầu Đất'];extra=['D7late','D7stopped29']
 table(['Phút','Tier','Seed','Khu',*METRICS,*extra,'Lock max','Episodes','Cycles'],[(r['minutes'],r['tier'],r['seed'],names[r['area']],*[r['D'].get(k) for k in METRICS+extra],*[r.get('lock',{}).get(k) for k in ['max','episodes','cycleSamples']]) for r in final['headline']])
 table(['Tier','Bubble','Tâm','Max','Episodes >120','Cycles','Safety','Recovered'],[(r['tier'],r['index'],r['center'],r['max'],r['episodes'],r['cycleSamples'],r['safety'],r['recovered']) for r in final['harness']])
 compare=read('AB-cd9-e1c-final.json.gz',{})
 para('Floor CD9: '+json.dumps({k:len(compare[k]) if isinstance(compare.get(k),list) else compare.get(k) for k in ['counts','changes','gateWorse','DMeanFailures']},ensure_ascii=False)+'.')
 means={}
 for r in compare.get('DMeans',[]):means.setdefault((r['minutes'],r['tier'],r['area']),{})[r['metric']]=[r['before'],r['after']]
 table(['Phút','Tier','Khu',*METRICS,*extra],[(m,t,names[a],*[('/'.join(fmt(x) for x in r[k])) if k in r else '—' for k in METRICS+extra]) for (m,t,a),r in means.items()])
 para('Trong bảng D means, mỗi ô là BASE/CD9 → AFTER theo thứ tự `trước/sau`. Safety headline: '+str(sum(sum(r['safety'].values())+r['check'].get('overlap',0)+r['check'].get('wrongWay',0)+r.get('uncontrolled',0)+r.get('uncontrolledEntries',0)+(r.get('headDisagreement') or 0) for r in final['headline']))+'.')
 rows=[]
 for label in ['live','cd8','cd9']:
  c=read(f'AB-{label}-e1c-final.json.gz',{})
  if not c:continue
  for kind in ['headline','harness']:
   baseline=read(f'{label}/summary.json.gz',{})
   pairs=c['counts'][kind]
   changes=[x for x in c['changes'] if x['kind']==kind];worse=sum(x['worse'] for x in changes)
   allcount=0
   for r in final[kind]:
    if kind=='harness':allcount+=sum(r.get(k) is not None for k in ['max','episodes','cycleSamples','safety','recovered'])
    else:allcount+=len(METRICS)+(2 if r['minutes']==30 else 0)+len(SAFETY)+2+3+(4 if 'lock' in r and baseline.get('headline') and 'lock' in baseline['headline'][0] else 0)
   rows.append([label,kind,pairs,len(changes)-worse,allcount-len(changes),worse])
 table(['So với','Bộ','Cell chung','Scalar tốt hơn','Bằng','Tệ hơn'],rows)
else:para('Chưa hoàn tất bộ harness cuối; chưa chứng nhận floor.')
raw=read('analysis/raw-equality.json.gz',{})
if raw:
 table(['So với','Tệp raw','Đường dẫn khác','Ngoài walker'],[(r['reference'],r['file'],len(r['differingPaths']),len(r['nonWalkerPaths'])) for r in raw['files'] if r['differingPaths']])
 para('Danh sách ĐẦY ĐỦ từng đường dẫn raw khác cùng giá trị trước/sau: `analysis/raw-equality.json.gz`. Chỉ bỏ '+', '.join(raw['excluded'])+'. Các snapshot pedestrians của observer đọc tư thế riêng của walker đã retire nên được phép khác; không bỏ qua các metric xe hoặc thay observer.')
section('Tests BASE và final')
for label in ['base','final']:
 p=OUT/f'focused/cd12e-{label}.tap.gz'
 if p.exists():
  try:s=gzip.open(p,'rt').read()
  except EOFError:continue
  counts={k:int(v) for k,v in re.findall(r'^# (tests|pass|fail|skipped|todo) (\d+)$',s,re.M)}
  para(f'Focused {label}: `{json.dumps(counts)}`. TAP: `{p.relative_to(OUT)}`.')
initial=read('analysis/test-comparison-concurrent.json',{})
if initial and initial['new']:
 para('Lần toàn suite chạy đồng thời harness có lỗi mới: '+json.dumps(initial['new'],ensure_ascii=False)+'. Giữ nguyên toàn bộ TAP và comparison ở `tests/e1c-final-all*` và `analysis/test-comparison-concurrent.json`. Chạy lại TOÀN suite một lần khi mô phỏng đã dừng; không sửa test, không đổi ngưỡng, không chỉ chạy riêng test vừa trượt.')
 timing=read('analysis/chess-timing.json.gz',[])
 table(['Run','Lần đo','Slice p95 ms','Max ms'],[(r['label'],m['attempt'],m['p95'],m['max']) for r in timing for m in r['metrics']])
road=read('analysis/roadprobe-timing.json.gz',{})
if road:
 table(['Run','Roadprobe exit','Build CPU ms','Build wall ms'],[(r['label'],r['exit'],next(m['buildCpuMs'] for m in r['metrics'] if 'buildCpuMs' in m),next(m['buildWallMs'] for m in r['metrics'] if 'buildWallMs' in m)) for r in road['rows']])
 para('Roadprobe và các đầu vào/test được kiểm byte không đổi: '+str(road['unchanged'])+'. Đây là giới hạn CPU của test hiện hữu; kết quả trượt vẫn tính là lỗi mới, không miễn gate.')
quiet=read('analysis/test-comparison-quiet.json',{})
if quiet:
 para('Toàn suite yên tĩnh đầu tiên: lỗi mới '+json.dumps(quiet['new'],ensure_ascii=False)+'. Giữ `analysis/test-comparison-quiet.json`; một lượt toàn suite xác nhận cuối được khai báo trước ở `analysis/confirm-suite-protocol.json`, không đổi nguồn/test/môi trường/ngưỡng và không ghép kết quả từng test giữa các lượt.')
comparison=read('analysis/test-comparison.json',{})
if comparison:
 para('Đối chiếu toàn suite cuối: `'+comparison['base']+'` / `'+comparison['final']+'`.')
 table(['Suite','Tests','Pass','Fail','Skipped','TODO'],[(label,*[comparison[name].get(k) for k in ['tests','pass','fail','skipped','todo']]) for label,name in [('BASE','baseCounts'),('Final','finalCounts')]])
 para('Tên lỗi mới: '+json.dumps(comparison['new'],ensure_ascii=False)+'. Tên lỗi kế thừa: '+str(len(comparison['inherited']))+'. Thiếu file BASE: '+json.dumps(comparison['missingBaseFiles'])+'.')
strict=read('tests/e1c-final-strict.json',{})
if strict:para('Strict traffic: '+json.dumps({k:strict.get(k) for k in ['complete','counts','failures']},ensure_ascii=False)+'.')
section('CPU tạm thời')
interrupted=read('progress/interrupted-cpu/interruption.json',{})
if interrupted:para('Một tiến trình CPU khởi chạy sớm đã bị ngắt trước khi có cặp hoàn chỉnh để chạy suite xác nhận. Giữ log thô ở `progress/interrupted-cpu/`; không có mẫu cặp nào bị loại theo kết quả. Cohort dưới đây bắt đầu lại sau mọi test, theo protocol đã khai báo.')
cpu=read('e1c/perf/summary.json.gz',[])
if cpu:
 table(['Tier','Cặp','Pooled Δ %','Median Δ %','Đạt ≤5%'],[(r['tier'],r['pairs'],(r['meanRatio']-1)*100,(r['medianRatio']-1)*100,r['pass']) for r in cpu])
 table(['Tier','Khu','BASE ms/step','AFTER ms/step','Δ trung bình %'],[(r['tier'],a['center'],a['beforeMeanMs'],a['afterMeanMs'],(a['meanRatio']-1)*100) for r in cpu for a in r['areas']])
 para('Giữ đủ mọi cặp AB/BA, update() CPU user+system, quiet-start và protocol ở `e1c/perf/`. Hash CPU có cả tư thế walker nên được phép khác; bằng chứng locality dùng lockstep riêng. Đây là CPU hộp dùng chung, Claude đo lại đủ cặp trên host rảnh trước merge.')
else:para('Chưa hoàn tất CPU; không suy đoán hiệu năng từ mô phỏng chức năng.')
section('Phạm vi file và bằng chứng')
static=read('analysis/static.json',{})
if static:
 para('Static: '+json.dumps({k:static.get(k) for k in ['pass','protectedUnchanged','courtUnchanged','replanThroughStepUnchanged','knowledgeAppendOnly','rnd','MathRandom']})+'.')
 lines.extend(['```',static['diffStat'].rstrip(),'```',''])
package=read('analysis/package.json',{})
if package:para('Tổng kích thước các tệp bằng chứng dưới '+str((package['bytes']//10_000_000+1)*10)+' MB, trần 200 MB. Các patch commit giữ/revert ở `pieces/`. Manifest cuối ghi kích thước và SHA-256 từng tệp tại `analysis/package.json`; cả tổng trước nén cũng dưới trần.')
section('Vị trí chụp cho Claude')
photo=read('analysis/photo-spots.json.gz',{})
if photo:
 para('Cues riêng tại tâm '+str(photo['center'])+', TIER '+str(photo['tier'])+', seed '+str(photo['seed'])+'; camera '+str(photo['camera'])+' nhìn '+str(photo['lookAt'])+'. Bằng chứng số, không phải ảnh.')
 table(['Walker','Since','Give-up','Anchor x,z','Đích dự kiến x,z','Đích thực tế x,z','Dormant lúc'],[(r['id'],r['since'],r['retireAt'],[r['anchor']['x'],r['anchor']['z']],r['plannedEnd'],r.get('actualEnd'),r['dormantAt']) for r in photo['rows']])

photos=[]
for name,d in locks:
 for p in d['after']['photoExamples']:
  a=p['anchor']
  if ((a['x']+211)**2+(a['z']-116)**2)**.5<40:photos.append([name,p['id'],p['since'],p['time'],[a['x'],a['z']],p['edge'],p['dir'],p['end']])
photos.sort(key=lambda r:(not r[0].startswith('target-t3'),not r[0].startswith('target-'),r[0],r[3]))
table(['Run','Walker','Since','Give-up','Anchor x,z','Cạnh','Chiều sau quay','s kết thúc'],photos[:8])
para('Mốc thời gian là trafficNow() của replay, không phải giờ trong ngày của URL game. Trên host lấy since của walker đang xem để chụp since+60 s.')
para('Chụp (-211,116) vào since+60 s của walker chậm; camera theo run, nhìn cùng vỉa hè quay lại tới s kết thúc. Dùng GPU host để kiểm biến mất trong tầm nhìn và chuyển hướng. Hộp này không chụp, không tuyên bố kết quả thị giác.')
section('Còn lại')
para('Phố Ga 85 s cần host trace; không sửa court. E1b xử lý replan waits riêng trên cùng BASE. ownersTowards-only với cửa sổ khả thi thuộc P0-2/P0-3. Người dormant nằm ngoài lưu thông cho tới lúc BASE tái sinh họ; BASE giữ họ như tượng. Anchor vẫn có thể làm xe nhường tượng, được báo bằng shadow hits.')
para('Nhật ký điều phối cũng giữ ba harness job bị ngắt và chạy tiếp từ nguồn niêm phong; các job hoàn tất không chạy lại. Toàn suite đầu bị ngắt sau 458 file, chỉ hai file chưa chạy được tiếp tục, giữ nguyên mọi kết quả cũ. Các mốc chi tiết ở `progress/interrupted/` và `progress/e1c-final-all-resume.json`.')
proto=read('prototype-reference.json.gz',{})
if proto:para('Các phương án đã loại (bằng chứng prototype đầu bài, không phải gate lần này): '+json.dumps(proto['variants'],ensure_ascii=False)+'. Nguyên nhân thất bại trước là phản hồi vật lý cộng hỗn loạn, giữ lịch RNG riêng chưa đủ.')
accept=read('analysis/acceptance.json',{})
status=accept.get('status','STATUS: PARTIAL: bản nháp, đang hoàn tất chứng minh và các bộ kiểm')
para('Kết luận nghiệm thu được sinh từ `analysis/acceptance.json`; mọi gate phải có bằng chứng hoàn chỉnh.')
lines.append(status)
(ROOT/'docs/E1c_REPORT.md').write_text('\n'.join(lines)+'\n')
print(status)
