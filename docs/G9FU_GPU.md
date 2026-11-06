# G9FU — bàn giao T3 trên GPU thật (G9FUFUFUFUFUFUFU)

G9FUFUFUFUFUFUFU, 2026-11-06, base hộp `14d8490`: GPU proof, diag và lượt `g9_phone` có `source: 'host-run'` là **HOST-ONLY**, do Claude/chủ dự án chạy trên host. Lượt này không chạy INPUTS, gpulock, GPU driver, software driver, diag hoặc recorder PHONE trong hộp. Giữ `hardwareProof=false`, `phone.host.status='NOT_RUN'`, `phone.host.source='not-run'`, `executed=false`.

Trên host, chuẩn bị `assets/lechan.glb` từ `assets-storage`, bản lite, herokit fixture và Chrome/GPU thật theo kiểm INPUTS bên dưới. Chỉ recorder PHONE sau một lượt host thực tế mới ghi `source: 'host-run'`; chỉ REVIEW sau bốn ảnh GPU đã xem và diag đạt mới bật `hardwareProof`. Các kết quả hộp tiếp tục mang `source: 'box-run'`.

Polish hiện tại bỏ gate 601px của nút Thu tiền disabled: viền `--line`, không glow ở mọi chiều rộng; Nâng tầng vẫn primary. Bốn ảnh 390px VI/EN × ngày/đêm là baseline mới **chờ chủ dự án duyệt**, liệt kê trong [báo cáo G9FUFUFUFUFUFUFU](G9FUFUFUFUFUFUFU_REPORT.md). Bộ baseline 960px cũ được giữ nguyên; báo cáo ghi cả sai khác raster nhỏ giữa hai lượt độc lập và cặp desktop giữ nguyên trang giống byte. Các đoạn bên dưới ghi lại lịch sử trước lượt này và lệnh bàn giao host.

G9FUFUFUFUFUFU, 2026-11-06, base hộp `51a0aac`: đã chạy chính đoạn INPUTS dưới đây qua `node tools/qa/gpulock.mjs run --gpu dgpu --`; exit1 vì thiếu `assets/lechan.glb`. Kiểm kê cũng xác nhận thiếu bản lite, herokit fixture và cả ba đường thiết bị GPU. Driver bốn ảnh và diag chưa chạy, không có ảnh GPU mới; `hardwareProof=false`, STATUS PARTIAL. Log/preflight/syntax driver ở `/work/evidence/G9FUFUFUFUFUFU/gpu/`.

Không có đường chạy host từ hộp. `summary.phone.host` hiện là `NOT_RUN`, `source: 'not-run'`, `executed: false`; kết quả reviewer trước đó được giữ trong bản summary lịch sử ở `previousRecord.summary`. Chỉ lượt thực sự chạy trên host mới được ghi `source: 'host-run'` bằng recorder PHONE bên dưới. Lượt Chromium156 trong hộp đạt4/4, được ghi riêng `phone.source: 'box-run'`. Đã chụp/xem lại `candidate/phone/960x720-vi-day-populated.png`: nút Thu tiền ở két0đ dùng viền `--line`, không glow trên desktop (>600px). Cả28PNG390px giống nguyên byte baseline; chi tiết `docs/G9FUFUFUFUFUFU_REPORT.md`.

G9FUFUFUFUFU, 2026-11-06, base `46496108`: preflight hộp vẫn thiếu GPU, hai GLB Lê Chân và herokit fixture; T3/diag giữ PARTIAL và `hardwareProof=false`. `summary.phone.host` ghi kết quả **reviewer báo từ host**: 4/4 test, contrast min ngày 5,231 / đêm 5,616, shell 24 frame; không nhận lượt Chromium Linux trong hộp là lượt host. Runner nay thêm một PNG populated 960×720 sau journey mở 4 ô, với 8 card (két + 3 xe + 4 loại mua), kiểm bounds/chrome cố định, chỉ `#phoneScreen` cuộn và nút mua cuối chạm được. Bằng chứng lượt này ở `/work/evidence/G9FUFUFUFUFU/`.

Follow-up G9FUFUFUFU, 2026-11-06, base noibo `07d18462`: môi trường hiện tại vẫn chỉ là hp-box; T3, diag và lượt phone trên host chưa chạy. Bằng chứng kiểm lại input ở `/work/evidence/G9FUFUFUFU/environment.json`; summary giữ PARTIAL. Driver dưới đây ghi đúng thư mục `gpu/`, luôn giữ `hardwareProof=false` và trả `AWAITING_VISUAL_REVIEW` sau các cổng tự động. Chỉ bước REVIEW sau xem đủ bốn ảnh và diag mới bật bằng chứng phần cứng.

G9FUFUFU, 2026-11-05: hộp vẫn không có `/dev/dri`, `/dev/nvidia0` hay `/dev/nvidiactl`; thiếu cả `assets/lechan.glb`, `assets_lite/lechan.glb` và `audit/herokit_keep_v1.json`. T3 và diag **PARTIAL**, `jobs-out/G9FU/summary.json.hardwareProof=false`. Không tạo bốn frame phần cứng giả từ SwiftShader. Bằng chứng kiểm môi trường ở `/work/evidence/G9FUFUFU/`. Báo cáo G9FU cũ vẫn là lịch sử riêng.

Lệnh độc lập dưới đây dùng các helper có trong base (`pw.mjs`, `gpulock.mjs`), không cần `phone-shots/common.mjs`. Cần chạy trên host có GPU, đủ assets full và fixture herokit gốc. Smoke điện thoại là DOM-only, không thay bằng chứng T3.

Chạy tại gốc repo bằng Git Bash trên host Windows (diag dùng `launch.mjs`/ANGLE d3d11 của host). `CHROME_PATH` bắt buộc trỏ tới Chrome đã cài; `pw.mjs` dùng `PW_PATH` đã cấu hình hoặc bản Playwright có sẵn trong checkout. Không cài thêm gói, không dùng SwiftShader. Lệnh trích driver từ chính tài liệu này và giữ GPU lock cho cả bốn ảnh:

```sh
set -e
export CHROME_PATH='C:/Program Files/Google/Chrome/Application/chrome.exe'
mkdir -p jobs-out/G9FU/gpu
node --input-type=module <<'INPUTS'
import fs from 'node:fs';
import assert from 'node:assert/strict';
for (const file of [process.env.CHROME_PATH, 'assets/lechan.glb', 'assets_lite/lechan.glb', 'audit/herokit_keep_v1.json']) {
  assert.ok(file && fs.existsSync(file), 'Missing host input: ' + file);
}
INPUTS
node --input-type=module <<'EXTRACT'
import fs from 'node:fs';
const doc = fs.readFileSync('docs/G9FU_GPU.md', 'utf8');
const marker = '<!-- G9FU_HOST_DRIVER -->';
const fence = String.fromCharCode(96).repeat(3);
const source = doc.slice(doc.lastIndexOf(marker)).split(fence + 'js\n')[1].split(fence)[0];
fs.writeFileSync('jobs-out/G9FU/gpu/driver.mjs', source);
EXTRACT
node tools/qa/gpulock.mjs run --gpu dgpu -- node jobs-out/G9FU/gpu/driver.mjs > jobs-out/G9FU/gpu/driver.log 2>&1
```

Kỳ vọng: bốn frame `tier0-v2off.png`, `tier0-v2on.png`, `tier2-v2off.png`, `tier2-v2on.png` trong `jobs-out/G9FU/gpu/`. Mỗi frame có hai remote rider mặc áo trắng (shirt 11), trái là tier0; phải tier2 khi v2 bật. URL on có `?v2=1`, qaTier0 dùng Lambert/STD off, qaTier2 dùng Standard/STD on. Off là cả hai tier0 làm đối chứng. Ghi renderer thật, TIER/STD, shader/page/console/request errors và `renderer.info.render.calls` của toàn scene trong một render(). Mỗi cặp on/off phải bằng draw calls, không có lỗi compile/link, nửa trái bằng pixel đối chứng, nửa phải khác rõ về sơn/ánh kim/emissive. Xem cả bốn ảnh, kiểm áo vẫn trắng và màu xe đúng; khác pixel chỉ là cổng máy. Driver không đo FPS và giữ `hardwareProof=false` tới khi đã xem ảnh và chạy diag.

Đây là cảnh cô lập dùng chính createRemoteAvatars, không phải full-world hay xác nhận hai kết nối WebSocket thật. Wire đã có test riêng. Host cần thêm hai client game với tài khoản/xe đã commit nếu muốn nghiệm thu luồng mạng trọn vẹn. Khi có phone-shots/common.mjs gốc, giữ cùng renderer/camera/appearance/clock này khi dùng helper; không nhận ảnh màn tiêu đề là ảnh remote riders.

Mở máy chủ tĩnh ở một terminal riêng, tại gốc repo (Linux dùng `python3` nếu không có alias `python`):

```sh
python -m http.server 8177 --bind 127.0.0.1
```

Ở terminal QA, chạy diag full qua cùng GPU lock, lưu cả exit code; lệnh này không nuốt lỗi diag:

```sh
node --input-type=module <<'DIAG'
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const out = 'jobs-out/G9FU/gpu';
const log = fs.openSync(out + '/diag.log', 'w');
try {
  const run = spawnSync(process.execPath, ['tools/qa/gpulock.mjs', 'run', '--gpu', 'dgpu', '--', process.execPath,
    'tools/diag.mjs', '--port', '8177', '--quality', 'full'], {stdio: ['ignore', log, log]});
  fs.writeFileSync(out + '/diag-result.json', JSON.stringify({exitCode: run.status, signal: run.signal,
    error: run.error?.message ?? null, completedAt: new Date().toISOString()}, null, 2) + '\n');
  process.exitCode = run.status ?? 1;
} finally {fs.closeSync(log);}
DIAG
```

Sau khi đã mở và kiểm cả bốn PNG, áo trắng/màu xe đạt và diag exit0, lệnh sau chốt bằng chứng thật vào summary chung. Không chạy bước này khi thiếu ảnh hoặc chưa xem ảnh:

```sh
node --input-type=module <<'REVIEW'
import fs from 'node:fs';
import assert from 'node:assert/strict';
const file = 'jobs-out/G9FU/summary.json', out = 'jobs-out/G9FU/gpu';
const gpu = JSON.parse(fs.readFileSync(out + '/summary.json'));
const diag = JSON.parse(fs.readFileSync(out + '/diag-result.json'));
const names = [0, 2].flatMap(t => ['off', 'on'].map(v => `tier${t}-v2${v}`));
assert.equal(gpu.status, 'AWAITING_VISUAL_REVIEW'); assert.deepEqual(gpu.failures, []);
assert.equal(gpu.software, false); assert.equal(gpu.hardwareProof, false);
assert.deepEqual(gpu.records.map(r => r.name), names);
assert.equal(diag.exitCode, 0); assert.equal(diag.error, null);
for (const name of names) assert.ok(fs.statSync(out + '/' + name + '.png').size > 0);
const summary = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
summary.gpu = {...gpu, status: 'PASS', executed: true, hardwareProof: true, diag,
  visualReview: {whiteShirts: true, bikeColours: true, inspectedFrames: names, reviewedAt: new Date().toISOString()}};
summary.hardwareProof = true;
summary.status = summary.phone?.host?.status === 'PASS' ? 'PASS' : 'PARTIAL';
fs.writeFileSync(file, JSON.stringify(summary, null, 2) + '\n');
REVIEW
```

`tools/qa/g9_phone.mjs` là runner duy nhất; `g9_phone_smoke.mjs` đã bỏ, các kiểm tra shell/replay noibo chuyển vào cùng runner. CLI chạy đủ cả hai bộ bằng `node tools/qa/g9_phone.mjs jobs-out/G9FU/phone`. Test tương đương trên host là `CHROME_PATH=<host chrome> G9_PHONE_OUT=<dir> node --test tests/v2/g9_phone.test.mjs`.

Với `CHROME_PATH` đã export ở trên, đoạn sau chạy tệp test **một lần** trên host, lưu TAP và ghi exit code/counts/browser vào `summary.phone.host`. Chỉ ghi PASS nếu không fail/skip và cả hai bộ browser đạt:

```sh
G9_PHONE_OUT=jobs-out/G9FU/phone node --input-type=module <<'PHONE'
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const out = process.env.G9_PHONE_OUT, file = 'jobs-out/G9FU/summary.json';
fs.mkdirSync(out, {recursive: true});
const logPath = path.join(out, 'phone-test.tap'), log = fs.openSync(logPath, 'w');
let run;
try {
  run = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'tests/v2/g9_phone.test.mjs'],
    {env: process.env, stdio: ['ignore', log, log]});
} finally {fs.closeSync(log);}
const tap = fs.readFileSync(logPath, 'utf8');
const tests = Object.fromEntries(['pass', 'fail', 'skipped'].map(key =>
  [key === 'skipped' ? 'skip' : key, Number(tap.match(new RegExp('^# ' + key + ' (\\d+)', 'm'))?.[1] ?? NaN)]));
let phone;
try {phone = JSON.parse(fs.readFileSync(path.join(out, 'summary.json'), 'utf8'));} catch {}
const passed = run.status === 0 && tests.pass > 0 && tests.fail === 0 && tests.skip === 0 &&
  phone?.status === 'PASS' && phone.records?.length === 8 && phone.shell?.ok === true && phone.shell.rows?.length === 8 &&
  phone.shell.frames?.length === 24 && phone.populatedDesktop?.status === 'PASS' && phone.populatedDesktop.top.cards === 8;
const minContrast = Object.fromEntries(['day', 'night'].map(theme => [theme,
  Math.min(...(phone?.records ?? []).filter(row => row.theme === theme).flatMap(row => row.contrast.map(a => a.min)))]));
const summary = JSON.parse(fs.readFileSync(file, 'utf8'));
summary.phone = {...summary.phone, host: {status: passed ? 'PASS' : 'FAIL', executed: true,
  source: 'host-run', environment: 'host', platform: process.platform, chromePath: process.env.CHROME_PATH,
  command: `CHROME_PATH=${process.env.CHROME_PATH} G9_PHONE_OUT=${out} node --test --test-reporter=tap tests/v2/g9_phone.test.mjs`,
  browser: phone?.browser ?? null, tests, exitCode: run.status, signal: run.signal, error: run.error?.message ?? null,
  minContrast, shell: {ok: phone?.shell?.ok ?? false, combinations: phone?.shell?.rows?.length ?? 0, frames: phone?.shell?.frames?.length ?? 0},
  populatedDesktop: phone?.populatedDesktop ?? null,
  evidence: path.join(out, 'summary.json'), log: logPath, completedAt: new Date().toISOString()}};
summary.status = summary.hardwareProof === true && passed ? 'PASS' : 'PARTIAL';
fs.writeFileSync(file, JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary.phone.host, null, 2));
process.exitCode = passed ? 0 : 1;
PHONE
```

Runner thoát1 trước khi nạp Playwright nếu thiếu/rỗng/sai `CHROME_PATH`; bộ Node thông thường giữ WARNING khi thiếu Chrome và ENV skip khi không đặt biến này. Một Chrome chạy tuần tự tám tổ hợp VI/EN × ngày/đêm × viewport 390×540/960×540, thêm populated 960×720 vào journey VI/ngày đã hoàn tất, rồi tám tổ hợp shell VI/EN × ngày/đêm × half/full ở 390×540, kiểm replay sau mất phản hồi. Fixture desktop có khoảng trên/dưới 16px, cao tối đa 844px và chỉ dịch ngang để căn giữa; 390px dùng CSS cũ. Output có một `summary.json`, tám ảnh trạng thái và `960x720-vi-day-populated.png` ở gốc, 24 ảnh shell trong `shell/`. `populatedDesktop.top/bottom` ghi bounds, 8 card và scroll đầu/cuối; header/shell phải cố định, document không cuộn, card đầu/cuối đều chạm được. Không suy hiệu năng hay hoàn tất lượt host từ smoke trong hộp.

G9FUFU: driver dưới đây ghi cả lỗi khởi tạo vào `summary.json`, kể cả khi WebGL không tạo được context. `--software-check` chỉ là kiểm chức năng bổ sung trong hộp, lưu riêng vào `jobs-out/G9FU/software/` với `hardwareProof:false`; ảnh này không thay cổng T3 GPU thật. Dùng nguyên mã tier của noibo; `STD` theo `DEVICE_TIER` từ URL `qaTier`, không theo tham số `tier` của remote renderer.

<!-- G9FU_HOST_DRIVER -->
```js
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const software = process.argv.includes('--software-check');
const root = process.cwd(), out = path.join(root, 'jobs-out/G9FU', software ? 'software' : 'gpu');
fs.mkdirSync(out, {recursive:true});
const sourceHashes=Object.fromEntries(['js/net/remote_avatars.js','js/models_kit.js','js/device.js','js/shared/economy.js'].map(file=>[file,createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')]));
const fromRoot = p => pathToFileURL(path.join(root, p)).href;
const {requireChromePath} = await import(fromRoot('tools/qa/g9_phone.mjs'));
const executablePath = requireChromePath();
const {PW_URL} = await import(fromRoot('tools/qa/pw.mjs'));
const {gpuChromeArgs} = await import(fromRoot('tools/qa/gpulock.mjs'));
const {chromium} = await import(PW_URL);
const html = `<!doctype html><html><meta charset="utf-8"><link rel="icon" href="data:,"><style>body{margin:0;overflow:hidden}</style>
<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>
<script>window.addEventListener('error', event => { window.bootError = event.message; });</script>
<script type="module">
import * as THREE from 'three';
import {createRemoteAvatars,encodeAppearance} from '/js/net/remote_avatars.js';
import {withVehicleTier} from '/js/shared/economy.js';
import {MODE} from '/js/shared/constants.js';
import {packState} from '/js/shared/quant.js';
import {TIER,GPU_NAME} from '/js/device.js';
const on = new URLSearchParams(location.search).get('v2') === '1';
const scene = new THREE.Scene(); scene.background = new THREE.Color('#677e83');
const camera = new THREE.PerspectiveCamera(42,960/540,.1,300);
camera.position.set(0,2.8,9);camera.lookAt(0,1,0);camera.updateMatrixWorld();
scene.add(new THREE.HemisphereLight(0xffffff,0x33404c,2));
const sun = new THREE.DirectionalLight(0xffeed4,3);sun.position.set(3,7,5);scene.add(sun);
const renderer = new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.setSize(960,540);document.body.append(renderer.domElement);
const errors=[];
renderer.debug.onShaderError=(gl,p,vs,fs)=>errors.push({program:gl.getProgramInfoLog(p),vertex:gl.getShaderInfoLog(vs),fragment:gl.getShaderInfoLog(fs)});
const ra = createRemoteAvatars({scene,camera,tier:TIER,surfaceY:()=>0});
for (let i=0;i<2;i++)ra.enter(i+1,{x:i?2:-2,z:0,y:0,yaw:0,spd:0,state:packState(MODE.MOTO,0)},
  withVehicleTier(encodeAppearance({seed:17,shirt:11,paint:7}),on&&i?2:0),0);
for(let i=0;i<30;i++){ra.frame(1/60,200+i*16.7,camera.position);renderer.render(scene,camera);}
const gl=renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info');
window.result={on,tier:TIER,std:TIER>=2,gpu:GPU_NAME,renderer:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),calls:renderer.info.render.calls,errors,stats:ra.stats()};
window.release=()=>{ra.dispose();renderer.dispose();};
</script>`;
const server = http.createServer((req,res)=>{
  try {
    const url = new URL(req.url,'http://127.0.0.1');
    if(url.pathname==='/__g9fu'){res.setHeader('content-type','text/html; charset=utf-8');res.end(html);return;}
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
    if(!file.startsWith(root+path.sep))throw Error('path');
    res.setHeader('content-type',file.endsWith('.js')?'text/javascript':file.endsWith('.json')?'application/json':'application/octet-stream');
    res.end(fs.readFileSync(file));
  }catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port+'/__g9fu';
let browser, status='RUNNING'; const records=[]; const failures=[];
const save = () => fs.writeFileSync(path.join(out,'summary.json'), JSON.stringify({software,status,hardwareProof:false,sourceHashes,records,failures},null,2)+'\n');
try {
  save();
  browser=await chromium.launch({executablePath,args:['--no-sandbox','--disable-dev-shm-usage',...(software?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:process.platform==='win32'?['--use-angle=d3d11']:['--use-angle=gl']),
    '--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs()]});
  for(const tier of [0,2])for(const on of [false,true]){
    const context=await browser.newContext({viewport:{width:960,height:540},deviceScaleFactor:1,serviceWorkers:'block'});
    const page=await context.newPage(),errors=[],requests=[];
    page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    page.on('requestfailed',r=>requests.push(r.url()));page.on('response',r=>{if(r.status()>=400)requests.push(r.url()+':'+r.status());});
    const name='tier'+tier+'-v2'+(on?'on':'off');
    try {
      await page.goto(base+'?qa=1&qaTier='+tier+'&v2='+(on?'1':'0'));
      await page.waitForFunction(()=>window.result || window.bootError,null,{timeout:120000});
      const bootError=await page.evaluate(()=>window.bootError || null);
      if(bootError)throw Error(bootError);
    }catch(error){
      records.push({name,tier,on,bootError:String(error),pageErrors:errors,requests});
      failures.push(name+': WebGL/fixture initialization failed');save();
      await context.close();continue;
    }
    const result=await page.evaluate(()=>window.result);
    await page.screenshot({path:path.join(out,name+'.png')});
    const signatures=await page.evaluate(()=>{
      const canvas=document.querySelector('canvas'),copy=document.createElement('canvas');copy.width=960;copy.height=540;
      const ctx=copy.getContext('2d');ctx.drawImage(canvas,0,0);
      // FNV fingerprints are a quick left/right comparison; PNGs stay primary.
      const hash=(x,w)=>{let h=2166136261;for(const byte of ctx.getImageData(x,0,w,540).data)h=Math.imul(h^byte,16777619);return h>>>0;};
      return {left:hash(0,480),right:hash(480,480)};
    });
    records.push({name,...result,signatures,pageErrors:errors,requests});
    if(!software && /swiftshader|llvmpipe|software|basic render/i.test(result.renderer))failures.push(name+': software renderer');
    if(result.tier!==tier)failures.push(name+': tier mismatch');
    if(errors.length)failures.push(name+': page/console errors');
    if(requests.length)failures.push(name+': failed requests');
    if(result.errors.length)failures.push(name+': shader errors');
    if(!(result.calls>0) || result.stats.drawn!==2)failures.push(name+": empty/missing riders");
    save();
    await page.evaluate(()=>window.release());await context.close();
  }
  for(const tier of [0,2]){
    const [off,on]=records.filter(row=>row.tier===tier);
    if(!off?.signatures || !on?.signatures)continue;
    if(off.calls!==on.calls)failures.push('tier'+tier+': draw calls increased/changed');
    if(off.signatures.left!==on.signatures.left)failures.push('tier'+tier+': tier0 changed');
    if(off.signatures.right===on.signatures.right)failures.push('tier'+tier+': tier2 invisible');
  }
  save();
  assert.deepEqual(failures,[]);
  status=software?'SOFTWARE_ONLY':'AWAITING_VISUAL_REVIEW';save();
}catch(error){status='FAIL';failures.push(String(error));save();throw error;}
finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
```
