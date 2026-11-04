"""Generate E1aB review tables exclusively from retained raw evidence."""
from common import *
from traffic_cd9_analyze import read,key,summary
from analyze import compare
from cd12a_analyze import wait_summary,gate_summary,locality
from traffic_cd9_tests import compare_runs
from traffic_cd9_report import counts,joint_counts
from traffic_cd5_report import NAMES
import argparse,gzip,json,re,subprocess,collections,statistics

def fmt(v):
    if v is None:return 'chưa đo'
    if isinstance(v,bool):return 'đạt' if v else 'trượt'
    if isinstance(v,float):return f'{v:.2f}'
    return str(v).replace('|','/').replace('\n',' ')
def table(head,rows):
    return '\n'.join(['| '+' | '.join(head)+' |','| '+' | '.join(['---']*len(head))+' |']+
      ['| '+' | '.join(map(fmt,row))+' |' for row in rows])
def tap(path):
    text=gzip.open(path,'rt').read();result={}
    for k in ['tests','pass','fail','skipped','cancelled']:
        m=re.findall(r'^# '+k+r' (\d+)$',text,re.M);result[k]=int(m[-1]) if m else None
    result['failedNames']=re.findall(r'^\s*not ok \d+ - (.+)$',text,re.M)
    return result

p=argparse.ArgumentParser();p.add_argument('--final',default='E1aB-final');p.add_argument('--final-waits',default='E1aB-final-waits')
p.add_argument('--status',required=True);a=p.parse_args()
assert a.status.startswith(('STATUS: GO','STATUS: PARTIAL:','STATUS: NO-GO:'))
assert a.status.startswith('STATUS: NO-GO:'),'This report describes a rejected composition, not a promotion gate'
base=read(OUT/'cd9/summary.json.gz')
final=summary(a.final) if (OUT/a.final).exists() else {'label':a.final,'headline':[],'harness':[]}
final_origin=a.final
if not final['headline'] and not final['harness'] and (OUT/a.final_waits).exists():
    final=gate_summary(a.final_waits);final_origin=a.final_waits
ab={n:compare(read(OUT/n/'summary.json.gz'),final) for n in ['live','cd8','cd9']}
pieces=read(OUT/'E1aB/pieces.json') if (OUT/'E1aB/pieces.json').exists() else []
replay=read(OUT/'analysis/base-reproduction.json')
lines=['# E1aB — người đi bộ kẹt ở đèn và sân quay đầu',
 'Báo cáo sinh bởi `tools/qa/cd10/cd12a_report.py`; số liệu lấy từ raw trong `/work/evidence/`. BASE thực của hộp là `'+BASE[:8]+'`, bản gộp được cung cấp. Không dựng runtime CD9 lịch sử, không có ảnh GPU trong lượt này.',
 'Bảng cuối dùng các output frozen observer từ `'+final_origin+'`: '+str(len(final['headline']))+' headline và '+str(len(final['harness']))+' harness cell thực đo. Đây là độ phủ hiện có, không phải full 66-job.',
 '## Ba hướng sửa, đã ghi trước khi sửa runtime',
 '1. Nhận người đi bộ ở đầu cửa sổ không đủ dài và giữ reservation tới khi ra vỉa: có rủi ro tương tác exitArm thuộc E2b, nên không chọn đầu tiên.\n'
 '2. Bỏ ý định băng đường sau đủ chu kỳ và đi tiếp quanh góc cùng vỉa: hướng thay thế E1aB chọn; không tăng tốc, không cấp reservation qua đường, không quay đầu như biến thể bị loại.\n'
 '3. Ngân sách chờ theo sân thay vì theo cạnh, chỉ nếu đo được reset chia một lần đứng. Không giảm timeout court; không sửa replan.',
 '## Baseline replay',table(['Replay','Khớp mọi quan sát'],[[r['file'],r['equal']] for r in replay['files']]),
 'Chỉ bỏ provenance và timing theo reproduce.py; mọi số quan sát giao thông giữ nguyên. Bộ fixture tìm junction theo tọa độ, arm theo heading và osmId, không khóa ref/edge.',
 '## Nguyên nhân và phân loại chờ BASE']
waits=[]
for label in ['E1aB-base-waits-r2','E1aB-base-signal-diag',a.final_waits,'E1aB-corner-signal-diag']:
    if (OUT/label).exists():waits.append(wait_summary(label))
base_wait=next((w for w in waits if w['label']=='E1aB-base-waits-r2'),{'rows':[],'over60':[]})
target=lambda e,x,z:e.get('junction') and (e['junction'][0]-x)**2+(e['junction'][1]-z)**2<1
cause_rows=[]
for e in base_wait['over60']:
    at=e.get('attempts',[]);infeasible=any(x['signal'] and x['need']>x['W'] for x in at)
    owner=any(x['owners'] for x in at);court=any(x['court'] for x in at)
    cause='window infeasible' if infeasible else 'ownersTowards' if owner else 'court clock' if court else 'other'
    cause_rows.append([e['file'],e['area'],e['id'],e['junction'],e['duration'],cause,owner])
save(OUT/'E1aB/cause-classification.json.gz',cause_rows)
groups=collections.defaultdict(list)
for r in cause_rows:groups[r[5]].append(r)
lines += [table(['Nguyên nhân chính','Episode >60 s','Max s','Có owner đồng thời'],[[k,len(v),max(x[4] for x in v),sum(x[6] for x in v)] for k,v in sorted(groups.items())]),
 'Bảng từng episode: `E1aB/cause-classification.json.gz`; raw giữ toàn bộ đổi cờ owner và đồng hồ. `window infeasible` vẫn là nguyên nhân đủ để kẹt khi owner cũng có lúc chặn. Những episode `other` không bị gán nhầm cho hai mục tiêu.',
 table(['Cell/area','Walker','Chờ s','Need ban đầu','W','Owner từng chặn'],[[e['file'],e['id'],e['duration'],e['attempts'][0]['need'],e['attempts'][0]['W'],any(t['owners'] for t in e['attempts'])] for e in base_wait['over60'] if target(e,-211,116)]),
 'Phố Ga: đo đúng box (670,1;24,9), tách khỏi các junction lân cận. Chưa tái hiện được một lần đứng >một chu kỳ tại đúng sân; test court là đối chứng, không phải bằng chứng red/green. Item 2 PARTIAL và runtime court giữ nguyên.',
 '## Piece ledger']
for piece in pieces:
    probe=piece['probe'];loc=locality('E1aB-base-waits-r2',probe) if (OUT/probe).exists() else {'rows':[],'gateWorse':[],'DMeanFailures':[]}
    lines += [f"### {piece['name']} — `{piece['commit'][:8]}` — {piece['status']}",
      'Revert: `'+piece.get('revert','không')+'`. Patch: `pieces/'+piece.get('patch','01-signal-corner.patch.gz')+'`.',
      table(['Loại','Cell','Metric','CD9','Probe'],[[r['kind'],r['cell'],r['metric'],r['before'],r['after']] for r in loc['gateWorse']]),
      table(['Cell','Kết quả bằng BASE','Hash cả lượt bằng','Mẫu motion','Hash motion bằng','Khác đầu s','Quyết định đầu walker tại crossing'],[
        [r['cell'],r['resultEqual'],r['stateEqual'],r['motionSamples'],r['motionEqual'],r['firstStateTime'],r['firstIsAffectedWalker']] for r in loc['rows']])]
    events=[]
    for r in loc['rows']:
        if r['firstDecision']:
            before,after=r['firstDecision'];event=after or before
            events.append([r['cell'],r['firstStateTime'],event['id'],event['type'],event['position'],event.get('attempt',{}).get('junction')])
    lines += [table(['Cell','Khác đầu s','Agent','Loại','Vị trí','Junction'],events),
      'Projection SHA-256 giống pose_motion.mjs; giữ hash từng tick và 1.200 mẫu đầu mỗi cell. Lượt motion.py riêng (nếu hoàn tất) nằm `motion/`. Khác về sau do hệ quả đổi quyết định không được miễn gate.']
    pw=wait_summary(probe)
    lines += [table(['Cell/area','Đèn max walker s','Court max walker s'],[
      [r['file']+' / '+str(r['center']),r['sites']['signal']['max'] if r['sites']['signal'] else None,
       r['sites']['court']['max'] if r['sites']['court'] else None] for r in pw['rows'] if any(r['sites'].values())])]
    if piece.get('additionalProbe'):
        extra=locality('E1aB-base-waits-r2',piece['additionalProbe'])
        lines += ['Probe ưu tiên cùng runtime: `'+piece['additionalProbe']+'`.',
          table(['Cell','Metric','BASE','Probe'],[[r['cell'],r['metric'],r['before'],r['after']] for r in extra['gateWorse']]),
          table(['Cell','Kết quả bằng','Hash bằng','Mẫu motion','Motion bằng','Khác đầu s','Walker tại crossing'],[[r['cell'],r['resultEqual'],r['stateEqual'],r['motionSamples'],r['motionEqual'],r['firstStateTime'],r['firstIsAffectedWalker']] for r in extra['rows']])]
motion=[]
for path in sorted((OUT/'motion').glob('E1aB-base-t3-s*.json.gz')):
    after=path.with_name(path.name.replace('E1aB-base','E1aB-corner'))
    if not after.exists():continue
    b,f=read(path),read(after)
    first=next((i for i,(x,y) in enumerate(zip(b['hashes'],f['hashes'])) if x!=y),None)
    motion.append([b['seed'],len(b['hashes']),len(f['hashes']),b['hashes']==f['hashes'],first*b['sampleSeconds'] if first is not None else None])
lines += ['### Motion.py độc lập cho signal-corner',table(['Seed','Mẫu BASE','Mẫu piece','Hash bằng','Khác đầu s'],motion),
 'Mẫu motion.py chỉ phủ đoạn đầu của lượt. Hash từng tick của sidecar phủ toàn bộ cell đã hoàn tất; vì vậy một lượt có thể bằng trong motion nhưng khác ở thời điểm muộn hơn. Các lượt hủy/thiếu output không được tính là bằng.']
lines += ['## BASE / cuối: thời gian đứng của walker và M-3 cho E1b']
equality=OUT/'E1aB/final-runtime-equality.json'
if equality.exists():
    lines += ['Manifest toàn bộ JavaScript cuối so BASE: '+fmt(read(equality)['equal'])+'. Không có runtime repair được giữ. Không chạy full 66-job cho composition đã bị loại; các ô chưa chạy dưới đây ghi rõ thiếu, không suy diễn từ byte equality.']
final_wait=next((w for w in waits if w['label']==a.final_waits),{'rows':[]})
def wait_key(r):return (r['file'].split('/',1)[1],r['area'])
matched={wait_key(r):r for r in final_wait['rows']};paired=[]
for r in base_wait['rows']:
    f=matched.get(wait_key(r))
    for name in ['signal','court']:
        if not r['sites'][name]:continue
        paired.append([wait_key(r),r['center'],name,r['sites'][name]['max'],
          f['sites'][name]['max'] if f and f['sites'][name] else None])
lines += [table(['Cell/area','Tâm','Site','BASE max s','Cuối max s'],paired),
 'Các thời gian này là cận dưới nếu episode còn đứng khi kết thúc lượt. Cell không có episode tại site được ghi chưa đo, không coi là chờ bằng không.']
for w in waits:
    lines += ['### '+w['label'],table(['Cell','Area','Đèn max s','Court max s','Episode >60 s'],[[r['file'],r['center'],r['sites']['signal']['max'] if r['sites']['signal'] else None,r['sites']['court']['max'] if r['sites']['court'] else None,r['over60']] for r in w['rows']])]
    if 'diag' in w['label']:lines += ['Diag, not a gate: tâm đặt riêng tại đèn.']
m3=[]
for path in sorted(OUT.glob('E1aB-*m3/**/*.m3.json.gz')):
    for row in read(path):
        if row['center']:m3.append([str(path.relative_to(OUT)),row['center'],row['entries'],row['maxStationaryWhileDue'],row['maxStationaryWithBlockEntry'],row['maxContinuousDuringReplan']])
lines += [table(['Nguồn','Tâm','Số vào replan','Max đứng khi due','Max đứng có vào block','Thời gian đứng trong due'],m3),
 'M-3 tách điều kiện due với thực thi khối replan. Số 0 của hook đầu chỉ phản ánh nhánh thực thi khi đứng và không đủ kết luận; dùng sidecar M-3 riêng. Không sửa replanDue/khối replan.',
 '## Headline CD9 / E1aB (36 cell)']
old={key('headline',r):r for r in base['headline']};new={key('headline',r):r for r in final['headline']}
lines += [table(['Phút','TIER','Seed','Vùng','Max CD9/cuối','Episodes CD9/cuối','Cycles CD9/cuối','Safety cuối'],[
 [*k[:3],NAMES[k[3]],*[fmt(x['lock'][m])+' / '+fmt(new.get(k,{}).get('lock',{}).get(m)) for m in ['max','episodes','cycleSamples']],max(new[k]['safety'].values()) if k in new else None] for k,x in sorted(old.items())]),
 '## Harness CD9 / E1aB (54 cell)']
old={key('harness',r):r for r in base['harness']};new={key('harness',r):r for r in final['harness']}
lines += [table(['Cell','Tâm','Max CD9/cuối','Episodes CD9/cuối','Overlap cuối'],[
 [k,x['center'],fmt(x['max'])+' / '+fmt(new.get(k,{}).get('max')),fmt(x['episodes'])+' / '+fmt(new.get(k,{}).get('episodes')),new.get(k,{}).get('safety')] for k,x in sorted(old.items())]),
 '## D means ba seed',table(['Phút','TIER','Vùng','Metric','CD9','Cuối','Gate'],[[r['minutes'],r['tier'],NAMES[r['area']],r['metric'],r['before'],r['after'],r['passGate']] for r in ab['cd9']['DMeans']]),
 '## Better / equal / worse so live, CD8 và CD9',table(['Matrix','So với','Tốt hơn','Bằng','Xấu hơn','Thiếu'],[[kind,name,*joint_counts(read(OUT/name/'summary.json.gz'),final,kind)] for kind in ['headline','harness'] for name in ['live','cd8','cd9']]),
 '## Chi phí CPU theo TIER và vùng']
perf=OUT/'E1aB/perf/summary.json.gz'
if perf.exists():
    data=read(perf);lines += [table(['TIER','Cặp','Pooled delta %','Gate'],[[r['tier'],r['pairs'],100*(r['meanRatio']-1),r['pass']] for r in data]),table(['TIER','Vùng','BASE ms','Cuối ms','Delta %'],[[r['tier'],NAMES[i],area['beforeMeanMs'],area['afterMeanMs'],100*(area['meanRatio']-1)] for r in data for i,area in enumerate(r['areas'])])]
    lines += ['Pooled: trung bình số học của các tỷ lệ tổng CPU ba vùng trong từng cặp kề nhau; giữ mọi cặp theo protocol. Hash trạng thái tất cả vùng/cặp bằng: '+fmt(all(area['allStateHashesEqual'] for r in data for area in r['areas']))+'.']
else:
    lines += ['Chưa có CPU đủ cặp theo protocol; không tuyên bố đạt gate. Các cặp đã hoàn tất được liệt kê dưới đây, lượt dở dang giữ raw riêng.']
    pp=OUT/'E1aB/perf/pairs.json.gz'
    if pp.exists():
        partial=read(pp);protocol=read(OUT/'E1aB/perf/protocol.json');rows=[];area_rows=[]
        for tier in protocol['tiers']:
            subset=[r for r in partial if r['tier']==tier]
            if not subset:continue
            ratios=[sum(x['afterCPU']['mean'] for x in r['areas'])/sum(x['beforeCPU']['mean'] for x in r['areas']) for r in subset]
            rows.append([tier,len(subset),protocol['pairs'][str(tier)],100*(statistics.mean(ratios)-1)])
            for i in range(len(subset[0]['areas'])):
                ar=[r['areas'][i] for r in subset]
                area_rows.append([tier,NAMES[i],statistics.mean(r['beforeCPU']['mean'] for r in ar),statistics.mean(r['afterCPU']['mean'] for r in ar),100*(statistics.mean(r['ratio'] for r in ar)-1)])
        lines += [table(['TIER','Cặp xong','Cặp khai báo','Pooled delta % tạm'],rows),table(['TIER','Vùng','BASE ms','Cuối ms','Delta % tạm'],area_rows)]
        lines += ['Theo ngưỡng protocol: '+', '.join('TIER '+str(tier)+': '+('chưa đủ cặp' if done<required else 'trượt' if delta>5 else 'đạt trong hộp') for tier,done,required,delta in rows)+'. Không miễn kết quả xấu vì runtime bằng nhau.']
lines += ['CPU trong hộp chỉ là tạm thời do dùng chung máy; phép chạy lại trên host rảnh quyết định gate. Runtime cuối là BASE, nên phép đo này không chứng minh hiệu năng của hai piece đã bị loại.']
lines += ['## Kiểm thử BASE / cuối']
taps=[]
for path in sorted((OUT/'focused').glob('*.tap.gz')):
    d=tap(path);taps.append([path.name,d['tests'],d['pass'],d['fail'],d['skipped']])
lines += [table(['TAP','Tests','Pass','Fail','Skip'],taps),
 'Test signal đã fail trước sửa và pass ở từng piece, được giữ trong commit/patch. Revert gỡ test phụ thuộc vào repair để cây cuối không chứa test đỏ có chủ ý. Test court còn lại là đối chứng BASE, không phải bằng chứng item 2 đã sửa. TAP không có tổng kết là lượt bị ngắt; không tính đạt.']
base_tests=read(OUT/'tests/E1aB-base-all.json');fp=OUT/'tests/E1aB-final-all.json'
lines += ['BASE: `'+json.dumps(base_tests['counts'])+'`.']
if fp.exists():
    test=compare_runs(base_tests,read(fp));save(OUT/'E1aB/test-comparison.json',test)
    lines += ['Cuối: `'+json.dumps(test['finalCounts'])+'`. So theo tên: '+fmt(test['pass'])+'.',table(['Mới'],[[x] for x in test['new']]),table(['Lỗi nền còn'],[[x] for x in test['inherited']])]
else:lines += ['Chưa có whole suite cuối. Lỗi BASE: '+', '.join(base_tests['failures'])+'.']
strict=OUT/'tests/E1aB-final-strict.json'
lines += ['Strict: '+(json.dumps(read(strict)['counts'])+'; hoàn tất='+str(read(strict)['complete']) if strict.exists() else 'chưa chạy')+'.',
 '## Phạm vi tệp và provenance',
 '```\n'+subprocess.check_output(['git','diff','--stat',BASE],cwd=ROOT,text=True).strip()+'\n```',
 'Không sửa tệp owner khác, test cũ hay observer. KNOWLEDGE chỉ thêm phần E1aB ở cuối. Mỗi sửa/revert có commit và patch riêng; không rewrite history.',
 'Bằng chứng xuất bằng `cd12a_package.py`: `E1aB/package/history.patch.gz` giữ lịch sử commit/revert theo thời gian; `sources.json` cùng các blob SHA-256 dựng lại snapshot đã đo; `inventory.json.gz` liệt kê checksum từng tệp. Các raw CD9/live/CD8 dùng trong bảng đã sao vào `E1aB/inputs/` với `input-map.json`. Kiểm phạm vi tệp nằm `E1aB/file-scope.json`.',
 '## Điểm chụp cho Claude',
 'Đèn (-211,116), góc nhìn vào approach từ phía đông: giờ game 10:00 hoặc 21:00, chờ phase walk khi `(trafficNow+off)%C` vừa qua đầu cửa sổ; walker nhanh có cửa sổ khả thi có thể băng đường. Cây cuối khớp BASE, không có hành vi đi vòng góc được giữ. Phố Ga (684,13), nhìn về sân (670,1;24,9), cùng thời điểm và seed trước/sau; quan sát đủ chu kỳ. Đây là hướng dẫn chụp, không phải kết quả hình ảnh.',
 '## Còn lại',
 '- Item 2 chưa có test thất bại trên BASE tại đúng sân; không nhận sửa lỗi host khi chỉ đo được chờ ở junction lân cận.\n'
 '- TRAFFIC-CD9#4 → E1b: số M-3 và raw riêng để tiếp tục, khối replan giữ nguyên.\n'
 '- E2a/E2b/E3 thuộc owner khác; sau merge E3 cần chạy lại fixture hình học và full floor.\n'
 '- Nếu bảng full/CPU/strict thiếu, đó là nghiệm thu chưa hoàn tất; không miễn gate hoặc thay số còn thiếu bằng BASE.\n'
 '- Mọi piece làm xấu probe đã revert. Hệ quả PRNG sau đổi tuyến là giả thuyết cần đo riêng, chưa chứng minh chỉ bằng locality. Hướng tiếp theo cần trace các lần rnd/spawn sau quyết định đầu để tách tác động hình học và chuỗi ngẫu nhiên; không tạo chuyển động giả.',a.status]
report='\n\n'.join(lines)+'\n';(ROOT/'docs/E1aB_REPORT.md').write_text(report)
save(OUT/'E1aB/report-inputs.json',{'final':a.final,'finalWaits':a.final_waits,'status':a.status,
  'sourceRevision':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
  'completed':{k:len(final[k]) for k in ['headline','harness']}})
print(json.dumps({'reportBytes':len(report.encode()),'headline':len(final['headline']),'harness':len(final['harness']),'status':a.status}))
