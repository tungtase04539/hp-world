"""E3 report: all numeric tables come from preserved raw runs or measured pins."""
import pathlib,json,gzip,hashlib,subprocess,statistics,re,os,sys
ROOT=pathlib.Path('/work/repo');OUT=pathlib.Path('/work/evidence/e3');FLOOR=pathlib.Path('/work/attach/E2a-in/cd11-final')
os.environ['CD9_EVIDENCE']=str(OUT);os.environ['CD9_SOURCES']='/work/e3-sources';os.environ['CD9_ATTACH']='/work/attach/CD10'
sys.path.insert(0,str(ROOT/'tools/qa'))
from traffic_cd9_analyze import summary
from traffic_cd5_report import METRICS,NAMES

def read(p):
 p=pathlib.Path(p)
 with gzip.open(p,'rt')if p.suffix=='.gz'else p.open()as f:return json.load(f)
def fmt(x):
 if x is None:return '—'
 if isinstance(x,float):return f'{x:.5f}'.rstrip('0').rstrip('.')
 if isinstance(x,(list,dict)):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
 return str(x)
def table(head,rows):return '\n'.join(['| '+' | '.join(head)+' |','| '+' | '.join(['---']*len(head))+' |']+['| '+' | '.join(fmt(x).replace('|','\\|') for x in row)+' |'for row in rows])
def section(name,*blocks):lines.extend(['\n## '+name+'\n',*blocks])
def optional(p):return read(OUT/p)if(OUT/p).exists()else None
floor=summary('e3-floor-raw',FLOOR);base=summary('base-repro');labels=['e3-b9','e3-b7','e3-ref42','e3-all-attempt'];probes={l:summary(l)for l in labels}
floorm={(r['tier'],r['index']):r for r in floor['harness']};basem={(r['tier'],r['index']):r for r in base['harness']}
raw_manifest=read(OUT/'base-repro/source-manifest.json');final_manifest=read(OUT/'e3-restored/source-manifest.json')
identity=raw_manifest['files']==final_manifest['files'];assert identity
repro=read(OUT/'base-reproduction.json');diag=read(OUT/'diagnosis.json.gz');bt=read(ROOT/'tests/net/traffic_cd12c_base_tables.json');spurs=read(OUT/'b9-spur-first-causes.json');outer=read(OUT/'b7-outer-change.json');scope=read(OUT/'scope-summary.json');renumber=read(OUT/'data-renumbering.json.gz')
lines=['# E3 — dữ liệu đường lõi và stop ref 42 (2026-11-04)','\n**STATUS: NO-GO: cả b9, b7 và ref 42 đều trượt floor; đã revert mọi thay đổi sản phẩm.**',
'Không có phần sửa runtime được giữ. Kết quả cuối là runtime nền, cùng QA, bảng pin, test TODO có lý do và báo cáo. '+
'Mỗi phần đã đo riêng và composition đã đo trước khi loại. Theo quy tắc “If nothing passed its probes, revert, finish NO-GO, stop”, không chọn composition cho ma trận 66 job; không trình bày số CD11 như một lần chạy E3 mới.',
'Báo cáo sinh bằng `python3 tools/qa/cd12c/report.py`; raw và log tại `/work/evidence/e3/`. Không có npm dependencies, không tải mạng, không sửa mô phỏng/nhà/asset, không push.']
section('Reproducibility',
'Git trong hộp chỉ có snapshot `fe88e71`; không có object host `3c347219` hoặc ref `noibo`. Mọi kiểm diff dùng `fe88e71` và ghi rõ giới hạn này. Input được copy từ thư mục đính kèm chỉ đọc; hash lưu trong `reproducibility.json`.',
f'`cd tools && node process_osm.mjs` trên nền sinh đúng SHA `{bt["mapdataFileSHA256"]}`; không thay đổi tracked runtime. Bảng trước sửa có {len(bt["exports"])} export, {len(bt["si"])} road slot, {len(bt["tiles"])} tile, {sum(map(len,bt["stops"].values()))} control stop.',
'`base_tables.mjs` chèn phép quan sát ngay sau phép gán si thật trong một module ở bộ nhớ, giữ nguyên mọi phép dựng hình. Hash export là SHA-256(JSON.stringify(value)); per-tile hash dùng đúng byte typed arrays và thứ tự trường của displayHashes. Stop ghép bằng tâm junction làm tròn 0,1 m, heading và OSM ID; ref chỉ là nhãn.',
table(['Replay file','Deterministic identity'],[[r['file'],r['equal']]for r in repro['files']]),
'Chỉ bỏ provenance (`root`, `revision`, `sourceHashes`, `source`) và wall timing (`wallS`, `results[].fleet.ms`). Không bỏ trường traffic nào. `base-reproduction.json` ghi cả SHA raw; mọi tệp yêu cầu khớp.')
section('Diagnosis',
'**b9:** OSM 1529540425 và 1529540428 có hai node đầu/cuối chung; 1529540426/427 nối ngang, 427 có `motorcar=no`. Tags đều residential: không chứng minh được một way là bản sao lịch sử chỉ từ tag. Kết luận là hai thân đường 5,5 m không thể cùng tồn tại ở khoảng cách hiện tại. Giữ ngõ có tên trên đất và loại thân phía nước là giả thuyết dữ liệu đã thử, không phải chứng nhận bản đồ thực địa.',
'**b7:** OSM 240456236 là viaduct layer=1; 1113398658 là phố mặt đất, đi tới điểm phía tây khác. Không có căn cứ xoá trọn một way. Hai miệng đông cách nhau 11 m; chuỗi chặn thân xảy ra trước admission. Phép thử snap miệng phố vào đầu cầu giữ nguyên BRIDGE_WAYS nhưng vẫn làm đổi mesh xa và làm xấu floor; không giữ.',
'**T1 b10:** chuỗi đầu của episode dài nhất: van 380 trên cạnh 629 chờ leader scooter 273; scooter trên cùng cạnh chờ rollback từ van. Overlap scan không phát hiện cặp đường hai chiều không kề nhau bị chồng trong buffer. E1a (`traffic.js`) sở hữu leader/rollback recovery. ExitStorage xuất hiện sau, không phải first cause.',
'**T1 b22:** scooter 157 trên cạnh 411 dir 1 đã được control, xin quay đầu trên chính cạnh 411 dir 0; sedan 187 trên cạnh 111 chặn thân và hai xe chờ rollback. Scan không phát hiện cặp thân song song ngoài disc. E1a sở hữu quay đầu/rollback; E2a đối chiếu release của admission. Không sửa hai cell này trong E3.',
table(['Way index','OSM ID','Water samples / all (spacing ≤2 m)'],[[r['ri'],r['road']['id'],f'{sum(s["water"]for s in r["samples"])}/{len(r["samples"])}']for r in diag['roads']]),
table(['Chain','Edges','Minimum separation m','hwA+hwB m'],[[k,p['edges'],p['separation'],p['halfWidths']]for k,v in diag['overlaps'].items()for p in v['violations']]),
'`diagnosis.json.gz` giữ tags/nodes/raw geometry, terrain samples, first chains và mọi cặp quét. Khoảng cách dùng segment clipping giải tích theo capsule 60 m, trừ local/enclosing control discs; không lấy mẫu thưa để che overlap. `classify_targets.py` đọc frozen CD9/CD8, sau đó replay mới được chứng minh identical với floor. Chiều rộng graph fixture b7 là 5+6,05=11,05 m; deck render rộng 13 m nên tổng nửa bề rộng nhìn thấy là 12,55 m. Không đánh đồng hai hệ đo.')
ledger=[['b9','ad451f3','reverted','8045e7e','e3-b9','max giảm nhưng episode tăng'],['b7','555cd3d + c4fc8df','reverted','6663958 + 03d1960','e3-b7','floor + r>1550 + STREETS scope'],['ref 42','3051ad8','reverted','ee1b77b','e3-ref42','harness + headline floor'],['composition','3051ad8 snapshot','rejected','các revert ở trên','e3-all-attempt','không có phần được giữ']]
section('Piece ledger và probe',table(['Piece','Commit','State','Revert','Raw label','Reason'],ledger),
'Commit output b7 `c4fc8df` bổ sung kết quả sau khi generator bất đồng bộ kết thúc; lịch sử được giữ nguyên, không amend/squash. Các capture quá sớm bị loại khỏi chứng nhận và được liệt kê trong `artifact-notes.json`. Nguồn b7 riêng là counterfactual lấy các entry b9 từ output nền; sau đó chạy lại generator riêng chỉ có b7 để chứng minh từng byte của nguồn đã đo (b7-generator-identity.json). Source manifest và source patch giữ phép dựng này. File repo mapdata luôn chỉ do generator ghi.',
f'B9: episode >120 s theo cạnh {spurs["countByEdge"]}, gần biên graph, không có blocker trong chuỗi dài nhất: mở được nút thắt làm lộ spur/recovery thuộc E1a. Không đổi timer hay observer để giảm số đếm. B7 đổi {outer["count"]} primitive ngoài r=1550, tới r={outer["maxRadius"]:.6f} m; STREETS đổi các entry {scope["data-composition"]["entries"]["STREETS"]} xa vùng sửa. Không gửi dữ liệu ấy cho E6 vì đã revert.',
'Các delta buộc loại đều vượt 10%; không dùng noise waiver. Delta headline ref42 3,62% vẫn được báo, không được coi đạt và không cần seed bổ sung để cứu phần đã trượt các gate lớn hơn.',
table(['Piece','Cell','Base max / episodes / cycles','Probe max / episodes / cycles','Safety'],[[label,f'T{r["tier"]} b{r["index"]}',[floorm[(r['tier'],r['index'])][k]for k in ['max','episodes','cycleSamples']],[r[k]for k in ['max','episodes','cycleSamples']],r['safety']]for label,p in probes.items()for r in p['harness']]))
safetyRows=[]
for label,p in probes.items():
 values=[r['safety']for r in p['harness']]+[v for r in p['headline']for v in r['safety'].values()]
 safetyRows.append([label,len(p['harness']),len(p['headline']),max(values,default=None)])
lines.append(table(['Raw label','Harness cells','Headline cells','Maximum safety observation'],safetyRows))
for label in labels:
 ab=optional('AB-cd9-'+label+'.json.gz')
 if ab:lines.extend(['\n### '+label+' gateWorse\n',table(['Kind','Cell','Metric','Before','After','Delta %'],[[r['kind'],r['cell'],r['metric'],r['before'],r['after'],None if r['relative']is None else 100*r['relative']]for r in ab['gateWorse']])])
section('Target table và trạng thái cuối',
'Final runtime khớp toàn bộ source manifest của base-repro. Cột final dưới đây là giá trị nền đã replay trước sửa, được bảo toàn bằng exact source identity; **không phải e3-final full matrix**.',
table(['Cell','Centre','Base max / episodes / cycles','Final restored','Live max / episode target','Met'],[[f'T{t} b{b}',floorm[(t,b)]['center'],[floorm[(t,b)][k]for k in ['max','episodes','cycleSamples']],[basem[(t,b)][k]for k in ['max','episodes','cycleSamples']],{(3,7):[305.95,293],(3,9):[171.75,236],(1,10):[147.15,41],(1,22):[933.05,29]}.get((t,b),'guard / diagnostic'), 'guard unchanged'if(t,b)in[(1,7),(1,9)]else'no repair']for t,b in [(3,7),(3,9),(1,10),(1,22),(1,7),(1,9),(3,10),(3,22)]]))
section('54 harness cells — frozen CD11 floor',
'Đọc lại raw 30-minute cells, không copy số từ tài liệu. “Final mới” không đo vì mọi piece đã bị loại ở probe; các hàng ngoài 8 replay chỉ là floor tham chiếu.',
table(['Cell','Centre','Floor max s','Episodes >120 s','Cycles','Safety','Fresh E3 baseline replay'],[[f'T{r["tier"]} b{r["index"]}',r['center'],r['max'],r['episodes'],r['cycleSamples'],r['safety'],(r['tier'],r['index'])in basem]for r in floor['harness']]))
headmap=lambda data:{(r['minutes'],r['tier'],r['seed'],r['area']):r for r in data['headline']}
section('36 headline cells — floor và toàn bộ probe',
'Mỗi ô ghi max / episodes >120 s / cycleSamples. — là không chạy; không thay bằng 0. Safety của từng raw probe được giữ trong summary và AB.',
table(['Minutes/Tier/Seed/Area','CD11 floor']+labels,[[[r['minutes'],r['tier'],r['seed'],NAMES[r['area']]],[r['lock'][k]for k in ['max','episodes','cycleSamples']]]+[[v['lock'][k]for k in ['max','episodes','cycleSamples']]if(v:=headmap(probes[label]).get((r['minutes'],r['tier'],r['seed'],r['area'])))else None for label in labels]for r in floor['headline']]))
means=[]
for m in [15,30]:
 for t in [1,3]:
  for area in range(3):
   rows=[r for r in floor['headline']if(r['minutes'],r['tier'],r['area'])==(m,t,area)];assert len(rows)==3
   for metric in METRICS+(['D7late','D7stopped29']if m==30 else[]):means.append([m,t,NAMES[area],metric,statistics.mean(r['D'][metric]for r in rows),None])
section('Three-seed D means',
'Ba seed chỉ đầy đủ trong floor đính kèm. Probe có một seed mỗi tier; DMeanFailures=[] trong probe không chứng minh full D gate. Không có mean E3 mới và không có tuyên bố pass full A/B.',table(['Minutes','Tier','Area','Metric','Floor mean (3 seeds)','E3 chosen composition mean'],means))
section('Scope, stop stripe và renumbering',
table(['Source','Changed exports','Changed entry indices','Changed tiles','si identical','Buildings file identical'],[[k,v['changedExports'],v['entries'],v['changedTiles'],v['siEqual'],v['buildingsFileEqual']]for k,v in scope.items()]),
'Một điểm được graph/roadnet bỏ, street_fit không tạo giá trị nonfinite. b9 không primitive đổi ngoài r=1550. B7 giữ BRIDGE_WAYS/ROADS_DT[104] nhưng primitive ngoài lõi đổi nên trượt scope.',
'Ref42 riêng: số đo chuẩn nằm trong ref42-measured.json và bảng dưới; mọi stop khác khớp geometry key. tests/ref42-isolated.tap.gz đạt trước revert. Hiện line đã trở lại vị trí nền. Không có roadtex stripe thứ hai trong phương án.',
f'`data-renumbering.json.gz` ghi đầy đủ old key → new key và geometry cho thử b7+b9: {len(renumber["edges"])} edge đổi số, {len(renumber["removed"])} edge bị thay/loại và {len(renumber["added"])} edge thêm. Sau revert `final-renumbering.json.gz`: mọi số đếm đổi bằng0; E1a/E2a không cần repin cho kết quả cuối.',
table(['Old controls','Attempt controls','OSM','Geometry'],[[r['oldKeys'],r['newKeys'],r['osmId'],r['points']]for r in renumber['edges']if any(k in [1242,1342,1344,1347]for k in r['oldKeys'])]),
'Test overlap/ref42 đã đỏ trên base (4 và 2 failure); sau revert 6 assertion chưa giải quyết được đánh TODO có nguyên nhân/số đo, chạy lại assertion đỏ bằng `E3_REJECTED_TESTS=1`. Test scope và mọi stop khác vẫn chạy bình thường. `tests/final-focused.tap.gz` ghi 5 pass,0 fail,6 TODO; đây không phải nghiệm thu sửa lỗi.')
overlaps=optional('attempt-overlaps.json.gz')
if overlaps:
 b7pairs=overlaps['e3-b7']['adjacentOverlaps']
 lines.append('Kiểm bổ sung cặp kề nhau của b7 sau phép snap: '+fmt([{k:p[k]for k in ['edges','separation','halfWidths']}for p in b7pairs])+'. Việc test loại non-adjacent xanh sau snap không chứng minh hết chồng vật lý. Hai cặp kề nhau b9 chỉ tiếp xúc ngay node chung, không phải bằng chứng thân song song còn trùng. Raw trong attempt-overlaps.json.gz.')
focused=optional('focused-counts.json')
if focused:lines.append(table(['Focused raw TAP','Tests','Pass','Fail','TODO'],[[k,*[v['counts'][name]for name in ['tests','pass','fail','todo']]]for k,v in focused.items()]))
ref=optional('ref42-measured.json')
if ref:lines.append(table(['Stop base s','Stop attempt s','Stripe XZ','STOP vertices','Changed controls'],[[ref['base']['stop']['s'],ref['attempt']['stop']['s'],[ref['attempt']['line']['x'],ref['attempt']['line']['z']],ref['attempt']['vertices'],len(ref['changed'])]]))
isolatedRenumber=[]
for piece in ['b7','b9']:
 rr=optional(piece+'-renumbering.json.gz')
 if rr:isolatedRenumber.append([piece,len(rr['edges']),len(rr['removed']),len(rr['added']),piece+'-renumbering.json.gz'])
if isolatedRenumber:lines.append(table(['Isolated piece','Renumbered edges','Removed/replaced edges','New edges','Full geometry mapping'],isolatedRenumber))
geom=optional('geometry_hash.json')
if geom:lines.append('Final changed tiles: '+fmt(geom['changedTiles'])+'; export/line/pole identity: '+fmt({k:geom['base'][k]==geom['final'][k] for k in ['exports','signalLines','poles']}))
section('CITYX regeneration và audit')
for name in ['base','candidate']:
 d=optional('cityx-'+name+'-reproduction.json')
 if d:
  cells=[r for r in d['files']if r['file'].endswith('.gz')]
  lines.append(table(['Run','Files','Byte identical','Cell payload identity','Different files'],[[name,d['count'],d['byteEqual'],sum(r['payloadEqual']for r in cells),[r['file']for r in d['files']if not r['byteEqual']]]]))
 else:lines.append(name+': pending.')
audit=optional('cityx-audit.json');junctions=optional('cityx-junctions.json')
if audit:lines.append(table(['Verified meshes','Missing core triangles','Core retained'],[[audit['verifiedMeshes'],audit['after']['missingCoreTriangles'],audit['after']['coreTrianglesRetained']]]))
if junctions:lines.append(table(['Junction cells','Stale'],[[junctions['cells'],junctions['stale']]]))
lines.append('Candidate ở phép tái sinh cuối là runtime đã revert. Không copy manifest/payload nào; không có handoff E6. Nếu gzip khác, payload và mọi trường manifest khác được liệt kê trong JSON reproduction; không coi khác compression là thay geometry.')
section('Waterbfs')
p=OUT/'logs/waterbfs.log'
if p.exists():
 text=p.read_text();lines.append(f'Số dòng `TỚI ĐƯỢC`: {text.count("TỚI ĐƯỢC")}; exit: {optional("waterbfs-exit.json")["exit"]}. Log đầy đủ: `logs/waterbfs.log`. Không commit water_debug.png.')
else:lines.append('Pending.')
section('CPU per tier và area')
perf=optional('e3/perf/summary.json.gz')
if perf:
 lines.append(table(['Tier','Pairs','Pooled mean paired delta %','Gate ≤5%'],[[r['tier'],r['pairs'],100*(r['meanRatio']-1),r['pass']]for r in perf]))
 lines.append(table(['Tier','Area','Base CPU ms/step','Restored CPU ms/step','Mean paired delta %','State hashes equal'],[[r['tier'],NAMES[i],a['beforeMeanMs'],a['afterMeanMs'],100*(a['meanRatio']-1),a['allStateHashesEqual']]for r in perf for i,a in enumerate(r['areas'])]))
 lines.append('Cặp AB/BA liên tiếp, mọi cặp được giữ; CPU chỉ update(), quiet-start giữ đủ5slot. Hai phía runtime identical sau revert: chênh lệch là quan sát của hộp, không tuyên bố tối ưu. CPU gate provisional; Claude chạy lại4+4pairs trên host yên tĩnh khi merge, lần đó quyết định gate. Không dùng SwiftShader để đo perf.')
else:lines.append('Pending quiet pairs; không tuyên bố đạt CPU gate.')
section('Base-vs-final tests')
rows=[]
for label in ['base-e3-all','e3-final-all','e3-final-strict']:
 d=optional('tests/'+label+'.json')
 if d:rows.append([label,d['complete'],d['completed'],*[d['counts'][k]for k in ['tests','pass','fail','skipped','todo']]])
lines.append(table(['Run','Complete','Files','Tests','Pass','Fail','Skip','TODO'],rows))
comp=optional('analysis/test-comparison.json')
if comp:
 lines.append(table(['New failures','Inherited','Resolved','Missing base files','Pass comparison'],[[len(comp[k])for k in ['new','inherited','resolved','missingBaseFiles']]+[comp['pass']]]))
 lines.append(table(['New failure name'],[[s]for s in comp['new']]))
 lines.append(table(['Inherited failure name'],[[s]for s in comp['inherited']]))
countdiff=optional('checks/test-count-differences.json')
if countdiff:lines.append('Chênh số pass/skip ở test cũ (asset lite đã có trong final copy): '+fmt(countdiff))
reprotest=optional('mapdata-repro-exit.json')
if reprotest:lines.append('Fresh `tests/mapdata_repro.test.mjs` with all attached inputs: exit '+str(reprotest['exit'])+'; raw TAP in `logs/mapdata-repro.log`.')
section('Shots')
shots=[]
for p in sorted((OUT/'shots').glob('*/summary.json')):
 d=read(p);shots.append([d['name'],d['pass'],len(d['pageerrors']),len(d['sameOriginFailed']['js']),len(d['sameOriginFailed']['glb']),[s['file'].replace('/work/evidence/','evidence/')for s in d['shots']]])
lines.append(table(['Shot','Entered / pass','JS errors','Failed JS','Failed GLB','PNG'],shots));lines.append('Cùng camera,640×360,time10; final là runtime nền đã revert. UI, xe động và trạng thái ánh sáng/bóng sau tải không được ghim identical từng pixel; cặp ảnh có độ sáng khác dù cùng time10 và runtime. Góc ref42 thấp bị tán cây che nhiều: ảnh chỉ xác nhận vào game, không chứng nhận nhìn thấy stripe; tọa độ/số stripe được kiểm bằng geometry node. Ghép trái base/phải final ở `evidence/quality/e3/{b7,b9,ref42}.png`. Không có visual/performance claim cho repair đã bị loại.')
section('Host handoff',
'Claude re-records `tools/qa/cityx_flagoff_expected.json` on the host at merge (RTX 4060 needed; whichever of WORLD1/E3 merges second re-records it); node-side hashes in `evidence/e3/geometry_hash.json`.',
'host still runs `tools/tour.mjs` and real-GPU shots at b7, b9 and ref 42 (−33.6,165.2).',
'Không chạy tools/diag.mjs trong hộp. Các tệp js/traffic.js, js/traffic_control.js, js/buildings_real.js, js/roadgraph.js và toàn bộ runtime khớp snapshot input. Không còn renumbering ở kết quả cuối.',
'**STATUS: NO-GO: không phần sửa nào sống sót floor; toàn bộ runtime đã revert.**')
(ROOT/'docs/E3_REPORT.md').write_text('\n\n'.join(lines)+'\n')
(OUT/'report-inputs.json').write_text(json.dumps({'floorRaw':floor['inputs'],'baseRaw':base['inputs'],'probeRaw':{k:v['inputs']for k,v in probes.items()},'runtimeIdentity':identity,'sourceBase':raw_manifest,'sourceFinal':final_manifest},indent=1))
print('report written',len(lines),'blocks')
