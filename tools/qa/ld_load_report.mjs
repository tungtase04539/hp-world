import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const out='C:/Users/Admin/hp-world-work/phaseD/ld/evidence-load';
const read=p=>{const b=fs.readFileSync(path.join(out,p));return (b[0]===255&&b[1]===254?b.toString('utf16le'):b.toString('utf8')).replace(/^\uFEFF/,'');};
const before=JSON.parse(read('base-control.json')),after=JSON.parse(read('after-control.json'));
const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
const rows=[];
for(const quality of ['lite','full']){
  const b=before.filter(r=>r.quality===quality),a=after.filter(r=>r.quality===quality);
  if(b.length!==3||a.length!==3)throw Error('Need exactly three before/after samples for '+quality);
  const summary=list=>Object.fromEntries(['bodyBytes','transferBytes','requestCount','readyMs','playableMs'].map(k=>[k,median(list.map(r=>r[k]))]));
  const x=summary(b),y=summary(a),bodyChangePct=100*(y.bodyBytes/x.bodyBytes-1),timeChangePct=100*(y.playableMs/x.playableMs-1);
  const numericalGate=(bodyChangePct<=-15&&timeChangePct<=5)||(timeChangePct<=-15&&bodyChangePct<=5);
  rows.push({quality,before:x,after:y,bodyChangePct,timeChangePct,numericalGate,quietWindow:[...b,...a].every(r=>r.quietWindow===true),samples:{before:b.map(({sample,bodyBytes,transferBytes,requestCount,readyMs,playableMs,errors})=>({sample,bodyBytes,transferBytes,requestCount,readyMs,playableMs,errors})),after:a.map(({sample,bodyBytes,transferBytes,requestCount,readyMs,playableMs,errors})=>({sample,bodyBytes,transferBytes,requestCount,readyMs,playableMs,errors}))}});
}
const tests={};
for(const p of ['base-net-controlled.log','after-net-direct.log','after-net.log','final-net.log','base-pages-wave7.log','after-pages-wave7.log','ld-unit.log'])if(fs.existsSync(path.join(out,p))){
  const s=read(p),count=k=>Number(s.match(new RegExp('(?:ℹ |# )'+k+' (\\d+)'))?.[1]??NaN);
  tests[p]={tests:count('tests'),pass:count('pass'),fail:count('fail'),skip:count('skipped'),failureLocations:s.split(/\r?\n/).filter(l=>l.startsWith('test at '))};
}
const result={status:rows.every(r=>r.numericalGate&&r.quietWindow)?'PASS':'FAIL — performance not certified',rows,tests};
fs.writeFileSync(path.join(out,'measurement-summary.json'),JSON.stringify(result,null,2));
if(process.argv.includes('--handoff')){
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
  const commit=git('rev-parse','HEAD');
  const base='4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481';
  if(git('status','--porcelain'))throw Error('Commit the reviewed work before generating the final handoff');
  const committedHash=createHash('sha256').update(['js/assets.js','js/boot.js','js/ui/firstload.js'].map(p=>execFileSync('git',['show','HEAD:'+p],{encoding:'utf8'}).replace(/\r\n/g,'\n')).join('\n')).digest('hex');
  if(committedHash!==after[0].sourceHash)throw Error('Measured runtime hash does not match the handoff commit');
  const artifacts={};
  for(const f of ['streaming.json','pages-dry.build.json','build-result.json'])if(fs.existsSync(path.join(out,f)))artifacts[f]=JSON.parse(read(f));
  const samples=[];
  for(const r of rows)for(const side of ['before','after'])for(const s of r.samples[side])samples.push(`| ${r.quality} | ${side} ${s.sample} | ${s.bodyBytes} | ${s.transferBytes} | ${s.requestCount} | ${s.readyMs.toFixed(1)} | ${s.playableMs.toFixed(1)} | ${s.errors.length} |`);
  const testRows=Object.entries(tests).map(([f,t])=>`| ${f} | ${t.tests} | ${t.pass} | ${t.fail} | ${t.skip} |`).join('\n');
  const preUnit=fs.existsSync(path.join(out,'after-control-pre-unit.json'))?JSON.parse(read('after-control-pre-unit.json')):[];
  const stream=artifacts['streaming.json'];
  const build=artifacts['pages-dry.build.json'];
  const runtimeHash=after[0].sourceHash;
  fs.writeFileSync(path.join(out,'source-hashes.json'),JSON.stringify({base,files:['js/assets.js','js/boot.js','js/ui/firstload.js'],before:before[0].sourceHash,after:runtimeHash},null,2));
  const report=`# LD-LOAD — báo cáo bàn giao 25/10/2026

Commit: \`${commit}\`, nhánh ld-load. BASE thật cố định: \`${base}\`. Worktree: C:/Users/Admin/hp-world-work/phaseD/ld/wt-load. Không rebase, push, phát hành hoặc đổi cloud/production. Không gọi tác tử con/DeepSeek.

**Kết luận: FAIL mục tiêu tối ưu; không chứng nhận perf hoặc sẵn sàng demo.** Giữ phần streaming/dedup/retry/UI an toàn có ích theo LD_PLAN. C2 và owner quyết sau.

## Tệp đổi

${git('diff','--name-only',base,commit).split('\n').map(p=>'- '+p).join('\n')}

## Trước → sau

Preload desktop 950 m và pool theo mobile → preload 320 m (data 220 m), pool theo LITE/TIER. Giữ def.preload và hint bắt buộc Nhà hát/Lê Chân, model gần spawn, full/lite, IP_REMOVED/lmReplaced và ASSETS_SHA 6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae. Không bỏ công trình, không sinh asset, không đổi world/main/device/SW/manifest. Hint của model defer được dùng lại, request in-flight khử trùng nhưng place vẫn riêng. Request timeout 60 s, worker chết chuyển fallback, lỗi không bị cache; giữ 3 lượt/bản, backoff 2/8 s, lite lỗi→full. Nhường task trước parse.

Màn chờ ghi số model gần, body GLB nhận đủ và retry/lỗi; catalog 936/257 MiB được ghi rõ là tối đa tải dần, không phải dung lượng trước playable. Generator assetsizes chia 1024² nên nhãn đã sửa MB→MiB. Boot profile hoặc một GLB trong cache không chứng minh cache đủ/đúng SHA. Không đổi boot.finish/readiness hoặc quyền mở Bắt đầu.

## Profile và phương pháp

Chrome ${after[0].browser}; GPU thật ${after[0].gpu}; __hp.tier=1 lite và 3 full. Viewport 390×844 (hasTouch) / 1366×768. Mỗi batch một browser mới, ba context sạch; HTTP cache disabled, serviceWorkers blocked; HTTP loopback 127.0.0.1:9930, unthrottled, không gzip. Không phải WAN; không xóa cache OS/driver/GPU. Mọi Chrome/diag/tour qua gpulock + tools/qa/ld_load.sh; server/Chrome thuộc harness đóng bằng finally và trap. Asset thiếu phục vụ từ git object đúng pin sang evidence, không tải production.

Playable = sau boot-ready và thao tác UI chọn ngoại hình/bấm Bắt đầu, đóng nhắc xoay máy/hội thoại, W thật dịch nhân vật >0,05 m trong XZ. Thời gian tính từ navigation, gồm thao tác harness và nhịp polling; không lấy thời điểm __hp xuất hiện hay title ẩn làm điều khiển được. Đã loại bộ before.json/after.json cũ chỉ đo title-hidden khỏi cổng; giữ chúng làm thăm dò, không xóa mẫu.

Body = byte response body server đã đẩy vào đường ghi HTTP trước ranh playable; transfer = body + response HTTP header đã serialize. Có thể gồm byte đang đệm socket; không đo packet/TCP/TLS/request header hoặc client receive hoàn toàn. Request = mọi request server nhận trước ranh đó, gồm request còn dở. Raw từng request có mốc/byte/status trong JSON; không gọi bytes 12 s là tổng tải. Không đo hoặc tuyên bố cold-load đối thủ.

Nguồn BASE phục vụ từ git show đúng ba module thay đổi; các module khác giữ BASE. SHA256 bundle ba module chuẩn hóa LF trước: ${before[0].sourceHash}; sau: ${runtimeHash}. HEAD lúc lấy số sau chưa commit, vì vậy sourceHash là chứng cứ nối số đo tới commit cuối. Các suite Pages ban đầu thiếu esbuild; đã cài đúng 0.28.2 ngoài worktree và chạy lại, không nới test.

**Không có quiet window**, máy còn job CPU/GPU khác. Số chỉ có giá trị functional/thăm dò; không quy thay đổi thời gian thành tác dụng mã.

| Chất lượng | Median body trước→sau B | Median transfer trước→sau B | Median playable trước→sau ms | Δ body | Δ thời gian |
|---|---:|---:|---:|---:|---:|
${rows.map(r=>`| ${r.quality} | ${r.before.bodyBytes} → ${r.after.bodyBytes} | ${r.before.transferBytes} → ${r.after.transferBytes} | ${r.before.playableMs.toFixed(1)} → ${r.after.playableMs.toFixed(1)} | ${r.bodyChangePct.toFixed(3)}% | ${r.timeChangePct.toFixed(2)}% |`).join('\n')}

Cổng: giảm ≥15% byte hoặc thời gian mà chỉ số kia tăng ≤5%. ${rows.map(r=>r.quality+': '+(r.numericalGate?'đạt điều kiện số học, chưa được chứng nhận vì thiếu quiet window':'không đạt điều kiện số học')).join('; ')}. Không loại mẫu/nới ngưỡng. BASE hiện dùng công trình thủ tục cho phần lớn hint; lechan/N1 gần spawn là phần nặng vẫn cần giữ. Tối ưu sâu hơn world/HLOD/character hoặc gzip hosting nằm ngoài quyền ghi, không lén thay để lấy số.

| Profile | Cặp/mẫu | Body B | Response transfer B | Request | Boot-ready ms | Playable ms | JS error |
|---|---|---:|---:|---:|---:|---:|---:|
${samples.join('\n')}

Lượt after trước khi sửa đúng đơn vị MB→MiB được giữ trong after-control-pre-unit.json (hash ${preUnit[0]?.sourceHash || 'n/a'}); không trộn với số của mã bàn giao. Đã đo lại đủ ba mẫu mỗi quality vì mã hiển thị đổi. Mọi mẫu lượt cũ:

| Quality | Mẫu | Body B | Transfer B | Request | Playable ms |
|---|---:|---:|---:|---:|---:|
${preUnit.map(s=>`| ${s.quality} | ${s.sample} | ${s.bodyBytes} | ${s.transferBytes} | ${s.requestCount} | ${s.playableMs.toFixed(1)} |`).join('\n')}

## Lệnh và kết quả thật

| Log / suite | Test | Pass | Fail | Skip |
|---|---:|---:|---:|---:|
${testRows}

- node --test --test-concurrency=1 tests/ld_load.test.mjs: preload theo entry/quality/data, stream dùng lại hint, dedup giữ place riêng, retry hữu hạn/lite→full, timeout giải phóng queue, worker chết/fallback, cache hỏng/profile cũ không ẩn note, ready không mở sớm.
- node --test --test-concurrency=1 tests/pages/*.test.mjs tests/wave7*.test.mjs, NODE_PATH trỏ qa-deps/node_modules, ESBUILD_WORKER_THREADS=0. W7D-14 skip có sẵn vì thiếu audit/facade_fp.json trong sparse checkout; không sửa/xóa/skip test để xanh, không ghi audit ngoài allowlist.
- node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs. BASE lặp đúng lệnh qua tools/qa/ld_load_base_tests.mjs, tạm đặt đúng ba tệp authorized về BASE và luôn khôi phục byte sau bằng finally. BASE 420 pass/1 fail roadprobe thời gian. Lượt final 419 pass/2 fail tại entrypoint.test.mjs:76,97 khóa bán kính/pool/danh sách request cũ. Hai lỗi này do chính sách LD được duyệt; không sửa test chung ngoài allowlist, không coi suite đỏ là xanh. Lượt after-net-direct còn lỗi nametags cấp phát/roadprobe; focused nametags đạt, final cả hai đạt mà không sửa mã/test hay miễn lỗi. Log giữ đầy đủ, không lấy lần đạt thay việc ghi lần lỗi.
- node --check tám JS/MJS đổi: 8 tệp, 0 lỗi; git diff --check đạt. Bash syntax kiểm trong syntax-sh.log.
- node tools/qa/gpulock.mjs run --gpu dgpu -- bash tools/qa/ld_load.sh base-control / after-control: 3 cặp mỗi quality, 12 lượt 0JS; after 0 request 404. Phần browser cache lạnh được tái tạo, không gán quiet window.
- node tools/qa/gpulock.mjs run --gpu dgpu -- bash tools/qa/ld_load.sh final diag: lite/full exit 0, 0JS, bất biến đạt. Log final-diag-lite/full.log. Bổ sung cuối kiểm source hash bằng sau-control/streaming/tour.
- node tools/waterbfs.mjs chạy từ evidence: cả 5 bến tới được, PNG/log ngoài Git. Không chạm server queue nên không chạy server suite không liên quan; queue fetch được test riêng.
- node tools/qa/gpulock.mjs run --gpu dgpu -- bash tools/qa/ld_load.sh streaming functional: ${stream ? stream.map(r=>r.quality+': '+JSON.stringify(r.functional)+'; JS='+r.errors.length+'; 404='+r.notFound.length).join('\n  ') : 'CHƯA CÓ KẾT QUẢ — không được nhận PASS'}.
- Tour lite/full: cả hai exit 0, NO JS ERRORS; 27 ảnh mỗi quality, đã xem đủ 54 ảnh qua sáu contact sheet. Có góc cây/vật thể che địa danh; ảnh THCS Ngô Quyền không đủ xác nhận công trình. Không dùng các góc này để chứng nhận chất lượng công trình; LOAD không đổi world/cây/ánh sáng. Xem final-tour-lite/full.log và thư mục final-tour-lite/full, lite/full-contact-1..3.jpg.
- HPW_NO_DEPLOY=1 node tools/build_pages.mjs --out <evidence>/pages-dry --json: ${build ? 'commit '+build.sha+', '+build.summary.files+' tệp, '+build.summary.totalMB+' MB; build-result='+JSON.stringify(artifacts['build-result.json']) : 'CHƯA CÓ KẾT QUẢ — không được nhận PASS'}.

## Artifact / giới hạn / tích hợp

Mọi artifact: C:/Users/Admin/hp-world-work/phaseD/ld/evidence-load/. Số chính: base-control.json, after-control.json, measurement-summary.json. Ảnh: base-control-*.png, after-control-*.png, streaming-*-loading.png, streaming-*.png, final-tour-lite/full/*.png; water_debug.png. Log test/diag/build/syntax giữ tại đây, không commit asset hoặc dependency QA.

Chưa đạt ≥15%; chưa có quiet window/WAN/điện thoại thật; không chứng nhận cold-cache SW/cdn/production. Hai test chính sách cũ còn đỏ, một test audit bị skip. Người gộp cần cập nhật kỳ vọng preload theo hợp đồng LD và chạy lại suite trên commit tích hợp; không dùng báo cáo nhánh thay chứng nhận bản gộp. Main không có API mới chờ collider/model defer; không thêm hook ở main/world hoặc đổi readiness. Mở sâu world streaming cần thiết kế/hook riêng ngoài gói này. Các hợp đồng D1/D14/D10/PHONE_API/solo giữ bất biến vì không sửa những đường đó; không thêm dependency runtime để chứng minh đã đọc.

Người gộp duy nhất còn phải chép docs/knowledge/10/LD_LOAD.md vào KNOWLEDGE.md §10 trong commit tích hợp theo LD_PLAN, giữ nguyên các nhật ký gói khác. Không sửa KNOWLEDGE.md chung trong job này. Rollback trước phát hành: git revert ${commit}. Không đánh dấu sẵn sàng mở demo; C2 và owner quyết.
`;
  fs.writeFileSync('C:/Users/Admin/hp-world-work/phaseD/ld/LD_LOAD_REPORT.md',report);
}
console.log(JSON.stringify(result,null,2));
