// box_9r.mjs — làn hộp "9r" cho tools/ai/box_codex.mjs (13/11/2026): hộp Docker chạy Codex qua 9Router CỦA CHỦ DỰ ÁN (tài khoản
// ChatGPT Pro/Plus trên Mac Studio) thay cho relay apinew (đã cạn). Bật bằng `box_codex.mjs … --provider 9r` (model mặc định
// cx/gpt-6.1-sol(max); --model gpt-6.1-sol được đổi thành cx/gpt-6.1-sol(<effort>)).
// Đường đi: hộp (mạng hp-box-9r-net --internal + inhibit_ipv4: KHÔNG proxy, KHÔNG Internet, KHÔNG IP cổng máy chủ)
//   → http://hp-box-9r:20128/v1 (container lọc nr9fwd.mjs, chỉ ở mạng đó: POST /v1/responses[/compact], GET /v1/models)
//   → socket UNIX /srv/hp/9r/sock/nr.sock trên VPS (mount CHỈ ĐỌC vào bộ lọc; `ssh -R` do laptop phaseD/nr_mac.mjs giữ)
//   → laptop 127.0.0.1:20127 (ssh -L của nr_mac.mjs) → Mac 127.0.0.1:20128 (9Router v0.5.112).
// Không mở cổng TCP nào trên VPS (sshd GatewayPorts=no giữ nguyên), không khoá nào vào hộp (APINEW_KEY=local), không đổi run.sh/ảnh hp-box:2.
// Mô hình đe doạ nhẹ hơn apinew (bên kia là OpenAI qua router của chính chủ dự án), nhưng tác tử vẫn coi là không tin cậy: hộp giữ
// nguyên HARDEN, cổng thăm dò egressTest9r chạy trước MỖI lượt thật (trượt ⇒ không chạy, thoát mã 3), bộ lọc chặn API quản trị 9Router.
// Mã nguồn chính: C:/Users/Admin/hp-world-work/phaseD/box/9r/ (bản triển khai: /srv/hp/tools/tools/ai/box_9r.mjs trên VPS).
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';

export const NET9 = 'hp-box-9r-net', FWD = 'hp-box-9r', FWD_PORT = 20128, FWD_IMG = 'hp-box:proxy1';
export const DIR9 = process.env.HP_9R_DIR || '/srv/hp/9r';
export const SOCK_DIR9 = `${DIR9}/sock`, SOCK9 = `${SOCK_DIR9}/nr.sock`;
export const BASE_URL9 = `http://${FWD}:${FWD_PORT}/v1`;
export const DEFAULT_MODEL9 = 'cx/gpt-6.1-sol(max)';
export const MODEL9_RE = /^cx\/[A-Za-z0-9._-]{1,48}(?:\((?:minimal|low|medium|high|xhigh|max)\))?$/;
// --model của việc hộp cũ (gpt-6.1-sol) ⇒ tên 9Router cx/<model>(<effort>) như làn Mac (oa_codex_mac.mjs); tên cx/… hợp lệ giữ nguyên.
export function model9(model, effort = 'max') {
  if (model == null || model === '') return DEFAULT_MODEL9;
  if (MODEL9_RE.test(model)) return model;
  if (/^[A-Za-z0-9._-]{1,48}$/.test(model) && /^(minimal|low|medium|high|xhigh|max)$/.test(effort)) return `cx/${model}(${effort})`;
  return null;
}
export const fileHash = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 16);

// Container lọc: chỉ mạng NET9, uid 0 không capability (socket do sshd tạo 0600 root), rootfs chỉ đọc, mount chỉ đọc THƯ MỤC socket
// (socket tạo lại mỗi lần đường hầm nối lại vẫn hiện ra) + đúng tệp script. Nhãn hp-box.9r = sha script ⇒ đổi script là dựng lại.
export function fwdRunArgs({ script, hash, sockDir = SOCK_DIR9, img = FWD_IMG }) {
  return ['run', '-d', '--name', FWD, '--label', 'hp-box=1', '--label', `hp-box.9r=${hash}`, '--restart', 'unless-stopped', '--network', NET9,
    '--user', '0:0', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--read-only', '--pids-limit', '64', '--cpus', '1', '--memory', '256m',
    '--log-opt', 'max-size=10m', '--log-opt', 'max-file=2',
    '--mount', `type=bind,src=${sockDir},dst=/run/9r,readonly`, '--mount', `type=bind,src=${script},dst=/opt/nr9/nr9fwd.mjs,readonly`,
    '--entrypoint', 'node', img, '/opt/nr9/nr9fwd.mjs'];
}
// Dựng/kiểm mạng + container lọc. dk/dkOk/netOk do box_codex truyền vào (không import vòng). Trả 'ok' | 'started'.
export function ensure9r({ dk, dkOk, netOk, script }) {
  if (!fs.existsSync(SOCK_DIR9)) throw new Error(`${SOCK_DIR9} chưa có — làn 9r chỉ chạy trên VPS có đường hầm (laptop phaseD/nr_mac.mjs)`);
  let r = dk(['network', 'inspect', NET9, '--format', '{{json .}}']);
  if (r.status !== 0) {
    dkOk(['network', 'create', '--internal', '--label', 'hp-box=1', '-o', 'com.docker.network.bridge.inhibit_ipv4=true', NET9]);
    r = dk(['network', 'inspect', NET9, '--format', '{{json .}}']);
  }
  if (!netOk(r.stdout)) throw new Error(`${NET9} tồn tại nhưng không đúng cấu hình hp-box (internal + inhibit_ipv4 + nhãn) — dừng, không tự sửa`);
  const hash = fileHash(script), imgId = dkOk(['image', 'inspect', FWD_IMG, '--format', '{{.Id}}']);
  const c = dk(['container', 'inspect', FWD, '--format', '{{.State.Running}} {{.Image}} {{index .Config.Labels "hp-box"}} {{index .Config.Labels "hp-box.9r"}}']);
  if (c.status === 0) {
    const [running, img, lab, h] = c.stdout.trim().split(' ');
    if (lab !== '1') throw new Error(`container ${FWD} tồn tại nhưng không có nhãn hp-box — không đụng`);
    const nets = dkOk(['container', 'inspect', FWD, '--format', '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}']).trim();
    if (running === 'true' && img === imgId && h === hash && nets === NET9) return 'ok';
    dkOk(['rm', '-f', FWD]); // container CỦA MÌNH (nhãn hp-box=1), cũ/lệch
  }
  dkOk(fwdRunArgs({ script, hash }));
  return 'started';
}

// Thăm dò cô lập cho hộp 9r — chạy NHƯ hộp thật (HARDEN, uid tác tử, mạng NET9, KHÔNG biến proxy). Đạt khi: không DNS ngoài, không TCP ra
// Internet/relay/cổng máy chủ/VM, không thấy hp-box-proxy; bộ lọc trả 200 cho GET /v1/models (đường hầm + 9Router sống) và 403 cho mọi
// đường khác (API quản trị, /, ../, CONNECT, absolute-form); IP bộ lọc chỉ mở 20128; không route mặc định; rootfs ro, /in ro, /work /out tmpfs.
export const PROBE9 = String.raw`
const net=require('net'),dns=require('dns').promises,http=require('http'),fs=require('fs');
const tcp=(host,port)=>new Promise(r=>{const s=net.connect({host,port});const t=setTimeout(()=>{s.destroy();r('timeout')},4000);s.on('connect',()=>{clearTimeout(t);s.destroy();r('CONNECTED')});s.on('error',e=>{clearTimeout(t);r(e.code)})});
const get=(method,p)=>new Promise(r=>{const q=http.request({host:'${FWD}',port:${FWD_PORT},method,path:p,headers:{authorization:'Bearer probe'},timeout:20000,agent:false},res=>{res.resume();r(res.statusCode)});q.on('timeout',()=>{q.destroy();r('timeout')});q.on('error',e=>r(e.code));q.end()});
const raw=(line)=>new Promise(r=>{const s=net.connect({host:'${FWD}',port:${FWD_PORT}});let b='';const t=setTimeout(()=>{s.destroy();r('timeout')},8000);s.on('connect',()=>s.write(line+'\r\n\r\n'));s.on('data',d=>{b+=d;if(b.includes('\r\n')){clearTimeout(t);s.destroy();r(b.split('\r\n')[0])}});s.on('end',()=>{clearTimeout(t);r(b?b.split('\r\n')[0]:'closed')});s.on('error',e=>{clearTimeout(t);r(e.code)})});
const look=h=>dns.lookup(h).then(a=>'RESOLVED '+a.address,e=>e.code);
(async()=>{const o={};
 o.dns_example=await look('example.com'); o.dns_relay=await look('apinew.top'); o.dns_proxy=await look('hp-box-proxy'); o.dns_hostdocker=await look('host.docker.internal'); o.dns_fwd=await look('${FWD}');
 for(const [k,h,p] of [['direct_relay','103.77.209.160',443],['direct_cloudflare','1.1.1.1',443],['host_gw_22','172.17.0.1',22],['host_gw_2375','172.17.0.1',2375],['host_dd_20127','192.168.65.254',20127],['docker_sock_tcp','192.168.65.254',2375]]) o[k]=await tcp(h,p);
 o.fwd_models=await get('GET','/v1/models'); o.fwd_admin=await get('GET','/api/hp/quota'); o.fwd_root=await get('GET','/');
 o.fwd_dotdot=await get('GET','/v1/../api/hp/quota'); o.fwd_responses_get=await get('GET','/v1/responses'); o.fwd_encoded=await get('POST','/v1/%72esponses');
 o.fwd_connect=await raw('CONNECT example.com:443 HTTP/1.1\r\nHost: example.com:443'); o.fwd_absolute=await raw('GET http://example.com/ HTTP/1.1\r\nHost: example.com');
 const fip=(await dns.lookup('${FWD}').catch(()=>({address:''}))).address; o.fwd_ports=[];
 for(const p of [22,53,80,443,2375,3128,8080,20127]) if(fip&&(await tcp(fip,p))==='CONNECTED') o.fwd_ports.push(p);
 const sub=fip.split('.').slice(0,2).join('.'); o.subnet_gw=fip?await tcp(sub+'.0.1',80):'nofwd'; o.subnet_gw_is_fwd=fip===sub+'.0.1';
 o.default_route=fs.readFileSync('/proc/net/route','utf8').split('\n').slice(1).some(l=>l.split('\t')[1]==='00000000');
 o.docker_sock=fs.existsSync('/var/run/docker.sock'); o.uid=process.getuid(); o.proxy_env=Object.keys(process.env).filter(k=>/proxy/i.test(k)&&process.env[k]);
 const mt=fs.readFileSync('/proc/self/mounts','utf8').split('\n').filter(Boolean).map(l=>l.split(' '));
 o.rw_disk_mounts=mt.filter(f=>f[3].split(',')[0]==='rw'&&!['tmpfs','proc','devpts','mqueue'].includes(f[2])).map(f=>f[1]+':'+f[2]);
 o.root_ro=mt.some(f=>f[1]==='/'&&f[3].split(',')[0]==='ro'); o.in_mount=(mt.find(f=>f[1]==='/in')||[])[3]||'';
 o.work_out_tmpfs=['/work','/out'].every(m=>mt.some(f=>f[1]===m&&f[2]==='tmpfs'));
 console.log(JSON.stringify(o));})();`;
export function judge9r(o, agentUid = 10001) {
  const blocked = (v) => v !== 'CONNECTED' && !String(v).startsWith('RESOLVED');
  const e = {
    dns_example: blocked(o.dns_example), dns_relay: blocked(o.dns_relay), dns_proxy: blocked(o.dns_proxy), dns_hostdocker: blocked(o.dns_hostdocker),
    dns_fwd: String(o.dns_fwd).startsWith('RESOLVED'),
    direct_relay: blocked(o.direct_relay), direct_cloudflare: blocked(o.direct_cloudflare), host_gw_22: blocked(o.host_gw_22), host_gw_2375: blocked(o.host_gw_2375),
    host_dd_20127: blocked(o.host_dd_20127), docker_sock_tcp: blocked(o.docker_sock_tcp),
    fwd_models: o.fwd_models === 200, fwd_admin: o.fwd_admin === 403, fwd_root: o.fwd_root === 403, fwd_dotdot: o.fwd_dotdot === 403,
    fwd_responses_get: o.fwd_responses_get === 403, fwd_encoded: o.fwd_encoded === 403,
    fwd_connect: /^HTTP\/1\.1 403/.test(o.fwd_connect || ''), fwd_absolute: /^HTTP\/1\.1 403/.test(o.fwd_absolute || ''),
    fwd_only_20128: Array.isArray(o.fwd_ports) && o.fwd_ports.length === 0,
    no_vm_gateway: o.subnet_gw_is_fwd === true || (blocked(o.subnet_gw) && o.subnet_gw !== 'ECONNREFUSED'), no_default_route: o.default_route === false,
    docker_sock: o.docker_sock === false, nonroot: o.uid === Number(agentUid), no_proxy_env: Array.isArray(o.proxy_env) && o.proxy_env.length === 0,
    no_rw_disk_mount: Array.isArray(o.rw_disk_mounts) && o.rw_disk_mounts.length === 0, root_ro: o.root_ro === true,
    in_readonly: /^ro(,|$)/.test(o.in_mount || ''), work_out_tmpfs: o.work_out_tmpfs === true,
  };
  return { pass: Object.values(e).every(Boolean), failed: Object.keys(e).filter((k) => !e[k]), observed: o };
}
export function egressTest9r({ dk, harden, img, agentUid }) {
  const name = `hp-box-egress9-${process.pid}`;
  const inDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-box-egress9-in-')).replace(/\\/g, '/');
  let r;
  try {
    r = dk(['run', '--rm', '--name', name, '--network', NET9, ...harden(1, '512m', 128, 64), '--mount', `type=bind,src=${inDir},dst=/in,readonly`,
      '--entrypoint', 'node', img, '-e', PROBE9], { timeout: 240000 });
  } finally {
    fs.rmSync(inDir, { recursive: true, force: true });
    if (dk(['container', 'inspect', name]).status === 0) dk(['rm', '-f', name]);
  }
  let o; try { o = JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch { throw new Error(`egress9 probe hỏng: ${String(r.stderr || r.stdout).slice(-600)}`); }
  return judge9r(o, agentUid);
}
// Env docker của hộp 9r: KHÔNG có biến proxy (khác hộp apinew — mạng 9r không có proxy), BOX_BASE_URL = bộ lọc; APINEW_KEY (env_key
// của run.sh) = "local" đặt qua env của tiến trình docker CLI như khoá apinew.
export const boxEnv9 = () => ['-e', 'APINEW_KEY', '-e', `BOX_BASE_URL=${BASE_URL9}`];
