"""E1a tables from retained raw evidence; no handwritten measured values."""
from common import *
from traffic_cd9_analyze import read,summary,key
from analyze import compare
import collections,gzip,json,re,subprocess,hashlib

lines=[]
def say(s=''):lines.append(s)
def table(headers,rows):
    say('| '+' | '.join(headers)+' |');say('| '+' | '.join('---' for _ in headers)+' |')
    for row in rows:say('| '+' | '.join(fmt(x) for x in row)+' |')
    say()
def fmt(x):
    if isinstance(x,float):return f'{x:.2f}'
    if x is None:return '—'
    if isinstance(x,(dict,list,tuple)):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
    return str(x).replace('|','/')
def maybe(p):return read(p) if Path(p).exists() else None
def tap(p):
    if not p.exists():return {'pass':None,'fail':None}
    s=gzip.open(p,'rt').read();return {k:int(m[-1]) if (m:=re.findall(r'^# '+k+r' (\d+)$',s,re.M)) else None for k in ['tests','pass','fail','skipped']}
def waits(label):
    result=[]
    for p in sorted((OUT/label/'walk-waits').glob('*.gz')):
        for r in read(p):
            if r['center'] not in [[-5,72],[684,13]]:continue
            result.append({'file':p.name,**r})
    return result
def maxsite(r,point):return max((j['max'] for j in r['junctions'].values() if sum((a-b)**2 for a,b in zip(j['position'],point))<1),default=0)
def suite(label):return maybe(OUT/'tests'/f'{label}.json')

say('# E1a — người đi bộ ở đèn một pha và sân quay đầu');say()
say('Kết quả: không giữ sửa runtime. Hai phương án mới của item 1 đều bị revert vì trượt sàn; item 2 chưa tái hiện được lần đứng 85 giây. Các bảng được sinh bằng `python3 tools/qa/cd10/cd12a_report.py`, đọc raw dưới `/work/evidence/`. Không có ảnh, GPU, push hoặc deploy.');say()
say('## Nghiệm thu');say()
flow=maybe(OUT/'AB-cd9-e1a-final.json.gz');tests=maybe(OUT/'analysis/test-comparison.json');strict=suite('e1a-final-strict');cpu=maybe(OUT/'e1a/perf/summary.json.gz')
last=waits('e1a-wait-final');target_max=max((maxsite(r,[-211,116]) for r in last),default=None)
table(['Gate','Kết quả','Giới hạn'],[
 ['Item 1: test đỏ và repair giữ lại',False,'Các test đỏ/xanh có trong evidence; cả hai repair đã revert'],
 ['Đèn mục tiêu ≤61 giây',target_max is not None and target_max<=61,'Final max '+fmt(target_max)+' giây'],
 ['Item 2: tái hiện >1 chu kỳ',False,'Chưa tái hiện; không có repair'],
 ['Flow cuối',bool(flow and flow['counts']=={'headline':36,'harness':54} and not flow['gateWorse'] and not flow['DMeanFailures']),'Runtime phục hồi BASE'],
 ['Whole suite không lỗi mới',tests and tests['pass'],'So đúng cùng container'],
 ['Strict traffic',strict and strict['complete'] and not strict['failures'],'Không sửa test cũ'],
 ['CPU pooled',bool(cpu and len(cpu)==2 and all(r['pairs']>=4 and r['pass'] for r in cpu)),'Tạm thời trong hộp; host đo lại'],
 ['Kỷ luật slot toàn lượt',False,'Một lần BASE đầu chồng 5 job; đã ghi raw và khắc phục']])
say('## Baseline replay');say()
rep=read(OUT/'analysis/base-reproduction.json')
table(['Replay','Khớp CD9','Số trường khác'],[(r['file'],r['equal'],len(r['differingPaths'])) for r in rep['files']])
say(f'BASE local `{BASE[:7]}` là root đã làm phẳng của input được giao. CPU và test dùng chính BASE này; không tái dựng runtime CD9 lịch sử. Chỉ loại provenance/thời gian chạy theo reproduce.py: '+fmt(rep['excludedProvenanceAndTiming'])+'.');say()

say('## Nguyên nhân từng item');say()
geo=maybe(OUT/'analysis/e1a-geometry.json.gz')
if geo:
    table(['Junction','Signal','Turnback court','OSM arm','Heading','C','W','Zebra'],[[r['position'],r['signal'],r['court'],a['osmId'],a['heading'],a.get('plan',{}).get('C'),a.get('plan',{}).get('walk'),a['zebra']] for r in geo for a in r['arms']])
say('Item 1: `need=2*abs(latCur)/walkV+1` cho zebra, `need=2*margin/walkV+1` cho miệng đường. Cửa sổ lấy từ plan bằng `W=((end-start)%C+C)%C`. Khi need vượt W, điều kiện cũ không thể đúng, và courtWait ngoài turnback box không khởi động đồng hồ. Mỗi lượt dài dưới đây phân biệt cửa sổ bất khả thi, chủ xe giữ quyền, đồng hồ court, và nhánh khác. Một lượt có thể đổi nguyên nhân theo thời gian; bảng chi tiết mọi lượt >60 giây ở `analysis/e1a-base-long-waits.json.gz`.');say()
base=waits('e1a-wait-base');final=waits('e1a-wait-final');br=waits('e1a-wait-base-r2')
causes=collections.defaultdict(lambda:[0,0,0]);target=[]
for r in base:
    for e in r['episodes']+r.get('openEpisodes',[]):
        if e['seconds']<=60:continue
        for cause,seconds in e['causes'].items():
            causes[cause][0]+=1;causes[cause][1]+=seconds;causes[cause][2]=max(causes[cause][2],e['seconds'])
        if e['junction']=='-211.000,116.000':target.append([r['file'],e['id'],e['seconds'],e.get('decision',{}).get('need'),'+'.join(e['causes'])])
table(['Nguyên nhân','Lượt có nguyên nhân','Thời gian gán nguyên nhân (s)','Max cả lượt (s)'],[(k,*v) for k,v in sorted(causes.items())])
table(['Ô có chờ dài tại đèn mục tiêu','Walker','Chờ (s)','need lúc đầu (s)','Phân loại'],target)
say('Item 2: hai nhánh Phố Ga được tìm qua tọa độ junction, osmId và hướng, không ghim ref. Không tái hiện 85 giây ở b13: lượt dài nhất đạt đúng một chu kỳ cộng một mẫu quan sát. Hai test hình học thật kiểm 59,95 chưa quay / 60 đã quay đều đạt ngay BASE; không coi đây là test đỏ hoặc sửa lỗi. Kiểm cả tổng các lượt dừng của cùng walker trong court cũng không thấy vượt giới hạn nghiệm thu. Không rút ngắn timeout và không sửa đồng hồ cạnh cũ.');say()
court=[]
for r in base:
    if r['center']!=[684,13]:continue
    sums=collections.defaultdict(float)
    for e in r['episodes']+r.get('openEpisodes',[]):
        if e['junction']=='670.082,24.929':sums[e['id']]+=e['seconds']
    court.append([r['file'],maxsite(r,[670.1,24.9]),max(sums.values(),default=0)])
table(['Court BASE','Max liên tục (s)','Max cộng dồn cùng walker (s)'],court)

say('## Piece ledger và locality');say()
table(['Piece','Commit','Trạng thái','Revert','Bằng chứng'],[
 ['Đầu cửa sổ, tốc độ thường','e3b9d4b','reverted','15499ec','pieces/01-signal-window.patch.gz; pieces/02-revert-signal-window.patch.gz'],
 ['Bỏ zebra / đi góc vỉa cùng phía','3af6b14','reverted','188ac93','pieces/03-signal-corner.patch.gz; pieces/04-revert-signal-corner.patch.gz']])
say('Bất biến tĩnh từ analysis/e1a-runtime-invariants.json: '+fmt(read(OUT/'analysis/e1a-runtime-invariants.json'))+'.');say()
say('Phương án đầu chỉ chạy ở đèn đơn một pha khi need>W, hoặc bỏ lượt sau C nếu vẫn bị từ chối. Đăng ký người qua đường vẫn chặn xe. Phương án thứ hai chỉ nút T đơn, chọn góc vỉa có turn*side>0,5 khi need>W hoặc đã chờ C; không quay đầu kiểu CD10b, không tăng tốc kiểu CD11. Không phương án nào thêm, xóa hay đổi vị trí lời gọi rnd. Chỉ việc walker đã được sửa tiếp tục đi mới có thể đổi lịch gọi RNG về sau; chưa đo riêng chuỗi RNG để khẳng định quan hệ nhân quả của từng regression.');say()
for label in ['e1a-signal-v1','e1a-signal-v2']:
    s=summary(label);ab=compare(read(OUT/'cd9/summary.json.gz'),s)
    say('### '+label);say()
    table(['Số ô headline','Số ô harness','Số metric gate xấu','D mean trượt'],[[ab['counts']['headline'],ab['counts']['harness'],len(ab['gateWorse']),len(ab['DMeanFailures'])]])
    table(['Loại','Ô','Metric','CD9','Probe'],[(r['kind'],r['cell'],r['metric'],r['before'],r['after']) for r in ab['gateWorse']])
    table(['D mean trượt','Tier','Vùng','CD9','Probe'],[(r['metric'],r['tier'],r['area'],r['before'],r['after']) for r in ab['DMeanFailures']])
    loc=[];raw=maybe(OUT/'analysis/e1a-raw-equality.json.gz')
    for p in sorted((OUT/'locality'/label).glob('*.json.gz')):
        r=read(p);cell=[15,r['tier'],r['cell'],r['area']] if r['kind']=='headline' else [r['tier'],r['cell']]
        changes=[c for c in ab['changes'] if c['kind']==r['kind'] and list(c['cell'])==cell]
        rawrow=next((v for v in raw['rows'] if v['label']==label and v['kind']==r['kind'] and v['cell']==cell),None) if raw else None
        f=r['first'];loc.append([r['kind'],cell,not changes,rawrow and rawrow['observationsEqual'] and rawrow['diagnosticEqual'],r['identical'],f and f['time'],f and f['before']['type'],f and f['before']['position'],f and f['before']['junction']])
    table(['Loại','Ô','Metric bằng BASE','Raw quan sát bằng BASE','Trace vật lý bằng BASE','Phân kỳ đầu (s)','Loại agent','Vị trí','Junction'],loc)
    motion=[]
    for seed in [1,2,3]:
        a=read(OUT/'motion'/f'e1a-base-t3-s{seed}.json.gz');b=read(OUT/'motion'/f'{label}-t3-s{seed}.json.gz');hs=a['hashes'];ds=b['hashes']
        motion.append([seed,len(hs),hs==ds,next((i*.1 for i,(x,y) in enumerate(zip(hs,ds)) if x!=y),None)])
    table(['motion.py T3 Centre seed','Mẫu hash','Bằng BASE','Hash lệch đầu (s)'],motion)
    say('Trace so cặp chạy đủ thời lượng mỗi ô hoặc dừng ở quyết định vật lý khác đầu tiên; bỏ qua riêng bookkeeping đồng hồ mới. Hash motion.py là phép đo Centre 120 giây riêng, 1.200 mẫu/seed; không gọi đó là hash cho b13/b25. Raw quan sát so với lượt final có runtime nguyên BASE, chỉ loại provenance và thời gian chạy giống reproduce.py, gồm cả diagnostic. Chi tiết: analysis/e1a-raw-equality.json.gz.');say()
    w=waits('e1a-wait-v1' if label.endswith('v1') else 'e1a-wait-v2')
    table(['Sidecar biến thể đã loại','Max đèn mục tiêu (s)','Mẫu chồng lúc crossing/mouthCross'],[(r['file'],maxsite(r,[-211,116]),r['bodyOverlaps']) for r in w])

say('## BASE và final: walker waits, bàn giao E1b');say()
fi={r['file']:r for r in final};rr={r['file']:r for r in br}
table(['Ô','Đèn BASE','Đèn final','Court BASE','Court final','Replan BASE','Replan final'],[
 [r['file'],maxsite(r,[-211,116]),maxsite(fi[r['file']],[-211,116]) if r['file'] in fi else None,maxsite(r,[670.1,24.9]),maxsite(fi[r['file']],[670.1,24.9]) if r['file'] in fi else None,rr.get(r['file'],{}).get('replanStationaryMax'),fi.get(r['file'],{}).get('replanStationaryMax')] for r in base])
say('Replan là max cả đợt đứng yên (v≤0,05, không crossing) có quan sát entry vào block replan hoặc request/deadline replan còn hiệu lực. Không chỉ đo deadline retry. Sidecar ghi thêm `replanMax` cho deadline và `replanStationaryExample` để E1b tra vị trí/OSM/route. Replan runtime không đổi. Max ở đây bị chặn bởi thời lượng ô; lượt đang mở vẫn ghi là đang chờ.');say()
say('Sidecar lấy mẫu mỗi update 0,05 giây và tính cả mẫu đầu/cuối: quay đúng mốc 60 giây có thể báo 60,05 giây. Các lượt đầu tham chiếu file QA dùng chung; bản lịch sử được giữ trong sources/sidecar-versions. Lượt final dùng bản sidecar đóng băng riêng trong snapshot; BASE-r2 và final cùng định nghĩa cả đợt đứng yên có replan.');say()

say('## Ma trận cuối: CD9 / E1a');say()
fin=summary('e1a-final');cd9=read(OUT/'cd9/summary.json.gz');ab=compare(cd9,fin)
say('Runtime cuối trùng BASE sau hai revert. Đây là xác nhận cây phục hồi, không phải bằng chứng chữa item 1.');say()
say('### Headline');say()
old={key('headline',r):r for r in cd9['headline']}
table(['Phút/Tier/seed/vùng','Max CD9/E1a','Episodes CD9/E1a','Cycle samples CD9/E1a'],[
 [key('headline',r),*(f"{old[key('headline',r)]['lock'][k]:.2f}/{r['lock'][k]:.2f}" for k in ['max','episodes','cycleSamples'])] for r in fin['headline']])
say('### Harness');say()
old={key('harness',r):r for r in cd9['harness']}
table(['Tier/bubble','Max CD9/E1a','Episodes CD9/E1a'],[[key('harness',r),f"{old[key('harness',r)]['max']:.2f}/{r['max']:.2f}",f"{old[key('harness',r)]['episodes']}/{r['episodes']}"] for r in fin['harness']])
say('### D means ba seed');say()
table(['Phút','Tier','Vùng','Metric','CD9','E1a','Gate'],[[r[k] for k in ['minutes','tier','area','metric','before','after','passGate']] for r in ab['DMeans']])
say('### Tốt / bằng / xấu so live, CD8, CD9');say()
counts=[]
for label in ['live','cd8','cd9']:
    b=read(OUT/label/'summary.json.gz');cmp=compare(b,fin)
    for kind in ['headline','harness']:
        old={key(kind,r):r for r in b[kind]};ct=collections.Counter()
        for r in fin[kind]:
            if key(kind,r) not in old:continue
            changes=[c for c in cmp['changes'] if c['kind']==kind and tuple(c['cell'])==key(kind,r)]
            ct['xấu' if any(c['worse'] for c in changes) else 'tốt' if changes else 'bằng']+=1
        counts.append([label,kind,ct['tốt'],ct['bằng'],ct['xấu']])
table(['Mốc','Loại','Tốt','Bằng','Xấu'],counts)
say('Đếm theo ô: có bất kỳ metric xấu thì xấu; có thay đổi và không metric xấu thì tốt; còn lại bằng. Đây là phân loại mọi metric analyzer, độc lập hard gate và ngưỡng D mean.');say()
safe=[(key('headline',r),r['safety'],r['check'].get('overlap'),r['check'].get('wrongWay')) for r in fin['headline'] if any(r['safety'].values()) or r['check'].get('overlap') or r['check'].get('wrongWay')]
save(OUT/'analysis/e1a-safety.json',{'headlineNonzero':safe,'harnessNonzero':[(key('harness',r),r['safety']) for r in fin['harness'] if r['safety']]})
say('Safety final: '+fmt(read(OUT/'analysis/e1a-safety.json'))+'.');say()

say('## CPU theo tier và vùng');say()
perf=maybe(OUT/'e1a/perf/summary.json.gz')
if perf:
    table(['Tier','Pairs','Pooled delta %','Gate'],[[r['tier'],r['pairs'],100*(r['meanRatio']-1),r['pass']] for r in perf])
    table(['Tier','Vùng','BASE ms/step','Final ms/step','Delta %','State hashes bằng'],[[r['tier'],a['center'],a['beforeMeanMs'],a['afterMeanMs'],100*(a['meanRatio']-1),a['allStateHashesEqual']] for r in perf for a in r['areas']])
    say('Mỗi tỷ lệ pooled cộng CPU mean của các vùng trong cặp rồi chia; bảng lấy trung bình tỷ lệ các cặp AB/BA kề nhau. Không bỏ cặp. Gate CPU hộp là tạm thời; host đo lại trên máy rảnh quyết định. Không suy FPS/GPU từ số này.');say()
else:say('Chưa hoàn tất CPU; không khẳng định đạt gate.');say()

say('## Tests BASE / final');say()
tb=suite('e1a-base-all');tf=suite('e1a-final-all');ts=suite('e1a-final-strict')
table(['Suite','Hoàn tất','Pass','Fail','Skip'],[[name,d.get('complete'),d['counts']['pass'],d['counts']['fail'],d['counts']['skipped']] for name,d in [('BASE whole',tb),('final whole',tf),('final strict',ts)] if d])
tc=maybe(OUT/'analysis/test-comparison.json')
if tc:
    say('Tên lỗi mới: '+fmt(tc['new'])+'.');say()
    say('Lỗi kế thừa (không chặn theo quy tắc same-container BASE):');say()
    for s in tc['inherited']:say('- '+s)
    say()
table(['Focused TAP','Pass','Fail'],[[p.name,tap(p)['pass'],tap(p)['fail']] for p in sorted((OUT/'focused').glob('*.tap.gz'))])
say('Test tín hiệu đỏ trên BASE và xanh trong từng repair đã bị revert cùng repair; bản test/TAP nằm evidence/focused và lịch sử commit. Final chỉ giữ test court đạt BASE. Vì thế final không đáp ứng failing-first + repair-kept của item 1. Không sửa bất kỳ test cũ nào.');say()

say('## Phạm vi, bằng chứng và chụp ảnh host');say()
protected=['js/traffic_control.js','js/roadnet.js','tools/process_osm.mjs','tools/qa/cd10/target_graph.mjs','js/mapdata.js','js/buildings_real.js']
files=subprocess.check_output(['git','diff','--name-only',BASE],text=True).splitlines()
original=subprocess.check_output(['git','show',BASE+':KNOWLEDGE.md']);current=(ROOT/'KNOWLEDGE.md').read_bytes()
checks={'changed':files,'runtimeEqual':subprocess.call(['git','diff','--quiet',BASE,'--','js'])==0,'protectedEqual':subprocess.call(['git','diff','--quiet',BASE,'--',*protected])==0,'knowledgeAppendOnly':current.startswith(original),'evidenceBytes':sum(p.stat().st_size for p in OUT.rglob('*') if p.is_file())}
save(OUT/'analysis/e1a-files.json',checks)
say('Kiểm phạm vi: '+fmt(checks)+'.');say()
slot=maybe(OUT/'analysis/e1a-slot-audit.json')
if slot:
    say('Sai lệch quy trình: metadata ghi nhận concurrency tối đa '+fmt(slot['maxCompletedConcurrentJobs'])+' ở lần BASE đầu (hai b13 + ba motion); sau đó khóa slot thứ năm để các lượt sau tối đa bốn. Không có CPU timing trong khoảng này. Xem analysis/e1a-slot-audit.json; không che hoặc loại raw.');say()
say('Evidence có raw từng probe/final, locality, sidecar, TAP, CPU pairs, source manifest và patch từng repair/revert. Không có asset hoặc dependency được đưa vào patch.');say()
say('Claude chụp (-211,116) và Phố Ga (684,13), ban ngày 10h để thấy vỉa. Đèn mục tiêu bắt đầu walk ở giây mô phỏng `48-off` modulo C; giữ camera từ trước pha walk tới sau một chu kỳ. Ban đêm có thể chụp thêm 21h. Phố Ga không có signal: giữ cùng camera/seed và theo walker tới mốc court timeout. Runtime cuối là BASE nên không tuyên bố ảnh before/after cải thiện.');say()
say('## Còn lại');say()
say('- Item 1 chưa sửa: hai ý tưởng mới đều đạt focused behavior và điểm phân kỳ cục bộ nhưng trượt sàn. Không thử biến thể thứ ba trong lượt này.');
say('- Ý tưởng tiếp theo: ghi thời điểm và caller của từng rnd sau quyết định walker đầu tiên, để xác định phần regression do đổi lịch chọn đường/spawn. Nếu cần RNG theo agent, đó là thay đổi phạm vi mới, không lén thực hiện trong E1a.');
say('- Item 2 chưa tái hiện 85 giây. Cần trace host gồm walker identity, v, crossing/mouthCross, roundWaitAt, vị trí và edge osmId xuyên qua cả hai lần dừng; không thể suy từ ảnh đứng hoặc animation.');
say('- TRAFFIC-CD9#4 → E1b: dùng bảng replan-wait và ví dụ raw; không sửa replanDue/block trong E1a. P0-2/E2a, P0-3/E2b, stop-line/E3 vẫn thuộc owner khác.');
say('- Kiểm ảnh host và CPU khi máy rảnh vẫn thuộc lượt merge; không có waiver noise hoặc claim visual trong hộp.');say()
say('STATUS: NO-GO: cả hai biến thể item 1 trượt sàn và đã revert; item 2 chưa tái hiện')
(ROOT/'docs/E1a_REPORT.md').write_text('\n'.join(lines)+'\n')
print(json.dumps({'headline':len(fin['headline']),'harness':len(fin['harness']),'gateWorse':len(ab['gateWorse']),'DMeanFailures':len(ab['DMeanFailures']),'reportLines':len(lines)}))
