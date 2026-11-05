# G9FU — bàn giao T3 trên GPU thật

Hộp G9FU không có `/dev/dri`; không chạy phép đo GPU. `phone-shots/common.mjs` cũng không được gửi (đã tìm dưới tools/qa và attach); không đoán API hay dựng lại helper bị thiếu. Host có bộ phone-shots gốc nên dùng helper đó cho thao tác mở/chụp trang của cùng fixture nếu cần ghép vào lô QA chung. Lệnh độc lập dưới đây dùng các helper **có thật trong base** `pw.mjs` và `gpulock.mjs`, để reviewer có thể chạy ngay mà không phụ thuộc API phone-shots bị thiếu.

Chạy tại gốc repo bằng Bash/Git Bash, với `PW_PATH` và `CHROME_PATH` trỏ tới bản cài **đã có** trên host. Không dùng SwiftShader. Lệnh trích driver từ chính tài liệu này, rồi giữ GPU lock cho toàn lượt:

```sh
mkdir -p jobs-out/G9FU
node --input-type=module <<'EXTRACT'
import fs from 'node:fs';
const doc = fs.readFileSync('docs/G9FU_GPU.md', 'utf8');
const marker = '<!-- G9FU_HOST_DRIVER -->';
const fence = String.fromCharCode(96).repeat(3);
const source = doc.slice(doc.lastIndexOf(marker)).split(fence + 'js\n')[1].split(fence)[0];
fs.writeFileSync('jobs-out/G9FU/driver.mjs', source);
EXTRACT
node tools/qa/gpulock.mjs run --gpu dgpu -- node jobs-out/G9FU/driver.mjs
```

Kỳ vọng:4frame `tier0-v2off.png`, `tier0-v2on.png`, `tier2-v2off.png`, `tier2-v2on.png` trong jobs-out/G9FU. Mỗi frame có2remote rider, trái là tier0; phải tier2 khi v2 bật. URL on có `?v2=1`, qaTier0 dùng Lambert/STD off, qaTier2 dùng Standard/STD on. Off là cả hai tier0 làm đối chứng. Ghi renderer thật, TIER/STD, shader/page/console/request errors và `renderer.info.render.calls` của **toàn scene trong một render()**. Mỗi cặp on/off phải bằng draw calls, không có lỗi compile/link, nửa trái bằng pixel đối chứng, nửa phải khác rõ về sơn/ánh kim/emissive. Xem cả4ảnh; khác pixel nửa phải chỉ là cổng máy, không thay đánh giá bằng mắt. Driver không đo FPS.

Đây là cảnh cô lập dùng chính createRemoteAvatars, không phải full-world hay xác nhận hai kết nối WebSocket thật. Wire đã có test riêng. Host cần thêm hai client game với tài khoản/xe đã commit nếu muốn nghiệm thu luồng mạng trọn vẹn. Khi có phone-shots/common.mjs gốc, giữ cùng renderer/camera/appearance/clock này khi dùng helper; không nhận ảnh màn tiêu đề là ảnh remote riders.

Sau đó chạy `node tools/diag.mjs --port <cổng-game-tĩnh-của-host>` trên host và giữ log cùng jobs-out/G9FU trước release. Không chạy tools/qa/launch.mjs trong hộp để suy hiệu năng.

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
const root = process.cwd(), out = path.join(root, 'jobs-out/G9FU', software ? 'software' : '');
fs.mkdirSync(out, {recursive:true});
const sourceHashes=Object.fromEntries(['js/net/remote_avatars.js','js/models_kit.js','js/device.js','js/shared/economy.js'].map(file=>[file,createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')]));
const fromRoot = p => pathToFileURL(path.join(root, p)).href;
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
  withVehicleTier(encodeAppearance({seed:17,paint:7}),on&&i?2:0),0);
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
let browser, verified=false; const records=[]; const failures=[];
const save = () => fs.writeFileSync(path.join(out,'summary.json'), JSON.stringify({software,hardwareProof:!software && verified,sourceHashes,records,failures},null,2));
try {
  const executablePath=process.env.CHROME_PATH || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'/usr/bin/chromium');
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
  verified=true;save();
}catch(error){failures.push(String(error));save();throw error;}
finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
```
