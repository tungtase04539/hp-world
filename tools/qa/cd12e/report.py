"""All reported measurements are derived exclusively from /work/evidence."""
import gzip,json,statistics,collections,re
from pathlib import Path
E=Path('/work/evidence');ROOT=Path(__file__).resolve().parents[3]
def read(rel):
 p=E/rel
 with gzip.open(p,'rt') if p.suffix=='.gz' else p.open() as f:return json.load(f)
def fmt(x):
 if isinstance(x,float):return f'{x:.3f}'.rstrip('0').rstrip('.')
 return str(x)
def table(headers,rows):return '\n'.join(['| '+' | '.join(headers)+' |','|'+'|'.join(['---']*len(headers))+'|']+['| '+' | '.join(fmt(c).replace('|','/') for c in row)+' |' for row in rows])
plan=read('lockstep/plan.json');locks=[read('lockstep/'+r['name']+'.json.gz') for r in plan]
floor=read('AB-cd9-e1c-final.json.gz');raw=read('analysis/raw-comparison.json.gz');static=read('analysis/static.json');test=read('analysis/test-comparison.json');focused=read('focused/summary.json');strict=read('tests/e1c-final-strict.json');cpu=read('e1c/perf/summary.json.gz');final=read('e1c-final/summary.json.gz');base=read('cd9/summary.json.gz');replay=read('analysis/base-reproduction.json');enumerated=read('analysis/census-enumerated.json.gz');firstSuite=read('suite-first-attempt/analysis/test-comparison.json');reference=read('reference.json')
checks={
 'baseline':replay['pass'],
 'focused':focused[0]['counts']['fail']>0 and focused[1]['counts']['fail']==0,
 'lockstep':len(locks)==len(plan) and all(r['first'] is None and r['frames']==r['seconds']*20 for r in locks),
 'waits':all(r['final']['visibleMaxAtTarget']<=61 and r['infeasibleLongWaits']==0 and r['otherLongWaitsIdentical'] for r in locks),
 'overlaps':all(r['newOverlaps']==0 for r in locks),
 'floor':floor['counts']=={'harness':54,'headline':36} and not floor['changes'] and not floor['gateWorse'] and not floor['DMeanFailures'] and raw['pass'],
 'suites':test['pass'] and strict['complete'] and strict['counts']['fail']==0,
 'cpu':len(cpu)==2 and all(r['pairs']==2 and r['pass'] for r in cpu),
 'files':static['pass'],
 'size':sum(p.stat().st_size for p in E.rglob('*') if p.is_file())<200*1024**2}
verdict='STATUS: GO' if all(checks.values()) else 'STATUS: NO-GO: '+', '.join(k for k,v in checks.items() if not v)
(E/'analysis/acceptance.json').write_text(json.dumps({'checks':checks,'verdict':verdict},indent=1))
lines=['# E1c — Traffic P0-1, Attempt B (2026-11-05)', '',
'Đã bỏ tượng đứng do cửa sổ đèn bất khả thi bằng pose đi lui riêng và anchor giữ mô phỏng BASE. Kết quả do `tools/qa/cd12e/report.py` đọc từ `/work/evidence/`; không có đo ảnh/GPU trong hộp. Runtime chỉ sửa `js/traffic.js`, không đụng replan E1b hoặc court.',
'', '## Baseline replay', '',
'BASE là root commit '+static['base']+' (bản nhập phẳng của noibo ghim 2d566f62). Replay đối chiếu chính xác với raw CD9, loại đúng provenance/thời gian như `reproduce.py`:', '',
 table(['Raw','Khớp','Số path khác'],[[r['file'],r['equal'],len(r['differingPaths'])] for r in replay['files']]),'',
'`analyze.py baselines` và `compare cd9 base-repro` đã chạy. Snapshot `base-repro` và `e1c-final` được xuất thành `sources/*.json.gz` (manifest + nội dung từng file) để host tái dựng và đo; raw cuối đủ '+str(read('e1c-final/full-complete.json')['jobs'])+' job, không có job lỗi. Bằng chứng nguồn: source manifests, source.patch.gz và SHA trong từng row lockstep. Mốc tiến độ thực tế muộn hơn checkpoint ban đầu; không bỏ gate để bù thời gian.',
'', '## Trigger census trên BASE', '',
'Bảng dưới gọi chính `stepCrossing` của BASE trên graph thật, với walker chậm ngoài vỉa hè (`walkV=1.1`, `lat01=.75`), từng phía của mỗi arm. Chỉ ghi lần từ chối thực tế có `need > W`. Đây là census hình học, không phải phân bố xuất hiện tự nhiên. Cột “tự nhiên” là số walker/junction/mode được quan sát trong các lượt lockstep (cộng giữa các lượt, không coi audioId giữa các lượt là cùng người).', '']
groups={}
for r in enumerated['records']:
 k=(tuple(round(v,3) for v in r['junction']),r['C'],r['W'],r['mouth']);g=groups.setdefault(k,[]);g.append(r)
censusRows=[]
for (xy,C,W,mouth),rs in sorted(groups.items()):
 nat=sum(len(c['ids']) for l in locks for c in l['baseline']['census'] if tuple(map(float,c['junction'].split(',')))==xy and c['C']==C and c['W']==W and c['mouth']==mouth)
 censusRows.append([str(xy),C,W,'miệng' if mouth else 'zebra',min(r['need'] for r in rs),max(r['need'] for r in rs),len(rs),nat])
lines += [table(['Junction','C','W','Nhánh','need min','need max','Ca hình học','Tự nhiên'],censusRows),'',
'Census có các miệng compound ngoài bảng ước tính của đặc tả. Không gặp signal dùng DEFAULT_PLAN hoặc refusal C=84 trong census graph này; test riêng kiểm DEFAULT_PLAN (raw plan không hợp lệ) và cap cả C=72/C=84. Không diễn giải trường hợp không xuất hiện thành bằng chứng mô phỏng tự nhiên. Chi tiết từng arm/OSM/side: `analysis/census-enumerated.json.gz`; refusal tự nhiên và C/W/need nằm trong từng row `lockstep/*.json.gz`.',
'', '## Thiết kế', '',
'Chỉ kích hoạt tại hai nhánh `!clear` có đèn: `need = 2*margin/walkV+1` cho miệng, `duration+1` cho zebra; W tính modulo C từ cửa sổ của chính `phase.plan` do signalState trả về. Không cửa sổ thì W=0. Người đứng nguyên pose, v=0 tới khi tuổi từ lần từ chối đầu đạt `min(C,60)`.', '',
'Một trường predeclared `retire` chứa anchor `{x,z,h,e,dir,s,inW}`. Hash wmap giữ vị trí/thứ tự anchor, walkerLimit đọc anchor và v=0, tái sinh và sort walkCap cũng dùng anchor. Các agent còn lại nhận cùng phản hồi vật lý và cùng RNG. Giữ lịch RNG đơn thuần trước đây không đủ: xe đã phanh khi người được thả đi; anchor ngăn chính phản hồi đó.', '',
'Pose riêng quay lại trên cùng vỉa hè, đi không quá '+str(reference['exitDistance'])+' m và dừng trước đầu xa '+str(reference['farMargin'])+' m; tốc độ `min(walkV,a.lim)` giữ nhường người chơi. Mỗi bước kiểm footprint và thân xe ở lưới hmap lân cận với biên `.8+.3*b.v` ở cả hai trục. Gặp nguy cơ hoặc hết đoạn thì dormant: v=0, y=undefined; bỏ vòng vẽ và hash body để tránh audio vô hình/chooseNext. Không bật tùy chọn ẩn sớm ngoài view; `retire.inView` ghi sự kiện ẩn bằng cùng phép thử recovery view.', '',
'Không có private RNG, tuyến mới, crossing mới hoặc sửa junctionControl.state. Walker dormant chiếm suất tới khi BASE sẽ recycle nó. Số tham khảo prototype đã bị loại (không dùng nghiệm thu lượt này): '+json.dumps(reference['prototype'])+'.',
'', '## Lockstep identity và thời gian đứng thấy được', '',
'Các lượt dùng HP_TIER giống harness; Centre seed 1–3 dùng bản traffic tạm nối hàm reseed rồi gọi trước createTraffic, camera (CX,8.5,CZ+12) nhìn (CX,4,CZ); bubble dùng default seed và tâm từ plan đóng băng. Người chơi y=100. Mỗi update kiểm thứ tự audioId, các trường chuyển động/lim/holdReason/next/blocker của mọi agent chưa retired, anchor so với BASE, RNG và owners/pedestrians tại mọi nút. Hai lượt đầu là target T3 và Centre T3 s1, đều đạt rồi mới mở phần còn lại.', '',
 table(['Lượt','Tâm','TIER','Seed','Giây','first','BASE max tại đích','Final max tại đích','Retired','Overlap mới/chung','Shadow hits','Ẩn trong view'],[[p['name'],r['center'],r['tier'],r['seed'],r['seconds'],'null' if r['first'] is None else r['first'],r['baseline']['visibleMaxAtTarget'],r['final']['visibleMaxAtTarget'],r['final']['retired'],f"{r['newOverlaps']}/{r['sharedOverlaps']}",r['shadowHits'],r['final']['inViewVanishes']] for p,r in zip(plan,locks)]),'',
'Max=0 ở đích nghĩa là không quan sát thấy standstill ở vùng đó, không phải khẳng định có walker đã chờ. “Visible” ở đây loại dormant, không cắt theo frustum, nên bao gồm cả người ngoài góc nhìn camera. Identity đo mỗi 0.05 s; body overlap lấy mẫu 0.1 s giống prototype. Shadow hits là số mẫu vehicle có kinematicBlocker là anchor; bằng BASE nhường tượng, chỉ báo cáo. Một overlap BASE-shared được đếm riêng, không cộng vào gate mới.',
'', '## Retirements, thời gian đứng theo junction và các chờ khác', '']
agg={}
for r in locks:
 for k,n in r['final']['retirements'].items():
  d=agg.setdefault(k,{'n':0,'before':0,'after':0});d['n']+=n
 for k,d in agg.items():
  d['before']=max(d['before'],r['baseline']['visibleMaxPerJunction'].get(k,0));d['after']=max(d['after'],r['final']['visibleMaxPerJunction'].get(k,0))
# Recompute maxima after all junction keys are known.
for k,d in agg.items():
 d['before']=max(r['baseline']['visibleMaxPerJunction'].get(k,0) for r in locks);d['after']=max(r['final']['visibleMaxPerJunction'].get(k,0) for r in locks)
lines += [table(['Junction','Retirements cộng các lượt','BASE max','Final max'],[[k,d['n'],d['before'],d['after']] for k,d in sorted(agg.items())]),'']
causes=collections.defaultdict(list)
for r in locks:
 for w in r['final']['longWaits']:causes[' + '.join(sorted(w['causes']))].append(w['seconds'])
lines += [table(['Nhóm nguyên nhân chờ >61s còn lại','Episodes cộng các lượt','Max giây'],[[k,len(v),max(v)] for k,v in sorted(causes.items())]),'',
'Mọi episode dài còn lại khớp BASE theo id, junction, start/end, độ dài và toàn histogram nguyên nhân; không có wait bất khả thi dài quá gate. Các row raw giữ từng episode để kiểm lại; chúng không phải dump trạng thái mỗi tick. Bảng max junction có thể gồm chờ khả thi khác loại, không gộp chúng thành trigger E1c.',
'', '## Floor: headline, harness và D means', '',
'CD9: '+str(len(floor['changes']))+' changed scalars; '+str(len(floor['gateWorse']))+' gateWorse; '+str(len(floor['DMeanFailures']))+' DMeanFailures. Safety vehicle bằng không. Cùng một cột số dưới đây dùng cho CD9 và final vì mọi scalar bằng nhau.', '',
'### Headline — '+str(len(final['headline']))+' cells', '',
 table(['Phút/TIER/seed/area','Max đứng','Episodes >120','Cycles','D (CD9 = final)'],[[f"{r['minutes']}/{r['tier']}/{r['seed']}/{r['area']}",r['lock']['max'],r['lock']['episodes'],r['lock']['cycleSamples'],'; '.join(k+'='+fmt(v) for k,v in r['D'].items())] for r in final['headline']]),'',
'### Harness — '+str(len(final['harness']))+' cells','',
 table(['TIER/bubble','Tâm','Max đứng','Episodes >120','Cycles','Safety','Recovered'],[[f"{r['tier']}/b{r['index']}",r['center'],r['max'],r['episodes'],r['cycleSamples'],r['safety'],r['recovered']] for r in final['harness']]),'',
'### D means trên đủ ba seed','']
dmeans=collections.defaultdict(list)
for r in floor['DMeans']:dmeans[(r['minutes'],r['tier'],r['area'])].append(r)
lines += [table(['Phút/TIER/area','D mean CD9 = final','Gate'],[['/'.join(map(str,k)),'; '.join(r['metric']+'='+fmt(r['after']) for r in rs),all(r['passGate'] for r in rs)] for k,rs in sorted(dmeans.items())]),'',
'### Better/equal/worse so với live, CD8, CD9','',
'Đếm scalar theo đúng tập trường của comparator, hướng tốt của D6/D7late là tăng; các trường còn lại giảm. Gate hồi quy của lượt này ghim ở CD9; các ô kém live là tồn tại kế thừa.', '']
countRows=[]
for label in ['live','cd8','cd9']:
 cmp=read(f'AB-{label}-e1c-final.json.gz');old=read(label+'/summary.json.gz')
 for kind in ['headline','harness']:
  key=lambda r:(r['tier'],r['index']) if kind=='harness' else (r['minutes'],r['tier'],r['seed'],r['area'])
  before={key(r):r for r in old[kind]};total=0
  for r in final[kind]:
   if key(r) not in before:continue
   o=before[key(r)]
   if kind=='harness':total+=sum(o.get(m) is not None and r.get(m) is not None for m in ['max','episodes','cycleSamples','safety','recovered'])
   else:total+=len(r['D'])+len(r['safety'])+2+3+(4 if 'lock' in o and 'lock' in r else 0)
  changes=[r for r in cmp['changes'] if r['kind']==kind];worse=sum(r['worse'] for r in changes);better=len(changes)-worse
  countRows.append([label,kind,better,total-len(changes),worse,len([r for r in cmp['gateWorse'] if r['kind']==kind])])
lines += [table(['Mốc','Nhóm','Better','Equal','Worse','Gate worse lịch sử'],countRows),'',
'### Raw equality','',
'Đối chiếu '+str(len(raw['files']))+' file (job chính và sidecar diagnostic, gồm đối chứng base-repro), '+str(raw['differences'])+' path khác, '+str(raw['nonWalkerDifferences'])+' path ngoài walker. Chỉ loại '+', '.join(raw['exclusions'])+'. Mọi path khác thuộc `junctionDetail.snapshots[].pedestrians[]`: walker đã quay lại/ẩn nên x,z,s,dir,side,next,v,lat có thể khác; chúng vẫn là agent trong snapshot chẩn đoán dù NPC4 không vẽ. `analysis/raw-differences.jsonl.gz` liệt kê **mọi path với before/after**, không chỉ vài ví dụ. `analysis/raw-comparison.json.gz` chứa từng job/file và SHA.', '']
prefix=collections.Counter()
for r in raw['files']:
 for k,n in r['paths'].items():prefix[k]+=n
lines += [table(['Path chuẩn hoá chỉ số','Số khác'],sorted(prefix.items())),
'', '## Tests BASE so với final', '',
 table(['Bộ','Tests','Pass','Fail','Skip','TODO'],[[label,*[r['counts'].get(k,0) for k in ['tests','pass','fail','skipped','todo']]] for label,r in [('focused BASE',focused[0]),('focused final',focused[1]),('whole BASE',read('tests/e1c-base-all.json')),('whole final',read('tests/e1c-final-all.json')),('strict final',strict)]]),'',
'Cả integration và signal test thất bại bằng assertion trên BASE, không lỗi import. TAP: `focused/focused-base.tap.gz`, `focused/focused-final.tap.gz`. Integration chạy dưới giới hạn wall với default seed/TIER3; kiểm max đứng, có retirement và y non-finite của dormant. Signal suite kiểm ba zebra arm bằng geometry, mouth, feasible first tick, owners-only, shadow, vòng wrap, fallback plan, cap và footprint/player limit. Các test traffic cũ giữ nguyên; shape/court/walk-idle đều đạt.', '',
'Whole suite đầu chạy cùng harness có '+str(len(firstSuite['new']))+' lỗi mới: '+ '; '.join(firstSuite['new'])+'. Không đổi test hoặc miễn ngưỡng: giữ toàn bộ ở `suite-first-attempt/`, chạy lại **cả suite** khi yên. Final '+str(len(test['new']))+' lỗi mới; '+str(len(test['inherited']))+' lỗi kế thừa; thiếu file BASE '+str(len(test['missingBaseFiles']))+'.',
'', '## CPU tạm thời', '',
 table(['TIER','Pairs','Mean pooled Δ%','Median pooled Δ%','Ratios từng cặp','Gate ≤5%'],[[r['tier'],r['pairs'],(r['meanRatio']-1)*100,(r['medianRatio']-1)*100,', '.join(fmt(v) for v in r['ratios']),r['pass']] for r in cpu]),'',
 table(['TIER','Tâm','Before ms/step','After ms/step','Mean Δ%'],[[r['tier'],a['center'],a['beforeMeanMs'],a['afterMeanMs'],(a['meanRatio']-1)*100] for r in cpu for a in r['areas']]),'',
'Chạy protocol CD10 nguyên bản, HP_TIER 1/2, seed 1, AB/BA kề nhau; mỗi lần '+str(read('e1c/perf/protocol.json')['frames'])+' bước/tâm. Mọi cặp hoàn chỉnh được giữ. Đã ngắt CPU để giải quyết lỗi whole-suite; giữ các side đã hoàn tất, chỉ chạy tiếp side cuối bị ngắt sau suite. `e1c/perf-interrupted-before-suite/` giữ cả log dở; `e1c/perf/` là đầy đủ cohort, không chọn lại cặp theo ratio. Hash CPU gộp walker nên thay đổi là dự kiến; chứng minh agent khác dùng lockstep. Đây là CPU mô phỏng Node tạm thời, Claude cần 4/4 cặp trên host yên; không kết luận FPS/GPU.',
'', '## Phạm vi file và bằng chứng', '',
 table(['Kiểm','Đạt'],static['checks'].items()),'',
'`analysis/static.json` ghi từng hunk theo dòng BASE; courtWait và toàn đoạn giữa đầu stepAgent đến writeInstances giữ byte. Mỗi commit/revert có format-patch gzip riêng trong `pieces/`; không rewrite history. Dữ liệu đo đều nằm trong evidence, raw cells gzip, không dump per-tick. `analysis/package.json` ghi dung lượng và inventory cuối.',
'', '## Điểm chụp cho Claude', '',
'Chụp quanh '+str(reference['target'])+' với walker chậm ngoài vỉa hè, trước và sau lần từ chối đầu +'+str(reference['photoWait'])+' giây. Bảng sau là vị trí dựng từ graph và chính fixture refusal, không phải ảnh hay lịch spawn trên host; gặp xe/footprint có thể ẩn trước điểm cuối.', '',
 table(['Arm OSM / dir / side','Nhánh','Đứng trước quay lại','Điểm cuối hình học ≤40m'],[[f"{r['osmId']} / {r['dir']} / {r['side']}",'miệng' if r['mouth'] else 'zebra',[round(v,2) for v in r['position']],[round(v,2) for v in r['exitEnd']]] for r in enumerated['records'] if tuple(r['junction'])==tuple(reference['target'])]),
'', '## Còn lại', '',
'Phố Ga 85 s cần host trace, không sửa court. E1b xử lý replan waits. Các chờ chỉ ownersTowards với cửa sổ khả thi thuộc P0-2/P0-3. Dormant tiếp tục ở ngoài lưu thông tới khi BASE recycle; BASE vốn giữ họ như tượng. Không thử lại stroll/pacing/crossing vì phản hồi vật lý từng phá floor. Host còn chụp trước/sau và xác nhận CPU 4/4; phép thử chức năng, floor và CPU tạm trong phạm vi hộp đã hoàn tất.', '', verdict]
(ROOT/'docs/E1c_REPORT.md').write_text('\n'.join(lines)+'\n');print(json.dumps(checks));print(verdict)
