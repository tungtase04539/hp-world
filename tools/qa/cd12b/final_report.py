"""NO-GO report from sealed replay, diagnosis, TAP, suite and floor raw outputs.

No missing candidate coverage is inferred from the restored runtime. The
historical tables retain blank cells for measurements that were not run.
"""
import gzip, hashlib, json, re, statistics, subprocess, sys
from pathlib import Path
R=Path(__file__).resolve().parents[3];E=Path('/work/evidence');D=E/'e2a'
sys.path.insert(0,str(R/'tools/qa/cd10'))
from common import *
from traffic_cd9_analyze import summary,read,key
from analyze import compare
from traffic_cd9_tests import compare_runs

def number(x):
    if x is None:return '—'
    if isinstance(x,bool):return str(x)
    if isinstance(x,float):return f'{x:.2f}'
    return str(x).replace('|','/')
def table(headers,rows):
    return '\n'.join(['| '+' | '.join(headers)+' |','| '+' | '.join(['---']*len(headers))+' |']+['| '+' | '.join(number(v) for v in row)+' |' for row in rows])
def tap(path):
    with gzip.open(path,'rt') as f:s=f.read()
    counts={k:int(v[-1]) if (v:=re.findall(r'^# '+k+r' (\d+)\s*$',s,re.M)) else None for k in ['tests','pass','fail','skipped','todo']}
    return dict(counts=counts,failed=re.findall(r'^not ok \d+ - (.*)$',s,re.M),sha256=hashlib.sha256(path.read_bytes()).hexdigest())
def get_diagnosis():
    cells=[]
    for t,b in [(3,25),(1,25),(1,10),(3,10),(1,22)]:
        path=D/f'diagnosis-base-r2/t{t}-b{b}.json.gz';d=read(path)
        raw=read(E/f'base-repro/harness/t{t}-b{b}.json.gz')['cells'][0]
        d['validation']={name:d[name]==raw[field] for name,field in [('nativeMax','nativeMaxStationary'),('cycleSamples','cycleSamples'),('overlapSamples','overlapSamples')]}
        cells.append(d)
    save(D/'diagnosis.json.gz',{'cells':cells,'metric':'longest continuous same-agent same-junction owners membership, all junctions; after every prepare and update; end includes first observed removal boundary','readOnlyValidation':all(all(d['validation'].values()) for d in cells)})
    return cells

def generate():
    # Recompute summaries from each individual frozen raw file.
    base=summary('cd9',Path('/work/attach/CD10/cd9/src-own'))
    floor=summary('e2a-cd11-floor',Path('/work/attach/E2a-in/cd11-final'))
    candidate=summary('e2a-probe-a');ab=compare(base,candidate)
    floorAB=compare(base,floor)
    diagnosis=get_diagnosis();repro=read(D/'reproduction.json.gz');decision=read(D/'decision.json')
    targets=[]
    for d in diagnosis:
        t,b=d['tier'],d['index'];new=read(D/f'diagnosis-candidate-a/t{t}-b{b}.json.gz')
        old=next(r for r in base['harness'] if (r['tier'],r['index'])==(t,b));c=next(r for r in candidate['harness'] if (r['tier'],r['index'])==(t,b))
        targets.append(dict(tier=t,index=b,ownerBase=d['max'],ownerCandidate=new['max'],ownerDelta=new['max']-d['max'],unsignalBase=d['maxUnsignalled'],unsignalCandidate=new['maxUnsignalled'],maxBase=old['max'],maxCandidate=c['max'],maxDelta=c['max']-old['max'],episodesBase=old['episodes'],episodesCandidate=c['episodes'],episodesDelta=c['episodes']-old['episodes'],cyclesBase=old['cycleSamples'],cyclesCandidate=c['cycleSamples'],cyclesDelta=c['cycleSamples']-old['cycleSamples']))
    tests={name:tap(D/f'tests/{name}.tap.gz') for name in ['release-base','candidate-a-r2']}
    testResult=None
    a=E/'tests/base-e2a-all.json';b=E/'tests/e2a-final-all.json';strict=E/'tests/e2a-final-strict.json'
    if a.exists() and b.exists():testResult=compare_runs(read(a),read(b))
    water=read(D/'waterbfs.json') if (D/'waterbfs.json').exists() else None
    waterImage=read(D/'waterbfs-image-hashes.json') if (D/'waterbfs-image-hashes.json').exists() else None
    recheck=read(D/'roadprobe-recheck.json') if (D/'roadprobe-recheck.json').exists() else None
    if recheck:
        for row in recheck['runs']:row['tap']=tap(Path(row['log']))
    changed=subprocess.check_output(['git','diff','--name-only','17c7750','--'],cwd=R,text=True).splitlines()
    protected=['js/traffic_control.js','js/traffic.js','js/roadnet.js','js/mapdata.js','js/buildings_real.js','tools/process_osm.mjs','tools/qa/cd10']
    restored=subprocess.run(['git','diff','--quiet','17c7750','--',*protected],cwd=R).returncode==0
    out={'decision':decision,'targets':targets,'probe':ab,'floorCrossCheck':floorAB,'tests':tests,'testComparison':testResult,'strict':read(strict) if strict.exists() else None,'waterbfs':water,'waterImage':waterImage,'roadprobeRecheck':recheck,'runtimeRestored':restored,'changedTrackedFiles':changed,'reproduction':repro,'invariant':{'run':False,'violations':None,'reason':'candidate failed probe floor; no full run allowed'},'cpu':{'run':False,'reason':'no retained repair'},'fullMatrix':{'run':False,'reason':'candidate rejected at probes'}}
    save(D/'analysis.json.gz',out)
    text=['# E2a — CD12-B: release junction ownership','',
          '**STATUS: NO-GO.** Một ứng viên được đo rồi revert bằng commit thật. T3 b25 vượt floor; không giữ sửa runtime. Kiểm thử lỗi trên base và probe đầy đủ của ứng viên được lưu.','',
          'Base host được giao `3c347219` (noibo); hộp nhập lịch sử phẳng tại `17c7750`. Không có ref `noibo` để chạy lệnh nguyên văn: kiểm byte các đường dẫn bảo vệ dùng `17c7750`. Không push, không cài dependency, không chạy Chrome/GPU.','',
          'Nguồn số liệu: script này đọc từng raw harness/headline của CD9 và CD11, các replay E2a, diagnosis và TAP. `e2a/analysis.json.gz` giữ kết quả có cấu trúc. Dấu — là chưa đo, không phải 0.','',
          '## Diagnosis','',
          f'Replay `base-repro`: {sum(r["equal"] for r in repro["files"])}/{len(repro["files"])} tệp khớp mọi trường xác định với CD11 final, gồm hai headline và sidecar. Chỉ loại provenance / wall time đúng logic CD10. Toàn bộ floor CD11/CD9 có {len(floorAB["changes"])} scalar khác nhau.','',
          'Owner-hold: thời gian liên tục một agent thuộc Set owners của một junction, lấy cực đại của cell trên **mọi junction**. Theo dõi sau mỗi prepare và mỗi update; dùng grantAt cùng tick để đặt mốc admission và đóng khoảng tại lần đầu thấy removal. Thay movement identity phân biệt release/re-admission trong cùng update. Cột không đèn được báo riêng, không thay định nghĩa chính. Đây là phép đo ownership, khác stationary.','',
          'OBB thân xe dùng heading và nửa chiều dài thực; kiểm OBB–đĩa cho từng member tại margin 0/2. Bản raw `e2a/diagnosis.json.gz` liệt kê từng owner >120 s, agent id/type, junction/members, approach/next/chain, actual e/dir/s, controlPassed, v, body containment, tất cả điều kiện release thất bại, front cùng junction đang bị giữ và exitRoom free/need/tail. Snapshot mỗi 5 s sau ngưỡng, membership quan sát mỗi prepare/update. `ownerExit` là routeFor từ next hiện tại; nó không tự đại diện cho exit đã cam kết khi agent đã đổi route.','',
          f'Đối chứng sidecar: {sum(all(d["validation"].values()) for d in diagnosis)}/{len(diagnosis)} ô có native stationary max, cycleSamples và overlapSamples khớp raw frozen harness. Không gọi conflict cache runtime từ chẩn đoán.','']
    outside=[]
    for d in diagnosis:
        for e in d['episodes']:
            if any(not s['body']['margin2'] for s in e['samples']):outside.append((d,e))
    text += ['Tại T3 b25, owner rời hộp nhưng giữ chain cũ được tái hiện. Nó có thể đi xa khỏi nút, trong khi movementPosition trả 0 vì actual ref không còn thuộc chain; điều kiện exited vẫn yêu cầu last link. Các owner cực đại khác còn thân xe trong hộp. T1 b10 không có owner >120 s nào đã ra ngoài margin 2 trong các snapshot; vì thế mục tiêu giảm cực đại ở đó không được chứng minh bằng riêng release ngoài hộp.','']
    text += [table(['ô','owner ngoài hộp','hold s','junction','approach','chain'],[[f'T{d["tier"]} b{d["index"]}',e['id'],e['duration'],f'{e["junction"]["x"]},{e["junction"]["z"]}',e['samples'][0]['movement']['approach'],e['samples'][0]['movement']['chain']] for d,e in outside]),'']
    historical=[e for d in diagnosis if (d['tier'],d['index'])==(3,25) for e in d['episodes']]
    exact=[e['id'] for e in historical if abs(e['duration']-608)<.1]
    text += [f'T3 b25: {sum(e["duration"]>=608 for e in historical)} khoảng giữ ≥608 s; episode đúng 608 s ±0,1 s: {exact or "không có"}. Không gọi một đoạn 608 s tùy ý là tái hiện chính xác episode lịch sử.','',
          '### Mỗi owner >120 s ở hai ô chẩn đoán','',
          'Bảng lấy snapshot đầu tiên sau ngưỡng; raw giữ các snapshot tiếp theo và toàn bộ thông tin các xe bị giữ. m0/m2 ghi giao thân xe với vùng.','']
    rows=[]
    for d in diagnosis:
        if (d['tier'],d['index']) not in [(3,25),(1,10)]:continue
        for e in sorted(d['episodes'],key=lambda e:-e['duration']):
            s=e['samples'][0];o=s['owner'];m=s['movement'];j=e['junction']
            rows.append([f'T{d["tier"]} b{d["index"]}',e['id'],e['type'],f'{j["x"]:.2f},{j["z"]:.2f}',f'{j["memberCount"]}/{j["signal"]}',e['duration'],f'{m["approach"]}/{m["next"]}/{m["chain"]}',f'{o["e"]}/{o["dir"]}/{o["s"]:.3f}',o['controlPassed'],o['v'],f'{s["body"]["margin0"]}/{s["body"]["margin2"]}',', '.join(s['failures']),'; '.join(f'{a["id"]}: {number(a["exit"]["free"])}/{number(a["exit"]["need"])}' for a in s['held']) or '—'])
    text += [table(['ô','id','type','junction','members/signal','hold s','approach/next/chain','e/dir/s','passed','v','m0/m2','release fails','held id:free/need'],rows),'',
          '## Piece ledger','',
          table(['hash','piece','trạng thái','bằng chứng'],[['e3a18ac','QA + diagnosis draft','giữ','e2a/diagnosis.json.gz; reproduction.json.gz'],['67092be','release theo OBB + actual lane + committed exit storage','reverted','e2a-probe-a/; e2a/rejected/67092be-exit-clearance.patch.gz'],['50957aa','git revert 67092be','giữ','runtime trở về input'],['6446257','QA tổng hợp raw','giữ','final_report.py'],['1d4d7b7','QA source binding','giữ','e2a/integrity.json'],['57abf4b','fixture + TODO đã bị loại','giữ','release-base TAP; không tuyên bố sửa lỗi']]),'',
          'Ứng viên không chỉ bỏ owner theo vị trí: đòi OBB ra khỏi toàn bộ margin 2, rear trên actual edge ra khỏi hộp, khoảng trống actual lane ≥body+gap và exit đã cam kết còn release distance+body+gap sau khi trừ tails/pending. Guard giữ ownersTowards nếu owner còn đóng góp true. Không sửa exitArm, pedestrian exclusion, traffic.js hay roadnet. Không có ứng viên thứ hai.','',
          'Fixture tìm arm theo hướng hình học trên graph tổng hợp, không ghim edge/ref/control-key. Ca off-chain có thân ngoài hộp và exit trống thất bại trên base, đạt trên candidate. Hai lượt fixture ban đầu có lỗi setup; `candidate-a.tap.gz` được giữ nhưng không dùng làm red-green proof. Cặp có hiệu lực là `release-base.tap.gz` / `candidate-a-r2.tap.gz`, cùng assertion đã sửa.','',
          table(['TAP','tests','pass','fail'],[[n,t['counts']['tests'],t['counts']['pass'],t['counts']['fail']] for n,t in tests.items()]),'',
          'Regression còn trong cây dưới TODO + skip với số đo ứng viên bị loại; skip tránh shared whole-suite runner đếm assertion TODO chưa sửa thành failure mới. Assertion hoạt động nằm trong TAP và patch bị loại. Không giữ safety test từ repair đã revert.','',
          '### Probe gate','',
          f'Probe đã đo {ab["counts"].get("harness",0)} harness và {ab["counts"].get("headline",0)} headline cells. gateWorse: {len(ab["gateWorse"])}. DMeanFailures: {len(ab["DMeanFailures"])} với {len(ab["DMeans"])} mean đủ ba seed; không được diễn giải empty means thành pass.','',
          table(['kind','cell','metric','base','candidate','delta'],[[x['kind'],x['cell'],x['metric'],x['before'],x['after'],x['after']-x['before']] for x in ab['gateWorse']]),'',
          'T3 b25 tăng cycleSamples vượt 10%; không xin noise waiver cho bất kỳ delta nhỏ nào, không cần seed thứ hai để cứu một ứng viên đã trượt lớn. Full 66-job matrix, invariant và CPU không chạy vì floor thất bại ở probes. Không có repair giữ lại để export trong pieces/. Patch bị loại nằm riêng trong e2a/rejected/.','',
          '## Five-cell target','',
          table(['ô','owner base','owner cand','Δ owner','max base','max cand','Δ max','episodes base','episodes cand','Δ episodes','cycles base','cycles cand','Δ cycles'],[[f'T{x["tier"]} b{x["index"]}',x['ownerBase'],x['ownerCandidate'],x['ownerDelta'],x['maxBase'],x['maxCandidate'],x['maxDelta'],x['episodesBase'],x['episodesCandidate'],x['episodesDelta'],x['cyclesBase'],x['cyclesCandidate'],x['cyclesDelta']] for x in targets]),'',
          table(['ô','owner không đèn base','candidate'],[[f'T{x["tier"]} b{x["index"]}',x['unsignalBase'],x['unsignalCandidate']] for x in targets]),'',
          'Candidate owner-hold giảm tại T3 b25 nhưng T1 b10 không đổi. Đây không phải PARTIAL vì floor đã trượt. Sau revert, runtime bằng input; không gán số probe candidate cho final đã revert.','',
          '## 54-cell harness: CD9/CD11 floor và probe','']
    cm={key('harness',r):r for r in candidate['harness']}
    text += [table(['T','b','max base','cand','Δ','ep base','cand','Δ','cycles base','cand','Δ','safety base','cand'],[[r['tier'],r['index'],r['max'],(c:=cm.get(key('harness',r),{})).get('max'),c.get('max',r['max'])-r['max'] if c else None,r['episodes'],c.get('episodes'),c.get('episodes',r['episodes'])-r['episodes'] if c else None,r['cycleSamples'],c.get('cycleSamples'),c.get('cycleSamples',r['cycleSamples'])-r['cycleSamples'] if c else None,r['safety'],c.get('safety')] for r in base['harness']]),'', '## 36-cell headline: CD9/CD11 floor và probe','']
    cm={key('headline',r):r for r in candidate['headline']}
    text += [table(['min','T','seed','area','max base','cand','Δ','ep base','cand','cycles base','cand'],[[r['minutes'],r['tier'],r['seed'],r['area'],r['lock']['max'],(c:=cm.get(key('headline',r),{})).get('lock',{}).get('max'),c['lock']['max']-r['lock']['max'] if c else None,r['lock']['episodes'],c.get('lock',{}).get('episodes'),r['lock']['cycleSamples'],c.get('lock',{}).get('cycleSamples')] for r in base['headline']]),'', '## Three-seed D means','', 'Chỉ floor có đủ ba seed. Candidate chỉ probe một seed mỗi tier nên không chứng nhận gate D. Area 0=Centre, 1=Điện Biên Phủ, 2=Cầu Đất.','']
    rows=[]
    for minutes in [15,30]:
        for tier in [1,3]:
            for area in range(3):
                rs=[r for r in base['headline'] if (r['minutes'],r['tier'],r['area'])==(minutes,tier,area)]
                for metric in rs[0]['D']:rows.append([minutes,tier,area,metric,statistics.mean(r['D'][metric] for r in rs),None])
    text += [table(['min','T','area','metric','CD9/CD11 mean','candidate mean'],rows),'', '## Owner safety','',
          'Unit candidate đạt các ca giữ body còn trong hộp, exit cam kết bị chặn, actual lane bị chặn, ownersTowards giữ nguyên và following compatibility. Đây là fixture hạn chế, không thay thế invariant mô phỏng. Không chạy tools/qa/cd12b/owner_safety.mjs vì ứng viên đã trượt probe; e2a/owner-safety.json.gz ghi run=false, violations=null; không báo 0 violations.','']
    hs=[r['safety'] for r in candidate['harness']];hl=[v for r in candidate['headline'] for v in r['safety'].values()]
    text += [f'Frozen observer probe: harness safety tổng={sum(hs)}, max={max(hs,default=0)}; headline safety fields tổng={sum(hl)}, max={max(hl,default=0)}. Đây là coverage probe, không phải full matrix.', '', '## CPU per tier and area','',
          table(['TIER','Centre','Điện Biên Phủ','Cầu Đất','pooled'],[[1,None,None,None,None],[2,None,None,None,None]]),'',
          'Không chạy CPU pairs cho repair đã bị loại; không đưa kết luận perf. Runtime final được kiểm byte bằng input. Gate CPU host vẫn cần đo khi có repair hợp lệ.','', '## Base vs final tests','']
    for name in ['base-e2a-all','e2a-final-all','e2a-final-strict']:
        p=E/f'tests/{name}.json'
        if p.exists():
            t=read(p);text += [f'{name}: complete={t["complete"]}, files={t["completed"]}/{t["files"]}, counts `{json.dumps(t["counts"])}`.','']
    if testResult:
        text += [f'Comparison pass={testResult["pass"]}; new failures={len(testResult["new"])}, inherited={len(testResult["inherited"])}, resolved={len(testResult["resolved"])}, missing base files={len(testResult["missingBaseFiles"])}.','']
        if testResult['new']:text += ['New failure names:','',*[f'- `{x}`' for x in testResult['new']],'']
    if recheck:
        text += ['Roadprobe recheck lúc functional jobs đã kết thúc (không thay kết quả whole-suite gốc):','',table(['source','exit','tests','pass','fail'],[[r['label'],r['exit'],r['tap']['counts']['tests'],r['tap']['counts']['pass'],r['tap']['counts']['fail']] for r in recheck['runs']]),'']
    if waterImage:text += [f'waterbfs PNG byte-identical={waterImage["equal"]}; hashes trong e2a/waterbfs-image-hashes.json. Đây là kiểm artifact BFS, không phải ảnh game.','']
    if water:text += [f'waterbfs base/final output identical={water["equal"]}; exits={[x["exit"] for x in water["runs"]]}. Raw: e2a/waterbfs-*.log.gz.','']
    text += [f'Protected runtime diff against flattened input empty={restored}. Ref noibo absent locally; do not claim that literal command executed.','',
          '## Timing and limitations','',
          'Snapshot candidate được seal khi repair còn trong working tree: manifest revision trỏ commit QA trước đó, nhưng SHA256 traffic_control.js trong manifest khớp chính xác blob của repair commit 67092be; e2a/integrity.json ghi đối chiếu. Không dùng riêng tên commit trong manifest làm bằng chứng source.', '',
          'Đã khởi chạy replay và base suite ở đầu lượt. Diagnosis/draft commit trễ mốc T+45 và checkpoint đầu trễ T+75; không che việc trễ checkpoint. Commit diagnosis đầu gộp draft report với QA, không đúng yêu cầu tách commit; không sửa lịch sử, các commit báo cáo sau được tách riêng. Quyết định reject/revert trước mốc chọn T+95. Sau đó chỉ hoàn tất probe đã chạy, whole/strict checks và báo cáo; không bắt đầu biến thể hoặc full simulation mới.','',
          '## Still open','',
          '- E2a: chưa có repair sống qua floor; owner trong hộp và blocked exit vẫn cần giải quyết.',
          '- E2b: pedestrian exclusion bởi first same-direction exitArm — không thử, không sửa.',
          '- E3: ref 42 stop line / roadnet — không thử, không sửa.',
          '- Host diag/tour và ảnh do Claude chạy tại merge; không có kết quả hình ảnh từ hộp.','',
          'STATUS: NO-GO: ứng viên làm xấu floor T3 b25 và đã revert.','']
    (R/'docs/E2a_REPORT.md').write_text('\n'.join(text))
    print(json.dumps({'gateWorse':len(ab['gateWorse']),'counts':ab['counts'],'restored':restored,'testComparison':testResult and {k:testResult[k] for k in ['complete','pass','new']},'report':str(R/'docs/E2a_REPORT.md')}))
if __name__=='__main__':generate()
