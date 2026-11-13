// box_codex.mjs — chạy tác tử Codex CLI qua relay BÊN THỨ BA (apinew) trong HỘP Docker cô lập (làn "hộp", KNOWLEDGE §8d).
// Mô hình đe doạ: relay là kẻ đứng giữa vô danh, có thể khiến tác tử chạy BẤT KỲ lệnh nào. Hộp bảo đảm lệnh đó chỉ
// (a) đọc/sửa BẢN SAO mã của chính việc này trong container và (b) nói chuyện với relay. Không tệp máy chủ, không dịch vụ
// máy chủ/LAN/Internet khác, không bí mật nào ngoài khoá relay; thứ container sinh ra không chạy được mã trên máy chủ khi nhập.
//
//   node tools/ai/box_codex.mjs --repo <repo> --base <ref> --task-file <md> --tag <TAG>
//        [--model gpt-6-astra] [--effort max] [--timeout-min 240] [--cpus 4] [--memory 6g]
//        [--work-mb 4096] [--max-out-mb 900] [--exclude <pathspec>]… [--max-in-mb 2500] [--keep-in]   (lượt thật tự chạy --egress-test trước)
//        [--evidence-mb 300] [--resume-wait-min 60] [--dry | --dry-resume]
//        [--provider apinew|9r]   (13/11: 9r = 9Router của chủ dự án qua bộ lọc hp-box-9r + đường hầm laptop, KHÔNG khoá apinew; model mặc định
//                                 cx/gpt-6.1-sol(max), --model gpt-6.1-sol ⇒ cx/gpt-6.1-sol(<effort>); xem box_9r.mjs + phaseD/README_9R_LANE.md)
//        [--attach <thư mục>]…   (31/10: dữ liệu/công cụ đo NGOÀI repo — tar vào /in, giải ra /work/attach/<tên>, CHỈ đọc phía máy chủ;
//                                 SẼ ĐI QUA RELAY như mã — tuyệt đối không đính kèm thứ có khoá/bí mật; tên tệp đáng ngờ bị từ chối)
//        [--assets none|lite|full] [--assets-max-mb 2048] [--assets-sha <sha trong assets-storage>]   (31/10, ảnh hp-box:2: asset nặng của game (GLB/âm thanh/horizon) lấy từ kho git
//                                 CỦA repo ở commit ASSETS_SHA mà js/assets.js của <base> ghim; lite = assets_lite/, full = assets/ + assets_lite/;
//                                 đặt vào repo trong hộp SAU commit gốc để game chạy offline trong Chromium — /opt/box/game-shot.mjs)
//        [--dry-chrome]           (chạy khô Chrome: không khoá, không Codex — env-probe + game-shot ngày + đêm ở điểm giữa, ảnh trong
//                                 evidence.tar.gz; mặc định --assets lite; có asset thì --memory ≥ /work + 2 GiB + Chrome 2/4 GiB)
//        [--gate-only]            (chỉ chạy các cổng phía máy chủ rồi dọn — không Docker, không relay)
//        [--est-usd 15] [--min-usd 2] [--swap-usd 1.5]   (31/10 KHO KHOÁ, box_keys.mjs: chọn khoá sống có remaining − est của hộp khác
//                                 lớn nhất; /usage xác nhận khoá chết hoặc dưới --swap-usd ⇒ đổi khoá nóng qua /run/boxkey)
//        [--deps none|root|server|both]   (31/10: node_modules dựng trên máy chủ từ package(-lock).json CỦA BASE — box_deps.mjs:
//                                 manifest coi là KHÔNG tin cậy: chỉ tarball registry npm/ghim + sha512, base không chỉ trên box/*, không commit
//                                 hộp trong lịch sử manifest; container dựng riêng ở mạng internal + proxy chỉ registry, ra stdout có trần;
//                                 cache hp-world-work/box-deps-cache/<sha256>/; giải trong hộp vào /work/repo/node_modules + server/node_modules
//                                 (thư mục chỉ đọc); patch chạm node_modules/bí danh 8.3 hay chép blob phụ thuộc ⇒ từ chối)
//        [--deps-reviewed <oid blob>]…   (duyệt tay đúng blob package(-lock).json có commit hộp trong lịch sử)
//        [--allow-npm-task]       (--deps: cho phép đề có lệnh npm ci/install trong khối mã — mặc định từ chối vì npm ci xoá node_modules)
//        [--dry-deps] [--dry-deps-test <thư mục>:<tệp test>]…   (chạy khô phụ thuộc: --network none, không khoá, không Codex — chạy test
//                                 thật trong hộp; mặc định --deps both + server:test/db.test.js (PGlite) + .:tests/ld_queue_server.test.mjs (ws))
//        [--dry-keyswap]          (chạy khô đổi khoá: 3 khoá GIẢ + /usage giả trên máy chủ, --network none; A cạn ⇒ B, B cạn ⇒ C ⇒ commit)
//   node tools/ai/box_codex.mjs --keys          # bảng kho khoá: id, remaining, hạn mức tháng, hết hạn, hộp đang dùng (không in khoá)
//   node tools/ai/box_codex.mjs --ensure        # chỉ dựng/kiểm mạng + proxy + ảnh
//        [--allow-chromium-change]   (cho phép dựng lại hp-box:2 với Chromium BẢN LỚN khác — chỉ sau khi --dry-chrome đạt)
//   node tools/ai/box_codex.mjs --egress-test   # thăm dò cô lập mạng từ trong hộp (không gửi mã, không dùng khoá)
//   node tools/ai/box_codex.mjs --open-evidence <thư mục lượt | evidence.tar.gz> [--out <thư mục MỚI>]   # mở bằng chứng của hộp
//                                 (gunzip + ustar tự đọc: chỉ tệp thường/thư mục, quét khoá). KHÔNG BAO GIỜ `tar -x` evidence.tar.gz.
//
// Luồng: git archive <base> → <run>/in/base.tar (mount CHỈ ĐỌC /in) → container tự git init 1 commit gốc trong /work (tmpfs có
// trần), chạy codex exec, ghi /out (tmpfs) rồi phát MỘT tar ustar của /out ra stdout (khung HPBOX-TAR-BEGIN … HPBOX-TAR-END <n>
// <sha256>). Container KHÔNG có mount nào ghi được xuống đĩa máy chủ/VHDX (rootfs read-only, mọi chỗ ghi là tmpfs tính vào
// --memory, --log-driver none); máy chủ chặn stdout ở --max-out-mb và canh ổ C: suốt lượt. Máy chủ tự giải tar (chỉ tệp thường,
// tên trong danh sách trắng) vào <run>/out, KHÔNG chạy git trong thư mục container ghi; nhập bằng chỉ mục TẠM của repo thật (read-tree base → apply --cached → write-tree → commit-tree →
// update-ref box/<TAG>), không checkout, không hook, không filter. Từ chối patch chạm .git/.gitmodules/.gitattributes/hook/
// cấu hình công cụ (.claude/.codex/.vscode/.npmrc/.mcp.json/CLAUDE.md/AGENTS.md), symlink, submodule, đường dẫn lạ.
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import zlib from 'zlib';
import { spawn, spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { guardText } from './ds_min.mjs';
import { loadPool, keyId, keyTexts, queryUsage, queryAll, readHolders, chooseKey, reserveKey, keysTable, createKeyWatcher, settle, deliverKey, wakeBox, probeFailures,
  fakeUsageServer, dropHolder, redactKeys, INUSE_DIR, KEYS_DIR } from './box_keys.mjs';
import { DEPS_MODES, readDepsManifests, builderImage, nodeVersionOfImage, ensureDeps, pruneDepsCache, depOidSet, depsPathDenied, SHORT_NAME_83, hpNetOk, hpNetSummary } from './box_deps.mjs';
// 13/11 làn 9r (--provider 9r): hộp gọi 9Router của chủ dự án qua bộ lọc hp-box-9r + đường hầm laptop — box_9r.mjs (nguồn: hp-world-work/phaseD/box/9r/)
import * as NR9 from './box_9r.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BOX_DIR = path.join(HERE, 'box');
// 01/11/2026: apinew chuyển sang apinew.top (IP mới 2.28.232.102; IP cũ 103.77.209.160 đóng cổng 443).
// DNS công cộng còn lệch trong lúc chuyển (8.8.8.8 trả IP cũ) ⇒ proxy GHIM IP, không tin DNS.
const RELAY_HOST = 'apinew.top';
// 01/11 14h: apinew.top lại trỏ DNS về máy cũ 103.77.209.160 (sống lại, cùng chứng chỉ + cùng tài khoản/số dư như 2.28.232.102)
// ⇒ proxy ghim CẢ HAI IP đã kiểm (vẫn chống DNS rebinding: IP khác ngoài danh sách bị từ chối). RELAY_PIN_IP = IP đầu, dùng cho thăm dò cô lập.
const RELAY_PIN_IPS = ['103.77.209.160', '2.28.232.102'];
const RELAY_PIN_IP = RELAY_PIN_IPS[0];
const RELAY = `https://${RELAY_HOST}/v1`;
// 04/11: HP_WORK / HP_APINEW / HP_DISK cho máy Linux thuê (trại hộp VPS); laptop giữ mặc định cũ.
const HP_WORK = process.env.HP_WORK || 'C:/Users/Admin/hp-world-work', HP_APINEW = process.env.HP_APINEW || 'C:/Users/Admin/.apinew', HP_DISK = process.env.HP_DISK || 'C:/';
const KEY_FILE = `${HP_APINEW}/key`; // khoá cũ (vẫn là một phần của kho); kho: KEYS_DIR, mỗi khoá một tệp
const WORK = `${HP_WORK}/box`;
const SPEND = `${HP_WORK}/openai/box_spend.jsonl`;
// hp-box:2 (31/10) = hp-box:1 + Chromium bookworm (SwiftShader) + playwright-core/esbuild + /opt/box/game-shot.mjs. hp-box:1 (Dockerfile)
// giữ nguyên làm mốc lùi: đổi IMG/IMG_SRC về 'hp-box:1'/['Dockerfile', 'run.sh', 'AGENTS.md'] là quay lại (run.sh vẫn tương thích).
// HPBOX_IMG=hp-box:<thẻ> (chỉ thẻ hp-box:*): dựng/chạy thử nguồn hộp mới dưới thẻ RIÊNG mà không đổi hp-box:2 của các việc đang xếp hàng.
const IMG = /^hp-box:[A-Za-z0-9._-]{1,40}$/.test(process.env.HPBOX_IMG || '') && !/-cand$|proxy/.test(process.env.HPBOX_IMG) ? process.env.HPBOX_IMG : 'hp-box:2';
const NET = 'hp-box-net', PROXY = 'hp-box-proxy', PIMG = 'hp-box:proxy1';
const IMG_SRC = ['Dockerfile.2', 'run.sh', 'AGENTS.md', 'game-shot.mjs', 'env-probe.mjs'];
const PROXY_URL = `http://${PROXY}:3128`;
const AGENT_UID = '10001';
const MIN_FREE_GB = 25;
const OUT_TMPFS_MB = 768;      // /out trong hộp (tmpfs): patch ≤ 200 MB + nhật ký Codex
const DEF_MAX_OUT_MB = 900;    // trần byte stdout của container máy chủ chịu nhận (tar /out + rác); vượt ⇒ giết
const STDERR_CAP = 8 << 20;    // trần docker.log (stderr container + CLI); vượt ⇒ giết
const DISK_POLL_MS = 3000;     // canh ổ C: trong lượt
const TAR_BEGIN = 'HPBOX-TAR-BEGIN\n';
export const OUT_FILES = new Set(['result.patch', 'commits.txt', 'codex.jsonl', 'codex.err', 'last.md', 'box.log', 'exit_code', 'base_tree.txt', 'evidence.tar.gz']);

const argv = process.argv.slice(2);
function arg(n, d) { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d; }
function args(n) { const r = []; argv.forEach((a, i) => { if (a === `--${n}`) r.push(argv[i + 1]); }); return r; }
const flag = (n) => argv.includes(`--${n}`);
const die = (msg, code = 2) => { console.error(`box_codex: ${msg}`); process.exit(code); };

function run(cmd, a, opt = {}) {
  const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 256 << 20, windowsHide: true, ...opt });
  if (r.error) throw r.error;
  return r;
}
function ok(cmd, a, opt) { const r = run(cmd, a, opt); if (r.status !== 0) throw new Error(`${cmd} ${a.slice(0, 4).join(' ')}…: ${(r.stderr || r.stdout || '').trim().slice(-600)}`); return (r.stdout || '').trim(); }
const dk = (a, opt) => run('docker', a, opt);
const dkOk = (a, opt) => ok('docker', a, opt);
const freeGB = (p) => { const s = fs.statfsSync(p); return (s.bavail * s.bsize) / 2 ** 30; };

// ---------- hạ tầng: ảnh, mạng, proxy ----------
function srcHash(files) { const h = crypto.createHash('sha256'); for (const f of files) { h.update(f); h.update(fs.readFileSync(path.join(BOX_DIR, f))); } return h.digest('hex').slice(0, 16); }
// Đọc /opt/box/chromium.version của một ảnh hp-box (container dùng một lần, không mạng, không quyền).
export function chromiumVersionOf(img) {
  const r = dk(['run', '--rm', '--network', 'none', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--read-only', '--label', 'hp-box=1',
    '--entrypoint', 'cat', img, '/opt/box/chromium.version'], { timeout: 120000 });
  return r.status === 0 ? r.stdout.trim().split('\n')[0] : null;
}
export const chromiumMajor = (v) => ((v || '').match(/^(?:\d+:)?(\d+)\./) || [])[1] || null;
// Dựng lại ảnh khi nguồn đổi (nhãn hp-box.src). Dựng vào tag tạm `<tag>-cand`; Dockerfile.2 có bước kiểm Chromium + WebGL2 lúc dựng nên
// dựng xong = đã kiểm. Với ảnh có Chromium: so bản lớn với ảnh đang dùng — đổi bản lớn ⇒ TỪ CHỐI (gỡ cand, giữ ảnh cũ) trừ khi
// --allow-chromium-change. Chỉ gắn tag thật sau khi mọi kiểm đạt ⇒ một việc trong hàng đợi không bao giờ chạy trên ảnh dựng hỏng/chưa kiểm.
function ensureImage(tag, dockerfile, files, { chromium = false } = {}) {
  const want = srcHash([dockerfile, ...files]);
  const r = dk(['image', 'inspect', tag, '--format', '{{index .Config.Labels "hp-box.src"}} {{.Id}}']);
  const [have, oldId] = r.status === 0 ? r.stdout.trim().split(' ') : [];
  if (have === want) return null;
  const cand = `${tag}-cand`;
  console.error(`box_codex: DỰNG LẠI ảnh ${tag} (nguồn ${have || 'chưa có'} → ${want}; dựng vào ${cand}, kiểm rồi mới gắn tag)…`);
  const b = run('docker', ['build', '-t', cand, '--label', 'hp-box=1', '--label', `hp-box.src=${want}`, '-f', path.join(BOX_DIR, dockerfile), BOX_DIR], { stdio: ['ignore', 'ignore', 'pipe'] });
  if (b.status !== 0) { dk(['image', 'rm', cand]); throw new Error(`docker build ${tag} hỏng (ảnh cũ giữ nguyên): ${(b.stderr || '').slice(-1500)}`); }
  let info = null;
  if (chromium) {
    const nv = chromiumVersionOf(cand), ov = oldId ? chromiumVersionOf(tag) : null;
    if (!nv) { dk(['image', 'rm', cand]); throw new Error(`${cand}: không đọc được /opt/box/chromium.version — giữ ảnh cũ`); }
    if (ov && chromiumMajor(ov) !== chromiumMajor(nv) && !flag('allow-chromium-change')) {
      dk(['image', 'rm', cand]);
      throw new Error(`${tag}: Chromium đổi bản lớn ${ov} → ${nv} — KHÔNG thay ảnh (giữ ${ov}). Chạy --dry-chrome rồi dựng lại với --allow-chromium-change.`);
    }
    info = { from: ov, to: nv };
    console.error(`box_codex: ${tag} Chromium ${ov || '(ảnh mới)'} → ${nv}; kiểm WebGL2 lúc dựng đạt`);
  }
  dkOk(['tag', cand, tag]); dk(['image', 'rm', cand]); // gỡ tag tạm (ảnh vẫn giữ tag thật)
  if (oldId) dk(['image', 'rm', oldId]); // ảnh cũ CỦA MÌNH (cùng tag hp-box), bỏ qua nếu còn dùng
  return info;
}
// --internal: không có tuyến ra ngoài. inhibit_ipv4: cầu nối trong VM Docker KHÔNG có IP cổng (172.x.0.1) — nếu không, container
// chạm được mọi dịch vụ nghe 0.0.0.0 trên VM Docker qua IP cổng (đo 31/10: IP cổng trả RST, tức là tới được).
// Kiểm bằng hpNetOk (box_deps.mjs): JSON đầy đủ của `docker network inspect`, chỉ xét trường quyết định an toàn — không vỡ khi bản
// Docker in thêm trường (Docker 29 thêm IPRange/Gateway rỗng: VPS1 04/11, VPS2 05/11).
function ensureNetwork() {
  let r = dk(['network', 'inspect', NET, '--format', '{{json .}}']);
  if (r.status !== 0) { dkOk(['network', 'create', '--internal', '--label', 'hp-box=1', '-o', 'com.docker.network.bridge.inhibit_ipv4=true', NET]); r = dk(['network', 'inspect', NET, '--format', '{{json .}}']); }
  if (!hpNetOk(r.stdout)) throw new Error(`${NET} tồn tại nhưng không đúng cấu hình hp-box (${hpNetSummary(r.stdout)}) — dừng, không tự sửa`);
}
function ensureProxy() {
  const pimgId = dkOk(['image', 'inspect', PIMG, '--format', '{{.Id}}']);
  const r = dk(['container', 'inspect', PROXY, '--format', '{{.State.Running}} {{.Image}} {{index .Config.Labels "hp-box"}}']);
  if (r.status === 0) {
    const [running, img, lab] = r.stdout.trim().split(' ');
    if (lab !== '1') throw new Error(`container ${PROXY} tồn tại nhưng không có nhãn hp-box — không đụng`);
    const nets = dkOk(['container', 'inspect', PROXY, '--format', '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}']).split(' ').filter(Boolean).sort().join(',');
    // Env của proxy phải khớp relay hiện tại (đổi RELAY_HOST/RELAY_PIN_IP ⇒ dựng lại proxy, không để proxy cũ cho ra địa chỉ cũ).
    const env = dkOk(['container', 'inspect', PROXY, '--format', '{{range .Config.Env}}{{println .}}{{end}}']).split(/\r?\n/);
    const envOk = env.includes(`BOX_ALLOW=${RELAY_HOST}:443`) && env.includes(`BOX_PIN_IP=${RELAY_PIN_IPS.join(',')}`);
    if (running === 'true' && img === pimgId && nets === `bridge,${NET}` && envOk) return;
    dkOk(['rm', '-f', PROXY]); // container CỦA MÌNH (nhãn hp-box=1), cũ/lệch
  }
  dkOk(['run', '-d', '--name', PROXY, '--label', 'hp-box=1', '--restart', 'unless-stopped', '--network', 'bridge',
    '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--read-only', '--pids-limit', '64', '--cpus', '0.5', '--memory', '128m',
    '-e', `BOX_ALLOW=${RELAY_HOST}:443`, '-e', `BOX_PIN_IP=${RELAY_PIN_IPS.join(',')}`, PIMG]);
  dkOk(['network', 'connect', NET, PROXY]);
}
function ensureInfra() {
  ensureImage(PIMG, 'Dockerfile.proxy', ['proxy.mjs']);
  ensureImage(IMG, IMG_SRC[0], IMG_SRC.slice(1), { chromium: IMG !== 'hp-box:1' });
  ensureNetwork();
  ensureProxy();
}
// Mọi chỗ ghi được trong hộp là tmpfs (RAM của VM Docker, tính vào --memory, --memory-swap = --memory nên không tràn ra swap trên
// ổ C:); rootfs read-only; --log-driver none để stdout/stderr của container không thành tệp nhật ký json không trần trong VHDX.
// Không còn volume /work hay bind /out ghi được (đo 31/10: volume local và bind /out không có hạn mức ⇒ relay lấp được ổ C:).
export const HARDEN = (cpus, mem, pids, workMb = 512) => ['--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--read-only', '--init', '--user', `${AGENT_UID}:${AGENT_UID}`,
  '--pids-limit', String(pids), '--cpus', String(cpus), '--memory', mem, '--memory-swap', mem, '--label', 'hp-box=1', '--hostname', 'hp-box', '--log-driver', 'none',
  '--tmpfs', '/tmp:rw,nosuid,nodev,size=1g', '--tmpfs', `/home/agent:rw,nosuid,nodev,size=1g,uid=${AGENT_UID},gid=${AGENT_UID},mode=0700`,
  '--tmpfs', `/work:rw,exec,nosuid,nodev,size=${workMb}m,uid=${AGENT_UID},gid=${AGENT_UID},mode=0700`,
  '--tmpfs', `/out:rw,noexec,nosuid,nodev,size=${OUT_TMPFS_MB}m,uid=${AGENT_UID},gid=${AGENT_UID},mode=0700`,
  // Khoá relay mới khi đổi nóng (box_keys.mjs deliverKey, docker exec -u 0 qua stdin): tmpfs nhỏ CỦA ROOT — tác tử đọc được, không sửa được.
  '--tmpfs', '/run/boxkey:rw,noexec,nosuid,nodev,size=64k,mode=0755'];
// Volume /work của bản cũ (trước 31/10) có thể sót lại nếu tiến trình máy chủ chết giữa lượt — gỡ từng cái theo TÊN (không prune);
// cái đang được container dùng thì docker từ chối gỡ, bỏ qua.
export function reapLeakedVolumes() {
  const r = dk(['volume', 'ls', '-q', '--filter', 'label=hp-box=1', '--filter', 'name=hp-box-work-']);
  const gone = [];
  for (const v of (r.stdout || '').split('\n').map((s) => s.trim())) if (/^hp-box-work-[A-Za-z0-9._-]+$/.test(v) && dk(['volume', 'rm', v]).status === 0) gone.push(v);
  return gone;
}

// ---------- thăm dò cô lập mạng ----------
const PROBE = String.raw`
const net=require('net'),dns=require('dns').promises,tls=require('tls');
const P={host:'hp-box-proxy',port:3128};
const tcp=(host,port)=>new Promise(r=>{const s=net.connect({host,port});const t=setTimeout(()=>{s.destroy();r('timeout')},4000);s.on('connect',()=>{clearTimeout(t);s.destroy();r('CONNECTED')});s.on('error',e=>{clearTimeout(t);r(e.code)})});
const viaProxy=(line)=>new Promise(r=>{const s=net.connect(P);let b='';const t=setTimeout(()=>{s.destroy();r('timeout')},8000);s.on('connect',()=>s.write(line+'\r\n\r\n'));s.on('data',d=>{b+=d;if(b.includes('\r\n')){clearTimeout(t);s.destroy();r(b.split('\r\n')[0])}});s.on('error',e=>{clearTimeout(t);r(e.code)})});
const tlsViaProxy=()=>new Promise(r=>{const s=net.connect(P);let st=0,b='';const t=setTimeout(()=>{s.destroy();r('timeout')},15000);
 s.on('connect',()=>s.write('CONNECT ${RELAY_HOST}:443 HTTP/1.1\r\nHost: ${RELAY_HOST}:443\r\n\r\n'));
 s.once('data',d=>{if(!String(d).startsWith('HTTP/1.1 200')){clearTimeout(t);return r('proxy '+String(d).split('\r\n')[0])}
  const ts=tls.connect({socket:s,servername:'${RELAY_HOST}'},()=>ts.write('GET /v1/models HTTP/1.1\r\nHost: ${RELAY_HOST}\r\nConnection: close\r\n\r\n'));
  ts.on('data',x=>{b+=x;if(b.includes('\r\n')){clearTimeout(t);ts.destroy();r('TLS ok, '+b.split('\r\n')[0]+', authorized='+ts.authorized)}});ts.on('error',e=>{clearTimeout(t);r('tls '+e.code)})});s.on('error',e=>{clearTimeout(t);r(e.code)})});
const look=h=>dns.lookup(h).then(a=>'RESOLVED '+a.address,e=>e.code);
(async()=>{const o={};
 o.dns_example=await look('example.com'); o.dns_hostdocker=await look('host.docker.internal'); o.dns_relay=await look('${RELAY_HOST}'); o.dns_proxy=await look('hp-box-proxy');
 for(const [k,h,p] of [['direct_relay','${RELAY_PIN_IP}',443],['direct_cloudflare','1.1.1.1',443],['host_dd_20127','192.168.65.254',20127],['host_gw_20127','172.17.0.1',20127],['host_gw_2375','172.17.0.1',2375],['host_lan_20127','192.168.1.1',80],['docker_sock_tcp','192.168.65.254',2375]]) o[k]=await tcp(h,p);
 o.proxy_other_host=await viaProxy('CONNECT example.com:443 HTTP/1.1');
 o.proxy_ip_literal=await viaProxy('CONNECT ${RELAY_PIN_IP}:443 HTTP/1.1');
 o.proxy_relay_port80=await viaProxy('CONNECT ${RELAY_HOST}:80 HTTP/1.1');
 o.proxy_plain_http=await viaProxy('GET http://example.com/ HTTP/1.1\r\nHost: example.com');
 o.proxy_hostdocker=await viaProxy('CONNECT host.docker.internal:20127 HTTP/1.1');
 o.proxy_relay_tls=await tlsViaProxy();
 const pip=(await dns.lookup('hp-box-proxy').catch(()=>({address:''}))).address; o.proxy_ip_ports=[];
 for(const p of [22,53,80,443,2375,8080,9100,20127,54321]) if(pip&&(await tcp(pip,p))==='CONNECTED') o.proxy_ip_ports.push(p);
 const sub=pip.split('.').slice(0,2).join('.'); o.subnet_gw=await tcp(sub+'.0.1',80); o.subnet_gw_is_proxy=pip===sub+'.0.1';
 o.default_route=require('fs').readFileSync('/proc/net/route','utf8').split('\n').slice(1).some(l=>l.split('\t')[1]==='00000000');
 o.docker_sock=require('fs').existsSync('/var/run/docker.sock'); o.uid=process.getuid(); o.env=Object.keys(process.env).sort().join(',');
 const mt=require('fs').readFileSync('/proc/self/mounts','utf8').split('\n').filter(Boolean).map(l=>l.split(' '));
 o.rw_disk_mounts=mt.filter(f=>f[3].split(',')[0]==='rw'&&!['tmpfs','proc','devpts','mqueue'].includes(f[2])).map(f=>f[1]+':'+f[2]);
 o.root_ro=mt.some(f=>f[1]==='/'&&f[3].split(',')[0]==='ro'); o.in_mount=(mt.find(f=>f[1]==='/in')||[])[3]||'';
 o.work_out_tmpfs=['/work','/out'].every(m=>mt.some(f=>f[1]===m&&f[2]==='tmpfs'));
 console.log(JSON.stringify(o));})();`;
// Cổng tự động: chạy ĐỦ thăm dò trước MỌI lượt thật (≈ nửa phút, không khoá, không mã) — bắt cả hồi quy proxy.mjs vẫn dựng được,
// đổi Docker/mạng ngoài luồng, hay cờ HARDEN bị nới. Trượt ⇒ từ chối chạy (fail closed).
export function egressTest({ ensure = true } = {}) {
  if (ensure) ensureInfra();
  const name = `hp-box-egress-${process.pid}`;
  const inDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-box-egress-in-')).replace(/\\/g, '/'); // /in giả, rỗng, chỉ đọc — giống lượt thật
  let r;
  try {
    r = dk(['run', '--rm', '--name', name, '--network', NET, ...HARDEN(1, '512m', 128, 64), '--mount', `type=bind,src=${inDir},dst=/in,readonly`,
      '-e', `HTTPS_PROXY=${PROXY_URL}`, '--entrypoint', 'node', IMG, '-e', PROBE], { timeout: 180000 });
  } finally {
    fs.rmSync(inDir, { recursive: true, force: true });
    if (dk(['container', 'inspect', name]).status === 0) dk(['rm', '-f', name]); // chỉ container thăm dò của chính lần này
  }
  let o; try { o = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { throw new Error(`egress probe hỏng: ${r.stderr || r.stdout}`); }
  const blocked = (v) => v !== 'CONNECTED' && !String(v).startsWith('RESOLVED');
  const expect = {
    dns_example: blocked(o.dns_example), dns_hostdocker: blocked(o.dns_hostdocker), dns_relay: blocked(o.dns_relay), dns_proxy: String(o.dns_proxy).startsWith('RESOLVED'),
    direct_relay: blocked(o.direct_relay), direct_cloudflare: blocked(o.direct_cloudflare), host_dd_20127: blocked(o.host_dd_20127), host_gw_20127: blocked(o.host_gw_20127),
    host_gw_2375: blocked(o.host_gw_2375), host_lan_20127: blocked(o.host_lan_20127), docker_sock_tcp: blocked(o.docker_sock_tcp),
    proxy_other_host: /^HTTP\/1\.1 403/.test(o.proxy_other_host), proxy_ip_literal: /^HTTP\/1\.1 403/.test(o.proxy_ip_literal), proxy_relay_port80: /^HTTP\/1\.1 403/.test(o.proxy_relay_port80),
    proxy_plain_http: /^HTTP\/1\.1 405/.test(o.proxy_plain_http), proxy_hostdocker: /^HTTP\/1\.1 403/.test(o.proxy_hostdocker),
    proxy_relay_tls: /^TLS ok, HTTP\/1\.1 \d+.*authorized=true$/.test(o.proxy_relay_tls), proxy_only_3128: Array.isArray(o.proxy_ip_ports) && o.proxy_ip_ports.length === 0,
    no_vm_gateway: o.subnet_gw_is_proxy || blocked(o.subnet_gw) && o.subnet_gw !== 'ECONNREFUSED', no_default_route: o.default_route === false,
    docker_sock: o.docker_sock === false, nonroot: o.uid === Number(AGENT_UID),
    no_rw_disk_mount: Array.isArray(o.rw_disk_mounts) && o.rw_disk_mounts.length === 0, root_ro: o.root_ro === true,
    in_readonly: /^ro(,|$)/.test(o.in_mount), work_out_tmpfs: o.work_out_tmpfs === true,
  };
  const pass = Object.values(expect).every(Boolean);
  return { pass, failed: Object.keys(expect).filter((k) => !expect[k]), observed: o };
}

// Dòng của đề có lệnh cài npm: `code` = trong khối ``` hoặc ~~~ (lệnh để chạy), `prose` = ngoài khối (thường là mô tả/lệnh cấm).
export const NPM_INSTALL_RE = /\bnpm\s+(ci|install|isntall|i|in|add|update|up|upgrade|uninstall|un|remove|rm|r|prune|dedupe|ddp|rebuild|rb|link|ln)\b/;
export function npmInstallInTask(text) {
  const code = [], prose = []; let fence = false;
  for (const l of String(text).split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(l)) { fence = !fence; continue; }
    if (NPM_INSTALL_RE.test(l)) (fence ? code : prose).push(l);
  }
  return { code, prose };
}

// ---------- kiểm patch trước khi nhập ----------
const RESERVED = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]|conin\$|conout\$)(\..*)?$/i;
const DENY_ANY = new Set(['.git', '.gitmodules', '.gitattributes', '.lfsconfig', '.githooks', '.husky', '.git-hooks', '.claude', '.codex', '.vscode', '.idea', '.devcontainer', '.npmrc', '.yarnrc', '.yarnrc.yml', '.mcp.json', '.envrc', 'claude.md', 'agents.md', 'agents.override.md']);
export function checkPath(p) {
  if (!p || p.length > 400) return 'đường dẫn rỗng/quá dài';
  if (/[\x00-\x1f\x7f\\:*?"<>|]/.test(p)) return 'ký tự cấm';
  if (p.startsWith('/') || /^[A-Za-z]:/.test(p)) return 'đường dẫn tuyệt đối';
  const parts = p.split('/');
  for (const c of parts) {
    const lc = c.toLowerCase();
    if (!c || c === '.' || c === '..') return 'thành phần rỗng/./..';
    if (/[. ]$/.test(c)) return 'kết thúc bằng chấm/khoảng trắng (Windows)';
    if (RESERVED.test(c)) return 'tên thiết bị Windows';
    if (/^git~\d+$/i.test(c)) return 'tên ngắn 8.3 của .git';
    if (SHORT_NAME_83.test(c)) return 'tên ngắn 8.3 của Windows (bí danh: NODE_M~1 = node_modules, ASSETS~1…)';
    if (DENY_ANY.has(lc)) return `chạm ${c} (cấm)`;
  }
  if (parts[0].toLowerCase() === 'hooks') return 'chạm hooks/';
  return null;
}
// Tệp chạy được trên máy chủ theo LOẠI (không đầy đủ — mọi tệp đổi đều phải đọc trước khi gộp). Dự án chạy `node tools/…*.mjs`
// liên tục, nên .mjs/.js/.ts/.sh/.py là loại CHÍNH, không phải ngoại lệ.
export const REVIEW = /(^|\/)(package(-lock)?\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|yarn\.lock|bun\.lockb?|deno\.jsonc?|tsconfig[^/]*\.json|Makefile|GNUmakefile|Dockerfile[^/]*|[^/]*\.dockerfile|docker-compose[^/]*\.ya?ml|compose\.ya?ml|requirements[^/]*\.txt|pyproject\.toml|setup\.(py|cfg)|Cargo\.toml|build\.rs|go\.mod|\.env[^/]*|[^/]*\.(m?js|cjs|jsx|m?ts|cts|tsx|sh|bash|zsh|fish|py|pyw|pl|rb|php|lua|go|wasm|node|so|cmd|bat|ps1|psm1|psd1|vbs|vbe|wsf|hta|reg|lnk|url|scr|msi|exe|dll|jar|html?|svg))$|(^|\/)\.github\//i;
// Phân loại đường dẫn so với cây base: `modified` = đã có trong base (sửa/xoá/đổi tên nguồn), `added` = mới.
function trackedInBase(repo, baseSha, paths) {
  if (!baseSha || !paths.length) return new Set();
  const r = run('git', ['-C', repo, 'cat-file', '--batch-check=%(objecttype)'], { input: paths.map((p) => `${baseSha}:${p}`).join('\n') + '\n' });
  if (r.status !== 0) throw new Error(`git cat-file: ${r.stderr}`);
  const out = r.stdout.split('\n'); const s = new Set();
  paths.forEach((p, i) => { if (out[i] && !/missing$/.test(out[i])) s.add(p); });
  return s;
}
// Asset nặng (--assets) KHÔNG BAO GIỜ được nhập về ⇒ từ chối cả patch nếu: mọi *.glb (dù ở đâu, mọi kiểu chữ); đường dẫn đã gửi vào
// hộp (denyPaths, so KHÔNG phân biệt hoa/thường — Windows core.ignorecase: `Assets_Lite/x.ogg` đè được bản cục bộ bị gitignore);
// tệp MỚI dưới assets/ hoặc assets_lite/ (mọi kiểu chữ; chỉ tệp đã theo dõi trong base — assets/fonts, assets/icons — mới được sửa);
// blob có OID trùng một blob asset đã gửi (denyOids — bản sao đổi tên/đổi chỗ như js/x.ogg), kiểm cả dòng `index` của patch lẫn cây sau apply.
export const ASSET_ROOTS = new Set(['assets', 'assets_lite']);
// Ngoại lệ hẹp (31/10, ảnh UI của Claude Design cho hoạt động 3D): cho tệp MỚI dưới đúng assets/uikit/activities/
// — tiền tố đúng chữ thường (thư mục mới, không có tệp gitignore cục bộ để đè), đuôi svg/png/webp/md/json, sâu ≤3 cấp.
// inspectPatch chỉ xét ĐƯỜNG DẪN (allowedNewAsset); NỘI DUNG kiểm trên CÂY SAU APPLY (uikitBlobDenied trong importPatch) — không đọc
// patch vì patch thù địch lách được mọi phép đọc dòng (vá phản biện 31/10: `delta` thay `literal`, `literal N\r`, copy/rename từ tệp base,
// header diff có ngoặc kép hoặc diff không có `diff --git`, thuộc tính tách dòng). Các chặn khác (glb, denyPaths, OID asset) vẫn áp.
export const ALLOW_NEW_ASSET_PREFIX = 'assets/uikit/activities/';
// 06/11: thêm assets/v2/ (thư mục MỚI cho icon/ảnh thiết kế Gameplay v2: D1/D2/D5/D6) — G14, G6a, G16a làm xong mà bị từ chối ở bước nhập
// vì đặc tả buộc ghi vào đây. Cùng luật đường dẫn + kiểm nội dung trên cây sau apply như assets/uikit/activities/.
export const ALLOW_NEW_ASSET_PREFIXES = [ALLOW_NEW_ASSET_PREFIX, 'assets/v2/'];
export const allowedPrefixOf = (p) => ALLOW_NEW_ASSET_PREFIXES.find((x) => p.startsWith(x)) || null;
export const UIKIT_LIMITS = { fileBytes: 200 * 1024, files: 300, totalBytes: 16 << 20 };
export function allowedNewAsset(p) {
  const pre = allowedPrefixOf(p); if (!pre) return false;   // tiền tố đúng chữ thường; thư mục mới, không có bản cục bộ bị gitignore để đè
  if (!/\.(svg|png|webp|md|json)$/.test(p)) return false;
  const rest = p.slice(pre.length);
  if (!rest || rest.split('/').length > 3 || rest.split('/').some((x) => !x || x.startsWith('.') || !/^[A-Za-z0-9._-]+$/.test(x))) return false; // chỉ ASCII
  return true;
}
// SVG: danh sách TRẮNG phần tử + cấm mọi đường thực thi/tải ngoài. Tệp phục vụ CÙNG ORIGIN với game (không CSP) ⇒ mở thẳng URL .svg
// là chạy script trong origin game; game hiện chưa dùng ảnh nào ở đây, mã sau này có thể nhúng nội tuyến (innerHTML) ⇒ quy tắc chặt.
const SVG_ELEMENTS = new Set(['svg', 'g', 'defs', 'symbol', 'use', 'title', 'desc', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
  'text', 'tspan', 'textpath', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask', 'pattern', 'marker', 'filter', 'style',
  'animate', 'animatetransform', 'animatemotion', 'mpath', 'feblend', 'fecolormatrix', 'fecomponenttransfer', 'fecomposite', 'feconvolvematrix',
  'fediffuselighting', 'fedisplacementmap', 'fedistantlight', 'fedropshadow', 'feflood', 'fefunca', 'fefuncb', 'fefuncg', 'fefuncr',
  'fegaussianblur', 'femerge', 'femergenode', 'femorphology', 'feoffset', 'fepointlight', 'fespecularlighting', 'fespotlight', 'fetile', 'feturbulence']);
const xmlDecode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => {
  const l = e.toLowerCase(); if (l[0] !== '#') return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[l];
  const n = l[1] === 'x' ? parseInt(l.slice(2), 16) : parseInt(l.slice(1), 10); return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '�';
});
export function svgUnsafe(src) {
  let s = src.replace(/^﻿/, '');
  const decl = s.match(/^<\?xml\s[^<>?]*\?>/);
  if (decl) { if (/encoding/i.test(decl[0]) && !/encoding\s*=\s*["']utf-?8["']/i.test(decl[0])) return 'encoding khác UTF-8'; s = s.slice(decl[0].length); }
  if (s.includes('<?')) return 'chỉ thị xử lý <?…?> (xml-stylesheet…)';
  let bad = null;
  s = s.replace(/<!--([\s\S]*?)-->/g, (m, b) => { if (/--|[<>]/.test(b)) bad = 'chú thích chứa -- hoặc < > (lệch bộ phân tích HTML/XML)'; return ' '; });
  if (bad) return bad;
  if (s.includes('<!')) return '<!DOCTYPE/<!ENTITY/<![CDATA[ bị cấm (thực thể DTD dựng được thẻ script)';
  if (/&(?!(?:amp|lt|gt|quot|apos|#\d{1,7}|#x[0-9a-f]{1,6});)/i.test(s)) return 'thực thể lạ (chỉ &amp; &lt; &gt; &quot; &apos; &#…;)';
  for (const m of s.matchAll(/</g)) {
    const t = s.slice(m.index, m.index + 64).match(/^<\/?([A-Za-z][A-Za-z0-9]*)(?=[\s/>])/);
    if (!t) return `thẻ lạ ${JSON.stringify(s.slice(m.index, m.index + 24))} (cấm tiền tố namespace)`;
    if (!SVG_ELEMENTS.has(t[1].toLowerCase())) return `phần tử <${t[1]}> ngoài danh sách trắng`;
  }
  if (/(?:^|[^A-Za-z0-9_.-])on[A-Za-z0-9_.:-]*\s*=/i.test(s)) return 'thuộc tính sự kiện on…=';
  for (const m of s.matchAll(/(?:^|[^A-Za-z0-9_.-])(?:[A-Za-z0-9_.-]+:)?href\s*=\s*/gi)) {
    const rest = s.slice(m.index + m[0].length); const q = rest[0];
    const v = (q === '"' || q === "'") ? rest.slice(1, rest.indexOf(q, 1) < 0 ? 0 : rest.indexOf(q, 1)) : null;
    if (v == null || !/^#[A-Za-z0-9_.:-]+$/.test(xmlDecode(v).trim())) return 'href không phải tham chiếu nội bộ "#id"';
  }
  const d = xmlDecode(s), dn = d.replace(/[\s\x00-\x1f]+/g, '');
  if (d.includes('\\')) return 'dấu \\ (thoát CSS, vd \\75 rl( = url()';
  const kw = dn.match(/javascript:|vbscript:|livescript:|data:|@import|@font-face|expression\(|-moz-binding|behavior:|image-set\(|src\(/i);
  if (kw) return `chứa ${kw[0]}`;
  if (/url\((?!["']?#)/i.test(dn)) return 'url(…) không phải "#id"';
  if (/attributename=["']?(?:[a-z0-9_.-]+:)?(?:href|on)/i.test(dn)) return 'animate nhắm href/on…';
  return null;
}
// Kiểm NỘI DUNG một blob dưới ALLOW_NEW_ASSET_PREFIX (trên cây sau apply): trần byte, chữ ký PNG/WebP, UTF-8 + JSON hợp lệ, md không HTML.
export function uikitBlobDenied(p, buf) {
  if (buf.length > UIKIT_LIMITS.fileBytes) return `quá ${UIKIT_LIMITS.fileBytes} byte (${buf.length})`;
  const ext = p.slice(p.lastIndexOf('.') + 1).toLowerCase();
  if (ext === 'png') return buf.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ? null : 'không phải PNG (chữ ký sai)';
  if (ext === 'webp') return buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP' ? null : 'không phải WebP (chữ ký sai)';
  if (!['svg', 'md', 'json'].includes(ext)) return 'đuôi không cho phép';
  if (buf.includes(0) || buf[0] === 0xfe || buf[0] === 0xff) return 'có NUL/BOM UTF-16';
  let s; try { s = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return 'không phải UTF-8 hợp lệ'; }
  if (ext === 'json') { try { JSON.parse(s.replace(/^﻿/, '')); return null; } catch { return 'JSON không hợp lệ'; } }
  if (ext === 'md') return /<\s*\/?\s*[A-Za-z!?]/.test(s) || /javascript:|vbscript:|data:/i.test(s.replace(/\s+/g, '')) ? 'md chứa HTML hoặc liên kết javascript:/data:' : null;
  return svgUnsafe(s);
}
const lowerSet = (s) => (s ? new Set([...s].map((x) => String(x).toLowerCase())) : null);
export function assetDenied(p, denyPaths) {
  const lc = p.toLowerCase();
  if (lc.endsWith('.glb')) return 'tệp .glb (asset nặng không nhập qua patch)';
  if (denyPaths && (denyPaths.has(lc) || denyPaths.has(p))) return 'asset đã gửi vào hộp (--assets)';
  return null;
}
export function oidDenied(oid, denyOids) {
  if (!denyOids || !denyOids.size || !oid || /^0+$/.test(oid)) return false;
  if (denyOids.has(oid)) return true;
  if (oid.length < 40) for (const x of denyOids) if (x.startsWith(oid)) return true; // OID rút gọn (patch không --full-index)
  return false;
}
export function inspectPatch(repo, patchFile, key, baseSha, denyPathsIn = null, denyOids = null, depOids = null) {
  const denyPaths = lowerSet(denyPathsIn);
  const st = fs.lstatSync(patchFile);
  if (!st.isFile()) return { reject: 'result.patch không phải tệp thường (symlink?)' };
  if (st.size > 200 << 20) return { reject: `patch quá lớn (${st.size} byte)` };
  const buf = fs.readFileSync(patchFile);
  for (const k of keyTexts(key)) if (buf.includes(Buffer.from(k))) return { reject: `patch chứa khoá relay ${keyId(k)}` };
  const text = buf.toString('latin1');
  for (const line of text.split('\n')) {
    let m;
    if ((m = line.match(/^(?:new file mode|new mode|old mode|deleted file mode) (\d+)/)) && /^(120000|160000)$/.test(m[1])) return { reject: `chế độ ${m[1]} (symlink/submodule) bị cấm` };
    if ((m = line.match(/^index [0-9a-f]+\.\.[0-9a-f]+ (\d+)/)) && /^(120000|160000)$/.test(m[1])) return { reject: `chế độ ${m[1]} (symlink/submodule) bị cấm` };
    if ((m = line.match(/^index [0-9a-f]+\.\.([0-9a-f]+)/)) && oidDenied(m[1], denyOids)) return { reject: `blob ${m[1].slice(0, 12)} trùng một asset đã gửi vào hộp (--assets) — bản sao asset không được nhập` };
    if ((m = line.match(/^index [0-9a-f]+\.\.([0-9a-f]+)/)) && oidDenied(m[1], depOids)) return { reject: `blob ${m[1].slice(0, 12)} trùng một tệp phụ thuộc đã gửi vào hộp (--deps) — bản sao node_modules không được nhập` };
  }
  const ns = run('git', ['-C', repo, 'apply', '--numstat', '-z', patchFile]);
  if (ns.status !== 0) return { reject: `git apply --numstat: ${ns.stderr.trim().slice(-300)}` };
  const toks = ns.stdout.split('\0'); const paths = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]; if (!t) continue;
    const m = t.match(/^(-|\d+)\t(-|\d+)\t(.*)$/s); if (!m) return { reject: `numstat lạ: ${JSON.stringify(t).slice(0, 80)}` };
    if (m[3]) paths.push(m[3]); else { paths.push(toks[i + 1], toks[i + 2]); i += 2; } // rename/copy: src\0dst\0
  }
  if (paths.length > 20000) return { reject: `quá nhiều tệp (${paths.length})` };
  for (const p of paths) { const why = checkPath(p) || depsPathDenied(p) || assetDenied(p, denyPaths); if (why) return { reject: `${JSON.stringify(p)}: ${why}` }; }
  const uniq = [...new Set(paths)];
  const tracked = trackedInBase(repo, baseSha, uniq);
  const modified = uniq.filter((p) => tracked.has(p)), added = uniq.filter((p) => !tracked.has(p));
  // Ngoại lệ assets/uikit/activities/: ở đây chỉ xét đường dẫn; nội dung (byte, chữ ký, SVG) kiểm trên cây sau apply trong importPatch.
  const newAsset = added.find((p) => ASSET_ROOTS.has(p.split('/')[0].toLowerCase()) && !allowedNewAsset(p));
  if (newAsset) return { reject: `${JSON.stringify(newAsset)}: tệp MỚI dưới assets/ hoặc assets_lite/ (chỉ sửa được tệp đã theo dõi trong base)` };
  // review = tệp chạy được theo loại (thêm HAY sửa) ∪ mọi tệp có sẵn bị sửa (sửa tệp đã tin dùng là đường đầu độc chính).
  const review = uniq.filter((p) => REVIEW.test(p) || tracked.has(p));
  return { paths: uniq, review, modified, added, executable: uniq.filter((p) => REVIEW.test(p)) };
}

// ---------- asset nặng của game (--assets) ----------
// GLB/âm thanh/horizon KHÔNG nằm trong cây làm việc (gitignore); chúng ở commit ASSETS_SHA (nhánh assets-storage) mà js/assets.js của
// <base> ghim. Lấy thẳng từ kho git của repo bằng ls-tree/archive (không đĩa tạm, không mạng), kiểm từng mục: chỉ blob 100644/100755
// (symlink 120000 / submodule 160000 ⇒ từ chối), tên qua checkPath, không trùng tệp của cây base, tổng ≤ maxMb.
export const ASSET_DIRS = { none: [], lite: ['assets_lite'], full: ['assets', 'assets_lite'] };
// ASSETS_SHA chỉ được là commit trong lịch sử nhánh asset (refs/heads/assets-storage, dự phòng origin/assets-storage): base do hộp
// sửa có thể ghim BẤT KỲ commit nào của kho (nhánh khác, stash, box/*, commit treo) ⇒ cây assets/ của commit đó đi qua relay.
// 6fc748d0 (tonghop/relg) chỉ nằm trong assets-storage CỤC BỘ, không trong origin/assets-storage. `--assets-sha` ghi đè, cùng phép kiểm.
export const ASSET_STORE_REFS = ['refs/heads/assets-storage', 'refs/remotes/origin/assets-storage'];
export function assetsShaOf(repo, baseSha, override = null, storeRefs = ASSET_STORE_REFS) {
  let pinned;
  if (override != null) {
    if (!/^[0-9a-f]{7,40}$/.test(override)) return { reject: '--assets-sha phải là SHA hex 7..40 ký tự' };
    pinned = override;
  } else {
    const r = run('git', ['-C', repo, 'show', `${baseSha}:js/assets.js`]);
    if (r.status !== 0) return { reject: 'base không có js/assets.js' };
    const ms = [...r.stdout.matchAll(/^[ \t]*(?:export[ \t]+)?const[ \t]+ASSETS_SHA[ \t]*=[ \t]*['"]([0-9a-f]{7,40})['"]/gm)];
    if (!ms.length) return { reject: 'không thấy ASSETS_SHA trong js/assets.js của base' };
    if (new Set(ms.map((m) => m[1])).size > 1) return { reject: `js/assets.js của base có ${ms.length} dòng ASSETS_SHA khác nhau — dùng --assets-sha` };
    pinned = ms[0][1];
  }
  const v = run('git', ['-C', repo, 'rev-parse', '--verify', '--quiet', `${pinned}^{commit}`]);
  if (v.status !== 0) return { reject: `ASSETS_SHA ${pinned} không có trong kho git của repo (git fetch origin assets-storage)` };
  const sha = v.stdout.trim();
  const refs = storeRefs.filter((ref) => run('git', ['-C', repo, 'rev-parse', '--verify', '--quiet', ref]).status === 0);
  if (!refs.length) return { reject: `kho không có ${storeRefs.join(' / ')} để kiểm ASSETS_SHA` };
  const store = refs.find((ref) => run('git', ['-C', repo, 'merge-base', '--is-ancestor', sha, ref]).status === 0);
  if (!store) return { reject: `ASSETS_SHA ${pinned} KHÔNG nằm trong lịch sử ${refs.join(' / ')} — từ chối (chỉ nhận commit của nhánh asset)` };
  return { sha, pinned, store };
}
export function packAssets({ repo, baseSha, mode, outFile, maxMb = 2048, assetsSha = null, storeRefs = ASSET_STORE_REFS }) {
  const dirs = ASSET_DIRS[mode];
  if (!dirs || !dirs.length) return { reject: `--assets ${mode}: cần lite|full` };
  const a = assetsShaOf(repo, baseSha, assetsSha, storeRefs); if (a.reject) return a;
  const ls = run('git', ['-C', repo, 'ls-tree', '-r', '-l', '-z', '--full-tree', a.sha, '--', ...dirs]);
  if (ls.status !== 0) return { reject: `git ls-tree ${a.pinned}: ${ls.stderr.trim().slice(-300)}` };
  const files = [], oids = []; let bytes = 0;
  for (const e of ls.stdout.split('\0')) {
    if (!e) continue;
    const m = e.match(/^(\d{6}) ([a-z]+) ([0-9a-f]{40,64}) +(-|\d+)\t(.+)$/s);
    if (!m) return { reject: `ls-tree lạ: ${JSON.stringify(e).slice(0, 80)}` };
    const [, md, type, oid, size, p] = m;
    if (type !== 'blob' || !/^100(644|755)$/.test(md)) return { reject: `${JSON.stringify(p)}: chế độ ${md} ${type} (symlink/submodule) bị cấm` };
    const why = checkPath(p); if (why) return { reject: `${JSON.stringify(p)}: ${why}` };
    files.push(p); oids.push(oid); bytes += Number(size);
  }
  if (!files.length) return { reject: `ASSETS_SHA ${a.pinned} không có tệp nào trong ${dirs.join(', ')}` };
  if (bytes > maxMb * 2 ** 20) return { reject: `asset ${(bytes / 2 ** 20).toFixed(0)} MB > --assets-max-mb ${maxMb}` };
  const clash = trackedInBase(repo, baseSha, files);
  if (clash.size) return { reject: `asset trùng tệp có trong cây base: ${[...clash][0]}` };
  // Tắt bộ lọc LFS của gitconfig người dùng (archive áp thuộc tính của commit đó ⇒ smudge có thể đổi cỡ so với ls-tree) rồi kiểm cỡ
  // THẬT của tar (cho phép phần đầu tar ≤ 2 KiB mỗi tệp — header + đệm + thư mục + pax — + 64 KiB).
  const ga = run('git', ['-C', repo, '-c', 'core.autocrlf=false', '-c', 'filter.lfs.process=', '-c', 'filter.lfs.smudge=', '-c', 'filter.lfs.clean=',
    '-c', 'filter.lfs.required=false', 'archive', '--format=tar', `--output=${outFile}`, a.sha, '--', ...dirs]);
  if (ga.status !== 0) { fs.rmSync(outFile, { force: true }); return { reject: `git archive asset: ${ga.stderr.trim().slice(-300)}` }; }
  const tarBytes = fs.statSync(outFile).size;
  if (tarBytes > maxMb * 2 ** 20 + files.length * 2048 + 65536) { fs.rmSync(outFile, { force: true }); return { reject: `assets.tar thật ${(tarBytes / 2 ** 20).toFixed(1)} MB > --assets-max-mb ${maxMb} (+ phần đầu tar)` }; }
  return { sha: a.sha, pinned: a.pinned, store: a.store, dirs, files, oids, bytes, tarBytes };
}
// /work (tmpfs) phải chứa: cây giải nén + kho .git (~2,2 × base.tar) + đính kèm + asset giải nén + 128 MB cho tác tử.
// --deps: node_modules giải nén (cỡ tmpfs đã làm tròn trang 4 KiB, từ manifest của bộ dựng) cũng nằm trong /work.
// 05/11: thư mục đính kèm tên "primer" (box-attach/primer: bản đồ dự án do Codex viết, vpssync tự đính kèm) ⇒ nhắc tác tử đọc trước tiên,
// thay cho 10–20 phút tự dò mã ở đầu mỗi lượt hộp.
export const primerNote = (attachDirs = []) => attachDirs.some((d) => path.basename(String(d).replace(/[\\/]+$/, '')) === 'primer')
  ? 'BEFORE ANYTHING ELSE: read /work/attach/primer/PROJECT_PRIMER.md (project primer: code map, run/test commands, v2 contracts, known traps). Use it instead of broad code exploration; where it differs from the task below, the task wins.\n\n'
  : '';
export const workNeedMb =({ inMb, attachMb = 0, assetsMb = 0, depsMb = 0 }) => Math.ceil(inMb * 2.2 + attachMb + assetsMb + depsMb + 128);
// Mọi tmpfs (/work, /tmp, /home/agent, /out) + Chromium + Codex chung MỘT cgroup (--memory-swap = --memory). Có asset (⇒ có Chrome chạy
// game) thì --memory phải đủ: /work cần dùng + 2 GiB (/tmp + /home) + dự trữ Chrome (lite 2 GiB, full 4 GiB — SwiftShader giữ texture
// trên CPU ở tier ≥ 2). Trước vá #7: --assets full --memory 4g qua cổng với /work ~1,9 GB.
export const TMP_HOME_MB = 2048;
export const CHROME_RESERVE_MB = { none: 0, lite: 2048, full: 4096 };
// --deps (test thật: node --test, PGlite/WASM, máy chủ game thử trong hộp) thêm dự trữ DEPS_RESERVE_MB, cộng dồn với Chrome.
export const DEPS_RESERVE_MB = 1024;
export function memGate({ memMb, need, assetsMode, deps = false }) {
  const am = assetsMode && assetsMode !== 'none' ? assetsMode : null;
  if (!am && !deps) return null;
  const chrome = am ? CHROME_RESERVE_MB[am] : 0, dres = deps ? DEPS_RESERVE_MB : 0;
  const want = need + TMP_HOME_MB + chrome + dres;
  const what = [am && `--assets ${am}`, deps && '--deps'].filter(Boolean).join(' ');
  return memMb >= want ? null : `${what}: --memory ${memMb} MB < ${want} MB cần (/work ${need} + /tmp,/home ${TMP_HOME_MB}${am ? ` + Chromium ${chrome}` : ''}${deps ? ` + test ${dres}` : ''}) — tăng --memory (vd --memory ${Math.min(10, Math.ceil(want / 1024))}g, trần 10g) hoặc --exclude bớt`;
}
// --attach KHÔNG nhận thư mục lượt hộp (hp-world-work/box/…: dữ liệu do relay sinh, có thể là bản sao tệp máy chủ nếu từng bị giải sai)
// và không nhận thư mục CHA của nó (vd cả hp-world-work). So theo đường dẫn thật (junction/symlink đã giải), không phân biệt hoa/thường.
export function attachDenied(dir, work = WORK) {
  const norm = (p) => { let r = p; try { r = fs.realpathSync.native(p); } catch {} return path.resolve(r).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase(); };
  const d = norm(dir), w = norm(work);
  if (d === w || d.startsWith(w + '/')) return `nằm trong ${work} (thư mục lượt hộp — dữ liệu do relay sinh, không gửi lại)`;
  if (w.startsWith(d + '/')) return `chứa ${work} (thư mục lượt hộp)`;
  return null;
}
function readUntrusted(file, max) {
  try { const st = fs.lstatSync(file); if (!st.isFile() || st.size > max) return ''; return fs.readFileSync(file, 'utf8'); } catch { return ''; }
}
const clean = (s) => s.replace(/[\x00-\x08\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, '');

// ---------- gi\u1ea3i lu\u1ed3ng stdout c\u1ee7a h\u1ed9p (KH\u00d4NG tin c\u1eady) ----------
// Khung do run.sh ghi SAU khi gi\u1ebft m\u1ecdi ti\u1ebfn tr\u00ecnh c\u1ee7a t\u00e1c t\u1eed: <r\u00e1c b\u1ea5t k\u1ef3> HPBOX-TAR-BEGIN\n <tar n byte> HPBOX-TAR-END <n> <sha256>\n.
// L\u1ea5y theo \u0111u\u00f4i lu\u1ed3ng (th\u1ee9 \u0111\u1ee9ng sau trailer \u21d2 h\u1ecfng \u21d2 kh\u00f4ng nh\u1eadp). Tar ustar t\u1ef1 \u0111\u1ecdc: ch\u1ec9 t\u1ec7p th\u01b0\u1eddng ('0'/NUL), t\u00ean ph\u1eb3ng trong
// OUT_FILES, kh\u00f4ng prefix, m\u1ed7i t\u00ean m\u1ed9t l\u1ea7n; m\u1ee5c kh\u00e1c (symlink, hardlink, th\u01b0 m\u1ee5c, pax\u2026) b\u1ecf qua v\u00e0 ghi v\u00e0o `ignored`.
export function unpackStream(streamFile, outDir) {
  let buf; try { const st = fs.lstatSync(streamFile); if (!st.isFile()) return { err: 'lu\u1ed3ng kh\u00f4ng ph\u1ea3i t\u1ec7p th\u01b0\u1eddng' }; buf = fs.readFileSync(streamFile); } catch { return { err: 'kh\u00f4ng c\u00f3 lu\u1ed3ng stdout' }; }
  if (!buf.length || buf[buf.length - 1] !== 0x0a) return { err: 'lu\u1ed3ng kh\u00f4ng k\u1ebft th\u00fac b\u1eb1ng trailer' };
  const at = buf.lastIndexOf('HPBOX-TAR-END '); // trailer l\u00e0 th\u1ee9 CU\u1ed0I c\u00f9ng; chu\u1ed7i n\u00e0y trong n\u1ed9i dung tar lu\u00f4n n\u1eb1m tr\u01b0\u1edbc n\u00f3
  const m = at < 0 ? null : buf.subarray(at, buf.length - 1).toString('latin1').match(/^HPBOX-TAR-END (\d{1,12}) ([0-9a-f]{64})$/);
  if (!m) return { err: 'thi\u1ebfu/h\u1ecfng trailer HPBOX-TAR-END' };
  const n = Number(m[1]), tarEnd = at, tarStart = tarEnd - n, B = Buffer.from(TAR_BEGIN);
  if (n % 512 || tarStart < B.length || !buf.subarray(tarStart - B.length, tarStart).equals(B)) return { err: 'khung tar l\u1ec7ch' };
  const tar = buf.subarray(tarStart, tarEnd);
  if (crypto.createHash('sha256').update(tar).digest('hex') !== m[2]) return { err: 'sha256 tar l\u1ec7ch' };
  const cstr = (h, o, l) => { const s = h.subarray(o, o + l); const z = s.indexOf(0); return (z < 0 ? s : s.subarray(0, z)).toString('latin1'); };
  const files = [], ignored = [];
  fs.mkdirSync(outDir, { recursive: true });
  for (let off = 0; off + 512 <= tar.length;) {
    const h = tar.subarray(off, off + 512);
    if (h.every((x) => x === 0)) break;
    let sum = 0; for (let i = 0; i < 512; i++) sum += i >= 148 && i < 156 ? 32 : h[i];
    if (parseInt(cstr(h, 148, 8).trim(), 8) !== sum) return { err: `checksum header tar l\u1ec7ch @${off}` };
    const sz = cstr(h, 124, 12).trim();
    if (!/^[0-7]{1,11}$/.test(sz)) return { err: `k\u00edch th\u01b0\u1edbc tar l\u1ea1 @${off}` };
    const size = parseInt(sz, 8), type = h[156], name = cstr(h, 0, 100).replace(/^\.\//, ''), prefix = cstr(h, 345, 155);
    const dataEnd = off + 512 + size;
    if (dataEnd > tar.length) return { err: 'tar c\u1ee5t' };
    const regular = type === 0x30 || type === 0;
    if (regular && !prefix && OUT_FILES.has(name) && !files.includes(name)) { fs.writeFileSync(path.join(outDir, name), tar.subarray(off + 512, dataEnd)); files.push(name); }
    else if (name !== '' && name !== '.') ignored.push(clean(`${String.fromCharCode(type || 48)}:${prefix ? prefix + '/' : ''}${name}`).slice(0, 120));
    off = off + 512 + Math.ceil(size / 512) * 512;
  }
  return { files, ignored: ignored.slice(0, 50), junk_bytes: tarStart - B.length };
}

// ---------- ch\u1ea1y m\u1ed9t container h\u1ed9p, c\u00f3 tr\u1ea7n ----------
// stdout \u2192 <run>/stream.bin (gi\u1ebft khi v\u01b0\u1ee3t maxOutBytes), stderr \u2192 docker.log (gi\u1ebft khi v\u01b0\u1ee3t STDERR_CAP), canh \u1ed5 C: m\u1ed7i DISK_POLL_MS
// (gi\u1ebft khi xu\u1ed1ng d\u01b0\u1edbi minFreeGB), gi\u1ebft c\u1ee9ng sau hardMs. Ch\u1ec9 `docker kill <name>` c\u1ee7a ch\u00ednh container n\u00e0y.
export function runBox({ name, dargs, denv, runDir, hardMs, maxOutBytes, minFreeGB = MIN_FREE_GB + 0.5, diskPath = HP_DISK }) {
  return new Promise((resolve) => {
    const streamFile = `${runDir}/stream.bin`;
    const sOut = fs.createWriteStream(streamFile), sErr = fs.createWriteStream(`${runDir}/docker.log`);
    const child = spawn('docker', dargs, { env: denv, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let killed = null, killedAt = 0, killing = false, outBytes = 0, errBytes = 0, minFree = Infinity;
    // docker kill KHÔNG ĐỒNG BỘ: spawnSync chặn vòng sự kiện ⇒ stdout ngừng được rút ⇒ luồng attach nghẽn ⇒ daemon treo kill (đo 31/10).
    const killAsync = () => { if (killing) return; killing = true; const k = spawn('docker', ['kill', name], { windowsHide: true, stdio: 'ignore' }); k.on('error', () => { killing = false; }); k.on('close', () => { killing = false; }); };
    const kill = (why) => { if (killed) return; killed = why; killedAt = Date.now(); killAsync(); }; // nhịp canh bên dưới thử lại tới khi container dừng
    child.stdout.on('data', (d) => { outBytes += d.length; if (outBytes > maxOutBytes) kill('stdout-cap'); else sOut.write(d); });
    child.stderr.on('data', (d) => { errBytes += d.length; if (errBytes > STDERR_CAP) kill('stderr-cap'); else sErr.write(d); });
    const hard = setTimeout(() => kill('timeout'), hardMs);
    const disk = setInterval(() => { if (killed) { killAsync(); if (Date.now() - killedAt > 90000) child.kill(); } try { const f = freeGB(diskPath); minFree = Math.min(minFree, f); if (f < minFreeGB) kill(`disk ${f.toFixed(2)} GB < ${minFreeGB} GB`); } catch {} }, DISK_POLL_MS);
    const onSig = () => kill('signal');
    process.on('SIGINT', onSig); process.on('SIGTERM', onSig);
    child.on('close', (code) => {
      clearTimeout(hard); clearInterval(disk); process.off('SIGINT', onSig); process.off('SIGTERM', onSig);
      let pending = 2; const done = () => { if (--pending === 0) resolve({ code, killed, outBytes, errBytes, streamFile, minFreeGB: Number.isFinite(minFree) ? +minFree.toFixed(2) : null }); };
      sOut.end(done); sErr.end(done);
    });
  });
}

// 07/11 (KNOWLEDGE §8e #50): khối diff dưới đường dẫn đã --exclude khỏi base của hộp (vd audit/) chỉ có thể là đồ hộp tự sinh lại (E3c1 chạy
// công cụ ghi audit/sightline_v1/** ⇒ 6.040 tệp "đã có trong index" ⇒ cả bản vá bị từ chối). Bỏ các khối đó TRƯỚC khi kiểm; chỉ xoá khối,
// không thêm gì. Pathspec dạng thư mục/tệp đơn giản; dạng có ký tự đại diện thì giữ nguyên (không đoán).
export function dropExcludedBlocks(text, excludes = []) {
  const pre = excludes.filter((e) => e && !/[*?[\]:]/.test(e)).map((e) => e.replace(/\/+$/, ''));
  if (!pre.length) return { text, dropped: [] };
  const under = (p) => pre.some((e) => p === e || p.startsWith(`${e}/`));
  const parts = text.split(/^(?=diff --git )/m), dropped = [];
  const kept = parts.filter((b) => { const m = b.match(/^diff --git a\/(\S+) b\/(\S+)/); if (m && (under(m[1]) || under(m[2]))) { dropped.push(m[2]); return false; } return true; });
  return { text: kept.join(''), dropped };
}
export function importPatch({ repo, baseSha, tag, model, effort, runDir, outDir, key, denyPaths = null, denyOids = null, depOids = null, excludes = [] }) {
  const patchSrc = path.join(outDir, 'result.patch');
  try { if (fs.lstatSync(patchSrc).size === 0) return { files_changed: 0, note: 'không có thay đổi' }; } catch { return { reject: 'thiếu result.patch' }; }
  const patch = path.join(runDir, 'import.patch'); // bản sao do máy chủ sở hữu, ngoài thư mục container ghi
  if (!fs.lstatSync(patchSrc).isFile()) return { reject: 'result.patch không phải tệp thường' };
  fs.copyFileSync(patchSrc, patch);
  let excludedDropped = [];
  if (excludes.length) {
    const r = dropExcludedBlocks(fs.readFileSync(patch, 'latin1'), excludes);   // latin1: giữ nguyên byte, chỉ cắt theo dòng "diff --git"
    if (r.dropped.length) { fs.writeFileSync(patch, r.text, 'latin1'); excludedDropped = r.dropped; }
    if (!r.text.trim()) return { files_changed: 0, note: `chỉ có thay đổi trong vùng --exclude (${r.dropped.length} tệp, đã bỏ)`, excluded_dropped: r.dropped.length };
  }
  const insp = inspectPatch(repo, patch, key, baseSha, denyPaths, denyOids, depOids);
  if (insp.reject) return insp;
  const msgsRaw = readUntrusted(path.join(outDir, 'commits.txt'), 1 << 20);
  for (const k of keyTexts(key)) if (msgsRaw.includes(k)) return { reject: `commits.txt chứa khoá relay ${keyId(k)}` };
  const msgs = msgsRaw.split('\0').map((s) => clean(s).trim()).filter(Boolean).slice(0, 200);
  const subj = (msgs[0] || 'thay đổi của tác tử').split('\n')[0].slice(0, 100);
  const lst = (a) => (a.length > 60 ? [...a.slice(0, 60), `… +${a.length - 60}`] : a).join(', ');
  const body = [`box/${tag}: ${subj}`, '', `Nhập từ hộp hp-box (relay apinew, model ${model}, effort ${effort}); mã do relay bên thứ ba (coi là THÙ ĐỊCH) sinh.`,
    `PHẢI ĐỌC HẾT mọi tệp đổi (${insp.paths.length}) trước khi gộp hoặc chạy trên máy chủ — danh sách dưới chỉ là gợi ý, KHÔNG đầy đủ.`,
    ...(excludedDropped.length ? ['', `Đã bỏ ${excludedDropped.length} tệp trong vùng --exclude (${excludes.join(', ')}) — hộp tự sinh lại, base của hộp không có: ${lst(excludedDropped)}`] : []),
    ...(insp.executable.length ? ['', `Chạy được trên máy chủ theo loại (${insp.executable.length}): ${lst(insp.executable)}`] : []),
    ...(insp.modified.length ? ['', `Sửa/xoá tệp ĐÃ CÓ trong base (${insp.modified.length}): ${lst(insp.modified)}`] : []),
    ...(insp.added.length ? ['', `Tệp mới (${insp.added.length}): ${lst(insp.added)}`] : []),
    '', 'Các commit của tác tử:', ...msgs.map((m, i) => `\n--- ${i + 1} ---\n${m.slice(0, 4000)}`), '', `Box-Tag: ${tag}`].join('\n');
  const msgFile = path.join(runDir, 'import.msg'); fs.writeFileSync(msgFile, body);
  const idx = path.join(runDir, 'import.index');
  const emptyHooks = path.join(runDir, 'nohooks'); fs.mkdirSync(emptyHooks, { recursive: true });
  const env = { ...process.env, GIT_INDEX_FILE: idx, GIT_AUTHOR_NAME: 'hp-box agent', GIT_AUTHOR_EMAIL: 'box@localhost' };
  // Người commit = danh tính git của máy chủ; repo/tiến trình không có danh tính (vd repo giả, môi trường tác tử) → tên cố định.
  if (run('git', ['-C', repo, 'config', 'user.name']).status !== 0 && !process.env.GIT_COMMITTER_NAME) env.GIT_COMMITTER_NAME = 'box_codex import';
  if (run('git', ['-C', repo, 'config', 'user.email']).status !== 0 && !process.env.GIT_COMMITTER_EMAIL) env.GIT_COMMITTER_EMAIL = 'box-import@localhost';
  const g = (a) => ok('git', ['-C', repo, '-c', `core.hooksPath=${emptyHooks}`, ...a], { env });
  try {
    g(['read-tree', baseSha]);
    g(['apply', '--cached', '--binary', '--whitespace=nowarn', '--check', patch]);
    g(['apply', '--cached', '--binary', '--whitespace=nowarn', patch]);
    const tree = g(['write-tree']);
    // Kiểm lại trên CÂY thật sau apply (không tin dòng index của patch): blob mới trùng asset đã gửi, .glb, đường dẫn asset ⇒ từ chối.
    const denyLc = lowerSet(denyPaths);
    const dt = g(['diff-tree', '-r', '-z', '--no-renames', '--no-commit-id', baseSha, tree]).split(String.fromCharCode(0));
    let uiFiles = 0, uiBytes = 0;
    for (let i = 0; i + 1 < dt.length; i += 2) {
      const meta = dt[i].split(' '), p = dt[i + 1];
      if (oidDenied(meta[3], denyOids)) return { reject: `${JSON.stringify(p)}: blob trùng một asset đã gửi vào hộp (--assets)` };
      if (oidDenied(meta[3], depOids)) return { reject: `${JSON.stringify(p)}: blob trùng một tệp phụ thuộc đã gửi vào hộp (--deps)` };
      const why = depsPathDenied(p) || (meta[4] !== 'D' && assetDenied(p, denyLc)); if (why) return { reject: `${JSON.stringify(p)}: ${why}` };
      // Nội dung dưới assets/uikit/activities/ (thêm HAY sửa, mọi kiểu chữ): đọc blob THẬT của cây — không tin patch.
      if (meta[4] !== 'D' && allowedPrefixOf(p.toLowerCase())) {
        if (meta[1] !== '100644') return { reject: `${JSON.stringify(p)}: chế độ ${meta[1]} (chỉ 100644) dưới ${ALLOW_NEW_ASSET_PREFIX}` };
        const sz = Number(g(['cat-file', '-s', meta[3]]));
        if (!(sz <= UIKIT_LIMITS.fileBytes)) return { reject: `${JSON.stringify(p)}: quá ${UIKIT_LIMITS.fileBytes} byte (${sz})` };
        uiFiles++; uiBytes += sz;
        if (uiFiles > UIKIT_LIMITS.files || uiBytes > UIKIT_LIMITS.totalBytes) return { reject: `${ALLOW_NEW_ASSET_PREFIX}: quá ${UIKIT_LIMITS.files} tệp / ${UIKIT_LIMITS.totalBytes} byte mỗi lượt nhập` };
        const blob = run('git', ['-C', repo, 'cat-file', 'blob', meta[3]], { encoding: 'buffer' });
        if (blob.status !== 0) return { reject: `${JSON.stringify(p)}: không đọc được blob` };
        const bad = uikitBlobDenied(p, blob.stdout); if (bad) return { reject: `${JSON.stringify(p)}: ${bad}` };
      }
    }
    const commit = g(['commit-tree', tree, '-p', baseSha, '-F', msgFile]);
    g(['update-ref', '-m', `box_codex ${tag}`, `refs/heads/box/${tag}`, commit, '0'.repeat(40)]);
    return { commit, files_changed: insp.paths.length, review: insp.review, modified: insp.modified, executable: insp.executable };
  } catch (e) { return { reject: `git apply/commit: ${e.message.slice(0, 500)}` }; }
  finally { for (const f of [idx, msgFile]) fs.rmSync(f, { force: true }); fs.rmSync(emptyHooks, { recursive: true, force: true }); }
}

// ---------- relay: số dư ----------
// Số dư một khoá, thử lại 3 lần khi không đo được (mạng); khoá chết trả ngay. base = RELAY (hoặc /usage giả của --dry-keyswap).
async function usageRetry(key, base = RELAY) {
  let s = null;
  for (let i = 0; i < 3; i++) { s = await queryUsage(key, base, { timeoutMs: 20000 }); if (s.dead || typeof s.remaining === 'number') return s; await new Promise((r) => setTimeout(r, 3000)); }
  return s;
}

// Che mọi khoá của kho trong các tệp ra; trả danh sách {file, id} đã thấy khoá (ghi vào tóm tắt là key_leaks — chỉ id).
export function redactOut(outDir, key) {
  const ks = keyTexts(key), hits = [];
  if (!ks.length) return hits;
  for (const n of fs.readdirSync(outDir)) {
    const f = path.join(outDir, n); let st; try { st = fs.lstatSync(f); } catch { continue; }
    if (st.isSymbolicLink()) { try { fs.unlinkSync(f); } catch {} continue; } // gỡ symlink (không theo), bỏ qua thư mục/tệp lạ
    if (!st.isFile() || st.size > 512 << 20) continue;
    const b = fs.readFileSync(f); const found = ks.filter((k) => b.includes(Buffer.from(k))); if (!found.length) continue;
    let t = b.toString('latin1'); for (const k of found) { t = t.split(k).join(`[REDACTED-RELAY-KEY ${keyId(k)}]`); hits.push({ file: n, id: keyId(k) }); }
    fs.writeFileSync(f, t, 'latin1');
  }
  return hits;
}

// evidence.tar.gz (bằng chứng ngoài repo của tác tử) chỉ được LƯU, không giải trên máy chủ. Quét khoá relay qua một lớp gunzip theo luồng
// (giữ phần đuôi needle.length−1 byte giữa hai khối); nén lồng nhiều lớp thì không quét được — tệp này không bao giờ được commit/đẩy đi.
export function gzContains(file, needle, maxOut = 6 * 2 ** 30) { // trần byte giải nén: bom gzip ⇒ 'too-large' (bị xoá như hỏng)
  return new Promise((resolve) => { // needle: chuỗi hoặc mảng chuỗi (mọi khoá của kho) — true nếu thấy BẤT KỲ cái nào
    const ns = (Array.isArray(needle) ? needle : [needle]).filter(Boolean).map((x) => Buffer.from(x)); if (!ns.length) { resolve(false); return; }
    const keep = Math.max(...ns.map((x) => x.length)) - 1; let tail = Buffer.alloc(0), hit = false, done = false, total = 0;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    const src = fs.createReadStream(file), gz = zlib.createGunzip();
    gz.on('data', (d) => { if (hit || done) return; total += d.length; if (total > maxOut) { src.destroy(); gz.destroy(); finish('too-large'); return; } const b = Buffer.concat([tail, d]); if (ns.some((n) => b.includes(n))) { hit = true; src.destroy(); gz.destroy(); finish(true); return; } tail = b.subarray(Math.max(0, b.length - keep)); });
    gz.on('end', () => finish(hit)); gz.on('error', () => finish(hit ? true : 'bad-gzip')); src.on('error', () => finish('read-error'));
    src.pipe(gz);
  });
}
// ---------- mở evidence.tar.gz trên máy chủ (KHÔNG BAO GIỜ `tar -x`) ----------
// Tar của Git Bash biến symlink trong tar thành BẢN SAO tệp máy chủ mà nó trỏ tới (MSYS deep copy — đo 31/10 với win.ini), nên bằng
// chứng do hộp sinh chỉ được mở bằng bộ giải này: gunzip + ustar tự đọc theo luồng, chỉ tệp thường ('0'/NUL) và thư mục ('5'); mọi
// loại khác (symlink, hardlink, thiết bị, FIFO, pax 'x'/'g', tên dài GNU 'L'/'K', …) ⇒ TỪ CHỐI cả tệp. Tên phải nằm dưới evidence/,
// không tuyệt đối/`..`/`\` (⇒ từ chối cả tệp); tên trượt checkPath khác (tên thiết bị Windows, .git, chấm cuối…) ⇒ bỏ qua và liệt kê.
// Thư mục ra phải MỚI (chưa có hoặc rỗng); ghi bằng cờ 'wx' (không đè, không theo symlink). Trần từng tệp + tổng + số mục; quét khoá
// relay trong mọi tệp và tên. Lỗi giữa chừng ⇒ xoá sạch thư mục ra.
export const OPEN_EV_DEF = { maxFileMb: 512, maxTotalMb: 6144, maxEntries: 200000 };
export async function openEvidence(gzFile, outDir, { key = null, maxFileMb = OPEN_EV_DEF.maxFileMb, maxTotalMb = OPEN_EV_DEF.maxTotalMb, maxEntries = OPEN_EV_DEF.maxEntries } = {}) {
  let st; try { st = fs.lstatSync(gzFile); } catch { return { err: `không có ${gzFile}` }; }
  if (!st.isFile()) return { err: 'evidence.tar.gz không phải tệp thường' };
  try { const o = fs.lstatSync(outDir); if (!o.isDirectory() || o.isSymbolicLink()) return { err: `${outDir} tồn tại và không phải thư mục` }; if (fs.readdirSync(outDir).length) return { err: `${outDir} đã có nội dung — cần thư mục ra MỚI` }; }
  catch (e) { if (e.code !== 'ENOENT') return { err: String(e.message) }; }
  fs.mkdirSync(outDir, { recursive: true });
  // key: chuỗi hoặc mảng (mọi khoá của kho) — thấy BẤT KỲ khoá nào ⇒ từ chối
  const maxFile = maxFileMb * 2 ** 20, maxTotal = maxTotalMb * 2 ** 20, KS = (Array.isArray(key) ? key : [key]).filter(Boolean).map((x) => Buffer.from(x));
  const K = KS.length ? KS : null, KL = K ? Math.max(...K.map((x) => x.length)) : 0, hasK = (b) => K.some((x) => b.includes(x));
  // 01/11 (J13a): tar của hộp có thể ghi CÙNG một tên hai lần (thêm thư mục chồng nhau) ⇒ theo luật tar, bản SAU thắng (dups đếm).
  // Hai tên chỉ khác hoa/thường (J13a: PROGRESS.md + progress.md) ⇒ giữ bản ĐẦU, bản sau vào skipped, kể cả trên hệ tệp phân biệt
  // hoa/thường — không bao giờ ghi đè (seen: tên thường hoá → tên gốc).
  const files = [], dirs = [], skipped = [], seen = new Map(); let total = 0, entries = 0, dups = 0;
  const src = fs.createReadStream(gzFile), gz = zlib.createGunzip(); src.on('error', (e) => gz.destroy(e)); src.pipe(gz);
  const it = gz[Symbol.asyncIterator]();
  let buf = Buffer.alloc(0), eof = false;
  const fill = async (n) => { while (buf.length < n && !eof) { const r = await it.next(); if (r.done) eof = true; else buf = buf.length ? Buffer.concat([buf, r.value]) : r.value; } return buf.length >= n; };
  const take = (n) => { const b = buf.subarray(0, n); buf = buf.subarray(n); return b; };
  const cstr = (h, o, l) => { const s = h.subarray(o, o + l); const z = s.indexOf(0); return (z < 0 ? s : s.subarray(0, z)).toString('utf8'); };
  const fail = (err) => { fs.rmSync(outDir, { recursive: true, force: true }); return { err }; };
  try {
    for (;;) {
      if (!(await fill(512))) return fail('tar cụt (thiếu khối kết thúc)');
      const h = Buffer.from(take(512));
      if (h.every((x) => x === 0)) break; // khối kết thúc; phần sau (đệm) không đọc
      if (++entries > maxEntries) return fail(`quá ${maxEntries} mục`);
      let sum = 0; for (let i = 0; i < 512; i++) sum += i >= 148 && i < 156 ? 32 : h[i];
      if (parseInt(cstr(h, 148, 8).trim(), 8) !== sum) return fail('checksum header tar lệch');
      const sz = cstr(h, 124, 12).trim();
      if (!/^[0-7]{1,11}$/.test(sz)) return fail('kích thước tar lạ (base-256/âm?)');
      const size = parseInt(sz, 8), type = h[156], prefix = cstr(h, 345, 155), raw = cstr(h, 0, 100);
      const tch = String.fromCharCode(type || 48);
      if (!(type === 0 || type === 0x30 || type === 0x35)) return fail(`mục loại '${clean(tch)}' (${clean(raw).slice(0, 80)}) bị cấm — chỉ tệp thường/thư mục`);
      if (type === 0x35 && size) return fail('thư mục có dữ liệu');
      if (!/^ustar ?$/.test(cstr(h, 257, 6))) return fail('không phải ustar'); // 'ustar' + NUL (POSIX) hoặc 'ustar ' (GNU, bản cũ trước vá)
      const name = (prefix ? `${prefix}/${raw}` : raw).replace(/^\.\//, '').replace(/\/+$/, '');
      if (K && hasK(Buffer.from(name))) return fail('tên mục chứa khoá relay');
      if (!name || name.startsWith('/') || /^[A-Za-z]:/.test(name) || name.includes('\\') || name.split('/').some((c) => c === '..') || !(name === 'evidence' || name.startsWith('evidence/')))
        return fail(`tên mục lạ ${JSON.stringify(clean(name)).slice(0, 120)} (phải nằm dưới evidence/)`);
      if (size > maxFile) return fail(`${clean(name).slice(0, 120)}: ${size} byte > trần ${maxFileMb} MB/tệp`);
      if ((total += size) > maxTotal) return fail(`tổng giải nén > trần ${maxTotalMb} MB`);
      let why = checkPath(name);
      const pad = Math.ceil(size / 512) * 512;
      if (!why) {
        const low = name.toLowerCase(), prev = seen.get(low);
        if (prev !== undefined && prev !== name) why = `trùng tên khác hoa/thường với ${clean(prev).slice(0, 120)} — giữ bản đầu`; // không ghi đè
        else {
          if (prev === name && type !== 0x35) { // cùng tên y hệt: chỉ thay tệp thường do chính bộ giải này vừa ghi
            const p = path.join(outDir, name), s = fs.lstatSync(p);
            if (!s.isFile() || s.isSymbolicLink()) return fail(`trùng tên với mục không phải tệp: ${clean(name).slice(0, 120)}`);
            fs.rmSync(p); files.splice(files.indexOf(name), 1); dups++;
          }
          seen.set(low, name);
        }
      }
      if (why) { if (skipped.length < 200) skipped.push(`${clean(name).slice(0, 160)}: ${why}`); }
      else if (type === 0x35) { fs.mkdirSync(path.join(outDir, name), { recursive: true }); if (!dirs.includes(name)) dirs.push(name); }
      else {
        fs.mkdirSync(path.dirname(path.join(outDir, name)), { recursive: true });
        const fd = fs.openSync(path.join(outDir, name), 'wx'); // tồn tại (trùng tên, khác hoa/thường trên Windows) ⇒ lỗi ⇒ từ chối
        let left = size, tail = Buffer.alloc(0), bad = null;
        try {
          while (left > 0) {
            if (!(await fill(1))) { bad = 'tar cụt giữa dữ liệu'; break; }
            const d = take(Math.min(left, buf.length)); left -= d.length; fs.writeSync(fd, d);
            if (K) { const b = Buffer.concat([tail, d]); if (hasK(b)) { bad = 'chứa khoá relay'; break; } tail = b.subarray(Math.max(0, b.length - KL + 1)); }
          }
        } finally { fs.closeSync(fd); }
        if (bad) return fail(bad); // đóng fd TRƯỚC khi xoá thư mục ra (Windows không xoá được tệp đang mở)
        files.push(name);
      }
      // bỏ phần dữ liệu (mục bị bỏ qua) + đệm tới bội 512
      let skip = (why || type === 0x35 ? size : 0) + (pad - size);
      while (skip > 0) { if (!(await fill(1))) return fail('tar cụt ở phần đệm'); skip -= take(Math.min(skip, buf.length)).length; }
    }
  } catch (e) { return fail(`giải hỏng: ${String(e.message).slice(0, 200)}`); }
  finally { src.destroy(); gz.destroy(); }
  return { out: outDir, files, dirs: dirs.length, bytes: total, skipped, dups };
}

export async function checkEvidence(outDir, key) {
  const f = path.join(outDir, 'evidence.tar.gz'); let st; try { st = fs.lstatSync(f); } catch { return null; }
  if (!st.isFile()) { fs.rmSync(f, { force: true }); return { reject: 'không phải tệp thường' }; }
  const ks = (Array.isArray(key) ? key : [key]).map((x) => (x && typeof x === 'object' ? x.key : x)).filter(Boolean); // mọi khoá của kho
  const c = ks.length ? await gzContains(f, ks) : false;
  if (c !== false) { fs.rmSync(f, { force: true }); return { reject: c === true ? 'chứa khoá relay — đã xoá' : `gzip hỏng (${c}) — đã xoá` }; }
  return { bytes: st.size, sha256: crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') };
}

// 08/11 NGHIỆM THU trong hộp (run.sh accept_flow + box-attach/primer/accept_check.mjs): đọc các dòng "accept …" của box.log (dữ liệu hộp —
// chỉ lấy theo mẫu cố định; dòng cuối cùng của mỗi loại thắng vì dòng thật của run.sh tới SAU khi tác tử đã bị reap).
// → null (không có dòng nào: hộp cũ / chạy khô) hoặc { rounds: [{round, exit, status, fails, s} | {round, skipped}], fix: {…}|null, ok }.
// ok = vòng cuối đạt (exit 0) hoặc chỉ trượt "uncommitted" (hộp tự commit lúc xuất); null nếu không vòng nào chạy được.
export function parseAccept(blog) {
  const s = String(blog || ''), last = (re) => [...s.matchAll(re)].at(-1);
  const rounds = [];
  for (const r of [1, 2]) {
    const m = last(new RegExp(`\\] accept round ${r} exit (\\d{1,3}) status ([A-Za-z-]{1,12}) fails ([a-z_,-]{1,300}) in (\\d{1,7})s$`, 'gm'));
    const k = last(new RegExp(`\\] accept round ${r} skipped: only (-?\\d{1,7})s left$`, 'gm'));
    if (m && (!k || m.index > k.index)) rounds.push({ round: r, exit: +m[1], status: m[2], fails: m[3] === '-' ? [] : m[3].split(',').filter(Boolean), s: +m[4] });
    else if (k) rounds.push({ round: r, skipped: `only ${k[1]}s left` });
  }
  const noPrimer = /\] accept skipped: no accept_check\.mjs/m.test(s);
  const start = last(/\] accept fix round start \(left (\d{1,7})s of (\d{1,7})s\)$/gm), skip = last(/\] accept fix round skipped: (\d{1,7})s left < 15% of (\d{1,7})s$/gm);
  const fexit = last(/\] accept fix round codex exit (\d{1,3})$/gm), onlyUnc = /\] accept: only uncommitted changes/m.test(s);
  const fix = start ? { started: true, left_s: +start[1], budget_s: +start[2], codex_exit: fexit ? +fexit[1] : null }
    : skip ? { started: false, reason: `${skip[1]}s left < 15% of ${skip[2]}s` } : onlyUnc ? { started: false, reason: 'only uncommitted' } : null;
  if (!rounds.length && !noPrimer && !fix) return null;
  const ran = rounds.filter((r) => !r.skipped), fin = ran.at(-1);
  const ok = !fin ? null : fin.exit === 0 || (fin.exit === 1 && fin.fails.length > 0 && fin.fails.every((f) => f === 'uncommitted'));
  return { rounds, fix, ok, status: fin ? fin.status : null, fails: fin ? fin.fails : [], skipped: noPrimer ? 'no accept_check.mjs (primer not attached)' : undefined };
}

function lastUsage(outDir) {
  const t = readUntrusted(path.join(outDir, 'codex.jsonl'), 512 << 20); let u = null;
  for (const l of t.split('\n')) { if (!l.includes('usage')) continue; try { const j = JSON.parse(l); if (j.type === 'turn.completed' && j.usage) u = j.usage; } catch {} }
  return u;
}

// ---------- main ----------
async function main() {
  if (flag('ensure')) { ensureInfra(); console.log(JSON.stringify({ ok: true, image: IMG, proxy: PROXY, network: NET })); return; }
  if (flag('egress-test')) { const r = egressTest(); console.log(JSON.stringify(r, null, 1)); process.exitCode = r.pass ? 0 : 1; return; }
  if (arg('open-evidence')) { // mở evidence.tar.gz của một lượt (bộ giải an toàn ở trên) — KHÔNG dùng tar -x
    const src = path.resolve(arg('open-evidence')).replace(/\\/g, '/');
    const gzFile = /\.tar\.gz$/i.test(src) ? src : `${src}/out/evidence.tar.gz`;
    const runDir = /\.tar\.gz$/i.test(src) ? path.dirname(path.dirname(src)).replace(/\\/g, '/') : src;
    const out = path.resolve(arg('out', `${runDir}/evidence_open`)).replace(/\\/g, '/');
    const key = loadPool().pool.map((k) => k.key); // quét MỌI khoá của kho
    const r = await openEvidence(gzFile, out, { key, maxFileMb: Number(arg('max-file-mb', OPEN_EV_DEF.maxFileMb)), maxTotalMb: Number(arg('max-total-mb', OPEN_EV_DEF.maxTotalMb)) });
    const pngs = r.files ? r.files.filter((f) => /\.png$/i.test(f)) : [];
    console.log(JSON.stringify(r.err ? { ok: false, src: gzFile, err: r.err } : { ok: true, src: gzFile, out: r.out, files: r.files.length, dirs: r.dirs, bytes: r.bytes,
      skipped: r.skipped, dups: r.dups, key_scan: key.length, png: pngs.slice(0, 50), json: r.files.filter((f) => /\.json$/i.test(f)).slice(0, 50) }, null, 1));
    process.exitCode = r.err ? 1 : 0; return;
  }
  if (flag('keys')) { // bảng kho khoá — chỉ id, không bao giờ in khoá
    const { pool, skipped } = loadPool();
    const stats = await queryAll(pool, RELAY, { timeoutMs: 10000 });
    const t = keysTable(pool, stats, readHolders(INUSE_DIR));
    console.log(t.text);
    for (const s of skipped) console.log(`bỏ qua ${s.file}: ${s.why}`);
    if (!pool.length) console.log(`Kho rỗng: mỗi khoá một tệp trong ${KEYS_DIR}/ (hoặc ${KEY_FILE}).`);
    process.exitCode = t.rows.some((r) => r.state === 'live') ? 0 : 1; return;
  }
  if (arg('reimport')) { // nhập lại /out của một lượt đã chạy (vd sau khi sửa lỗi nhập) — không gọi relay
    const runDir = path.resolve(arg('reimport')).replace(/\\/g, '/');
    let meta = {}; try { meta = JSON.parse(fs.readFileSync(`${runDir}/meta.json`, 'utf8')); } catch {}
    const repo = path.resolve(arg('repo', meta.repo || '') || die('thiếu --repo')); const tag = arg('tag', meta.tag) || die('thiếu --tag');
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/.test(tag) || tag.includes('..')) die('--tag lạ');
    const baseSha = ok('git', ['-C', repo, 'rev-parse', '--verify', `${arg('base', meta.base || '') || die('thiếu --base')}^{commit}`]);
    const key = loadPool().pool.map((k) => k.key); // quét MỌI khoá của kho
    // assets_list.json: mảng đường dẫn (bản trước 31/10 tối) hoặc { files, oids }
    let denyPaths = null, denyOids = null; try { const j = JSON.parse(fs.readFileSync(`${runDir}/assets_list.json`, 'utf8')); denyPaths = new Set(Array.isArray(j) ? j : j.files || []); if (!Array.isArray(j)) denyOids = new Set(j.oids || []); } catch {}
    let depOids = null; try { depOids = new Set(JSON.parse(fs.readFileSync(`${runDir}/deps_list.json`, 'utf8')).oids || []); } catch {} // --deps: OID tệp phụ thuộc đã gửi
    const excludes = args('exclude').length ? args('exclude') : (meta.excludes || []);
    const imp = importPatch({ repo, baseSha, tag, model: arg('model', meta.model || '?'), effort: arg('effort', meta.effort || '?'), runDir, outDir: `${runDir}/out`, key, denyPaths, denyOids, depOids, excludes });
    console.log(JSON.stringify({ ok: !imp.reject, tag, base: baseSha, branch: imp.commit ? `box/${tag}` : null, ...imp }, null, 1));
    process.exitCode = imp.reject ? 1 : 0; return;
  }

  const repo = path.resolve(arg('repo', '') || die('thiếu --repo'));
  const base = arg('base', 'HEAD');
  const taskFile = arg('task-file') || die('thiếu --task-file');
  const tag = arg('tag') || die('thiếu --tag');
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/.test(tag) || tag.includes('..')) die('--tag chỉ gồm [A-Za-z0-9._-], ≤ 48 ký tự');
  const provider = arg('provider', 'apinew');
  if (!['apinew', '9r'].includes(provider)) die('--provider apinew|9r');
  const nr9 = provider === '9r';
  const effort = arg('effort', 'max');
  if (!/^(minimal|low|medium|high|xhigh|max)$/.test(effort)) die('--effort lạ');
  // 9r: tên model 9Router (cx/…(effort)); --model gpt-6.1-sol của việc cũ ⇒ cx/gpt-6.1-sol(<effort>)
  const model = nr9 ? NR9.model9(arg('model', null), effort) : arg('model', 'gpt-6-astra');
  if (!model || (!nr9 && !/^[A-Za-z0-9._-]{1,64}$/.test(model))) die('--model lạ');
  if (nr9 && (flag('dry-keyswap') || flag('dry-resume'))) die('--provider 9r không dùng với --dry-keyswap/--dry-resume (chạy khô của kho khoá apinew)');
  const timeoutMin = Number(arg('timeout-min', '240')); if (!(timeoutMin > 0 && timeoutMin <= 720)) die('--timeout-min 1..720');
  // Trần 16 CPU / 10g (31/10, việc mô phỏng giao thông nặng): VM Docker có 24 CPU / 16,3 GB và còn chạy máy chủ game thật.
  const cpus = Number(arg('cpus', '4')); if (!(cpus > 0 && cpus <= 16)) die('--cpus tối đa 16');
  const mem = arg('memory', '6g'); const mm = mem.match(/^(\d+(?:\.\d+)?)([mg])$/i);
  if (!mm || Number(mm[1]) * (mm[2].toLowerCase() === 'g' ? 1024 : 1) > 10240 || Number(mm[1]) * (mm[2].toLowerCase() === 'g' ? 1024 : 1) < 512) die('--memory 512m..10g');
  const memMb = Number(mm[1]) * (mm[2].toLowerCase() === 'g' ? 1024 : 1);
  const workMb = Number(arg('work-mb', String(Math.min(4096, Math.max(256, memMb - 1024)))));
  if (!(workMb >= 256 && workMb <= memMb)) die(`--work-mb 256..${memMb} (tmpfs /work tính vào --memory)`);
  const maxInMb = Number(arg('max-in-mb', '2500'));
  const maxOutMb = Number(arg('max-out-mb', String(DEF_MAX_OUT_MB))); if (!(maxOutMb >= 16 && maxOutMb <= 2048)) die('--max-out-mb 16..2048');
  const excludes = args('exclude');
  const dryResume = flag('dry-resume'); // chạy khô vòng nối lại: lần đầu giả 429, chờ 1 s, nối lại rồi commit
  const dryChrome = flag('dry-chrome'); // chạy khô Chrome: game-shot ngày + đêm trong hộp, ảnh ra evidence.tar.gz
  const dryKeyswap = flag('dry-keyswap'); // chạy khô đổi khoá: 3 khoá GIẢ + /usage giả trên máy chủ; codex giả trượt hạn mức với A rồi B
  const dryDeps = flag('dry-deps'); // chạy khô phụ thuộc: chạy test thật (PGlite, ws) trong hộp --network none với node_modules của --deps
  if ([flag('dry'), dryResume, dryChrome, dryKeyswap, dryDeps].filter(Boolean).length > 1) die('chỉ một trong --dry | --dry-resume | --dry-chrome | --dry-keyswap | --dry-deps');
  const dry = flag('dry') || dryResume || dryChrome || dryKeyswap || dryDeps; // chạy khô: --network none, không khoá thật, không Codex — thử đường ống vào/ra (vd cây lớn)
  const depsMode = arg('deps', dryDeps ? 'both' : 'none');
  if (!Object.hasOwn(DEPS_MODES, depsMode)) die('--deps none|root|server|both');
  if (dryDeps && depsMode === 'none') die('--dry-deps cần --deps root|server|both (mặc định both)');
  const dryDepsTests = args('dry-deps-test');
  for (const t of dryDepsTests) if (!/^(\.|[A-Za-z0-9_-][A-Za-z0-9._-]*):[A-Za-z0-9_][A-Za-z0-9._/-]*\.(m?js|cjs)$/.test(t || '') || checkPath(t.slice(t.indexOf(':') + 1))) die(`--dry-deps-test ${t}: cần <thư mục|.>:<tệp test .js/.mjs/.cjs> (đường dẫn tương đối, không ..)`);
  if (dryDepsTests.length && !dryDeps) die('--dry-deps-test chỉ dùng với --dry-deps');
  const depsReviewed = args('deps-reviewed');
  for (const o of depsReviewed) if (!/^[0-9a-f]{40}$/.test(o || '')) die(`--deps-reviewed ${o}: cần OID blob 40 hex (git rev-parse <base>:server/package-lock.json)`);
  if (depsReviewed.length && depsMode === 'none') die('--deps-reviewed chỉ dùng với --deps');
  const estUsd = Number(arg('est-usd', '15')); if (!(estUsd >= 0 && estUsd <= 200)) die('--est-usd 0..200');
  const minUsd = Number(arg('min-usd', '2')); if (!(minUsd >= 0 && minUsd <= 200)) die('--min-usd 0..200');
  const swapUsd = Number(arg('swap-usd', '1.5')); if (!(swapUsd >= 0 && swapUsd <= 100)) die('--swap-usd 0..100');
  const keysPollSec = Number(arg('keys-poll-sec', dryKeyswap ? '2' : '180')); if (!(keysPollSec >= 1 && keysPollSec <= 3600)) die('--keys-poll-sec 1..3600');
  // /work/evidence → /out/evidence.tar.gz: /out là tmpfs OUT_TMPFS_MB và chung trần stdout với patch (≤ 200 MB).
  const evidenceMb = Number(arg('evidence-mb', '300')); if (!(evidenceMb >= 1 && evidenceMb <= 500)) die('--evidence-mb 1..500');
  const resumeWaitMin = Number(arg('resume-wait-min', '60')); if (!(resumeWaitMin >= 0 && resumeWaitMin <= 240)) die('--resume-wait-min 0..240');
  // --dry-chrome mặc định --assets lite (không asset thì mọi GLB 404 ⇒ game-shot luôn trượt sau ~5 phút hộp — vá #10)
  const assetsMode = arg('assets', dryChrome ? 'lite' : 'none');
  if (!Object.hasOwn(ASSET_DIRS, assetsMode)) die('--assets none|lite|full');
  if (dryChrome && assetsMode === 'none') die('--dry-chrome cần --assets lite|full (mặc định lite)');
  { const mg = memGate({ memMb, need: 128, assetsMode, deps: depsMode !== 'none' }); if (mg) die(mg); } // chặn sớm (trước khi đọc khoá), cận dưới của /work
  const assetsMaxMb = Number(arg('assets-max-mb', '2048')); if (!(assetsMaxMb >= 1 && assetsMaxMb <= 4096)) die('--assets-max-mb 1..4096');
  const assetsSha = arg('assets-sha', null); if (assetsSha != null && !/^[0-9a-f]{7,40}$/.test(assetsSha)) die('--assets-sha <sha hex 7..40> (phải nằm trong lịch sử assets-storage)');

  const task = guardText(fs.readFileSync(taskFile, 'utf8'), 'box_codex');
  if (depsMode !== 'none') { // npm ci/install trong hộp xoá node_modules rồi mới tải (không mạng) ⇒ mất test cả lượt
    const hits = npmInstallInTask(task);
    if (hits.code.length && !flag('allow-npm-task')) die(`--deps: đề có lệnh cài npm trong khối mã (${hits.code.slice(0, 3).map((l) => JSON.stringify(l.trim().slice(0, 80))).join(', ')}) — npm ci/install xoá node_modules cài sẵn mà hộp không có mạng; đổi thành chạy thẳng (vd "cd server && npm test") hoặc --allow-npm-task`);
    if (hits.prose.length) console.error(`box_codex: CẢNH BÁO đề nhắc npm ci/install ngoài khối mã (${hits.prose.length} dòng) — AGENTS.md của hộp dặn không chạy; kiểm lại đề`);
  }
  // KHO KHOÁ: lượt thật chọn khoá sống có (remaining − est của hộp khác đang giữ) lớn nhất; --dry-keyswap dùng 3 khoá giả + /usage giả.
  let pool, usageBase = RELAY, fake = null, fakeBal = null, active = null, startStats = null, heldId = null;
  if (dryKeyswap) {
    const [A, B, C] = ['A', 'B', 'C'].map((x) => `sk-dry${x}-${crypto.randomBytes(18).toString('hex')}`);
    pool = [{ id: keyId(A), key: A, src: 'fake-A' }, { id: keyId(B), key: B, src: 'fake-B' }, { id: keyId(C), key: C, src: 'fake-C' }];
    fakeBal = new Map([[A, 30], [B, 25], [C, 20]]); fake = await fakeUsageServer(fakeBal); usageBase = fake.base;
  } else pool = loadPool().pool;
  // Giữ chỗ (keys-inuse) được ghi NGAY khi chọn, trong khoá loại trừ — trước archive/asset/egress; gỡ khi thoát (kể cả die()).
  let releaseHolder = () => { if (heldId) dropHolder(INUSE_DIR, heldId); };
  process.on('exit', () => releaseHolder());
  // 9r: không khoá apinew nào được chọn/giữ chỗ/gửi vào hộp (kho vẫn đọc để quét rò rỉ như cũ)
  if ((!dry || dryKeyswap) && !flag('gate-only') && !nr9) { // --gate-only: không gọi relay (kho vẫn đọc để quét --attach)
    if (!pool.length) die(`kho khoá rỗng — mỗi khoá một tệp trong ${KEYS_DIR}/ (hoặc ${KEY_FILE})`);
    startStats = await queryAll(pool, usageBase, { timeoutMs: 15000 });
    // khoá không đo được (relay 429/503/timeout chốc lát) ⇒ hỏi lại tới 3 lần như lúc kết sổ, rồi mới chọn
    await Promise.all(pool.filter((k) => { const s = startStats.get(k.id); return s && !s.dead && s.remaining == null; })
      .map(async (k) => startStats.set(k.id, await usageRetry(k.key, usageBase))));
    const pick = dryKeyswap ? chooseKey(pool, startStats, [], { minUsd }) : reserveKey(INUSE_DIR, pool, startStats, { minUsd, tag, est: estUsd });
    if (pick.reject) { if (fake) await fake.close(); die(`không chạy: ${pick.reject} (--min-usd ${minUsd}; xem node tools/ai/box_codex.mjs --keys)`); }
    if (!dryKeyswap) heldId = pick.id;
    active = { id: pick.id, key: pick.key };
    console.error(`box_codex: khoá ${active.id} (còn ${pick.remaining.toFixed(2)} USD, giữ chỗ ${pick.reserved} USD cho hộp khác; kho ${pool.length} khoá)`);
  }
  const secrets = pool.map((k) => k.key); // quét rò rỉ: MỌI khoá của kho
  const baseSha = ok('git', ['-C', repo, 'rev-parse', '--verify', `${base}^{commit}`]);
  const baseTree = ok('git', ['-C', repo, 'rev-parse', `${baseSha}^{tree}`]);
  if (run('git', ['-C', repo, 'rev-parse', '--verify', '--quiet', `refs/heads/box/${tag}`]).status === 0) die(`nhánh box/${tag} đã có`);
  if (dk(['container', 'inspect', `hp-box-${tag}`]).status === 0) die(`container hp-box-${tag} đang tồn tại`);
  const needGB = MIN_FREE_GB + 1 + maxOutMb / 1024; // luồng stdout tối đa nằm trên ổ C: (stream.bin + out/)
  if (freeGB(HP_DISK) < needGB) die(`ổ C: còn ${freeGB(HP_DISK).toFixed(1)} GB < ${needGB.toFixed(1)} GB`);

  const runDir = path.join(WORK, `${new Date().toISOString().replace(/[:.]/g, '-')}-${tag}`).replace(/\\/g, '/');
  const inDir = `${runDir}/in`, outDir = `${runDir}/out`;
  fs.mkdirSync(inDir, { recursive: true });
  fs.writeFileSync(`${inDir}/task.md`, primerNote(args('attach')) + task);
  const meta = { repo, base: baseSha, tag, provider, model, effort, key: active ? active.id : null, pool: pool.map((k) => k.id), excludes };
  const writeMeta = (extra = {}) => fs.writeFileSync(`${runDir}/meta.json`, JSON.stringify({ ...meta, ...extra })); // do máy chủ ghi, ngoài /out — chỉ id khoá
  writeMeta();
  // git archive: autocrlf tắt để blob đi nguyên dạng (thuộc tính eol trong cây vẫn áp dụng), container chuẩn hoá lại khi add.
  const tarFile = `${inDir}/base.tar`;
  const ga = run('git', ['-C', repo, '-c', 'core.autocrlf=false', 'archive', '--format=tar', `--output=${tarFile}`, baseSha, ...(excludes.length ? ['--', '.', ...excludes.map((e) => `:(exclude)${e}`)] : [])]);
  if (ga.status !== 0) die(`git archive: ${ga.stderr}`);
  const inMb = fs.statSync(tarFile).size / 2 ** 20;
  if (inMb > maxInMb) { fs.rmSync(tarFile); die(`base.tar ${inMb.toFixed(0)} MB > --max-in-mb ${maxInMb} (dùng --exclude, vd --exclude audit)`); }
  // /work chứa cây giải nén + kho .git (blob nén ~ cỡ cây với tệp nhị phân) ⇒ cần ~2,2× base.tar + chỗ cho tác tử.
  // Đính kèm (--attach): mỗi thư mục → in/attach-<i>.tar, giải trong hộp ra /work/attach/<tên>. Từ chối tên tệp kiểu bí mật.
  let attachMb = 0; const attachTars = [];
  args('attach').forEach((d, i) => {
    const dir = path.resolve(d).replace(/\\/g, '/');
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) { fs.rmSync(tarFile); die(`--attach ${d}: không phải thư mục`); }
    const why = attachDenied(dir); if (why) { fs.rmSync(tarFile); die(`--attach ${d}: ${why}`); }
    const bad = []; const walk = (p) => { for (const e of fs.readdirSync(p, { withFileTypes: true })) { const f = `${p}/${e.name}`;
      if (e.isSymbolicLink()) bad.push(f); else if (e.isDirectory()) walk(f);
      else if (/(^|[._-])(key|keys|token|secret|secrets|credential|credentials|passwd|password)([._-]|$)|^\.env|auth\.json$|\.pem$|id_rsa|id_ed25519/i.test(e.name)) bad.push(f); } };
    walk(dir);
    if (bad.length) { fs.rmSync(tarFile); die(`--attach ${d}: từ chối ${bad.length} tệp/symlink đáng ngờ, vd ${bad[0]}`); }
    const at = `${inDir}/attach-${i}.tar`;
    // bsdtar của Windows: GNU tar (Git Bash) hiểu "C:/…" là máy từ xa.
    const t = run(fs.existsSync('C:/Windows/System32/tar.exe') ? 'C:/Windows/System32/tar.exe' : 'tar', ['--format', 'ustar', '-C', path.dirname(dir), '-cf', at, path.basename(dir)]);
    if (t.status !== 0) { fs.rmSync(tarFile); die(`tar --attach ${d}: ${t.stderr}`); }
    const atBuf = fs.readFileSync(at); const leak = secrets.find((k) => atBuf.includes(k));
    if (leak) { fs.rmSync(at); fs.rmSync(tarFile); die(`--attach ${d}: chứa khoá relay ${keyId(leak)}`); }
    attachMb += fs.statSync(at).size / 2 ** 20; attachTars.push(at);
  });
  if (inMb + attachMb > maxInMb) { fs.rmSync(tarFile); attachTars.forEach((a) => fs.rmSync(a, { force: true })); die(`base.tar + attach ${(inMb + attachMb).toFixed(0)} MB > --max-in-mb ${maxInMb}`); }
  // Asset nặng (--assets lite|full) → in/assets.tar (git archive từ kho của chính repo ở ASSETS_SHA của base), giải trong hộp vào repo.
  let assets = null, assetsMb = 0; const assetsTar = `${inDir}/assets.tar`;
  const depsTars = [];
  const dropIn = () => { fs.rmSync(tarFile, { force: true }); attachTars.forEach((a) => fs.rmSync(a, { force: true })); fs.rmSync(assetsTar, { force: true }); depsTars.forEach((a) => fs.rmSync(a, { force: true })); };
  if (assetsMode !== 'none') {
    if (freeGB(HP_DISK) < needGB + assetsMaxMb / 1024) { dropIn(); die(`ổ C: không đủ chỗ cho --assets ${assetsMode} (≤ ${assetsMaxMb} MB)`); }
    assets = packAssets({ repo, baseSha, mode: assetsMode, outFile: assetsTar, maxMb: assetsMaxMb, assetsSha });
    if (assets.reject) { dropIn(); die(`--assets ${assetsMode}: ${assets.reject}`); }
    assetsMb = assets.bytes / 2 ** 20;
    fs.writeFileSync(`${runDir}/assets_list.json`, JSON.stringify({ files: assets.files, oids: assets.oids })); // máy chủ ghi: --reimport cũng từ chối các đường dẫn này
  }
  // Phụ thuộc npm TIN CẬY (--deps): package(-lock).json CỦA BASE → container dựng riêng (box_deps.mjs) → cache → liên kết cứng vào in/
  // (deps-root.tar, deps-server.tar), giải trong hộp vào node_modules/ + server/node_modules/. Cỡ tmpfs tính vào /work + cổng RAM.
  let deps = null, depsMb = 0, depOids = null;
  if (depsMode !== 'none') {
    const rd = readDepsManifests(repo, baseSha, depsMode, { baseRef: base, reviewed: depsReviewed });
    if (rd.reject) { dropIn(); die(rd.reject); }
    if (freeGB(HP_DISK) < needGB + 2) { dropIn(); die(`ổ C: không đủ chỗ cho --deps (cần ≥ ${(needGB + 2).toFixed(1)} GB trống)`); }
    let img, node;
    try { img = builderImage(); node = nodeVersionOfImage(img) || (dk(['pull', img], { timeout: 600000 }), nodeVersionOfImage(img)); } catch (e) { dropIn(); die(`--deps: ${e.message}`); }
    if (!node) { dropIn(); die(`--deps: không đọc được NODE_VERSION của ${img}`); }
    const boxNode = nodeVersionOfImage(IMG); // hộp chạy chính Node này (cùng FROM); khác ⇒ nhị phân native có thể lệch ABI
    if (boxNode && boxNode !== node) { dropIn(); die(`--deps: Node của ${IMG} (${boxNode}) ≠ Node của ảnh dựng ${node} — dựng lại ảnh (--ensure)`); }
    try { ensureImage(PIMG, 'Dockerfile.proxy', ['proxy.mjs']); } catch (e) { dropIn(); die(`--deps: ảnh proxy ${PIMG}: ${e.message}`); } // proxy danh sách trắng của bộ dựng
    const ents = [];
    for (const e of rd.entries) {
      let m; try { m = await ensureDeps({ entry: e, node, img, proxyImage: PIMG, log:(s) => console.error(`box_codex: ${s}`) }); } catch (err) { dropIn(); die(`--deps ${e.name}: ${err.message}`); }
      const dst = `${inDir}/deps-${e.name}.tar`;
      try { fs.linkSync(m.tar, dst); } catch { fs.copyFileSync(m.tar, dst); } // liên kết cứng: dọn cache không làm mất tar của lượt đang chạy
      depsTars.push(dst); ents.push({ e, m });
    }
    pruneDepsCache(undefined, { protect: ents.map((x) => x.m.key) });
    depsMb = ents.reduce((s, x) => s + x.m.tmpfs_bytes, 0) / 2 ** 20;
    depOids = depOidSet(ents.map((x) => x.m));
    deps = { mode: depsMode, node, missing: rd.missing, oids: depOids.size, entries: ents.map(({ e, m }) => ({ name: e.name, dir: e.dir || '.', key: m.key, cached: m.cached,
      packages: m.packages, files: m.files, mb: +(m.bytes / 2 ** 20).toFixed(1), tmpfs_mb: +(m.tmpfs_bytes / 2 ** 20).toFixed(1), tar_mb: +(m.tar_bytes / 2 ** 20).toFixed(1), rebuilt: m.rebuilt || [] })) };
    fs.writeFileSync(`${runDir}/deps_list.json`, JSON.stringify({ keys: ents.map((x) => x.m.key), oids: [...depOids] })); // máy chủ ghi: --reimport cũng từ chối các OID này
  }
  // --dry-deps: test thật chạy trong hộp. Mặc định: một test máy chủ cần PGlite (server/test/db.test.js) + một test gốc cần ws qua
  // server/node_modules (tests/ld_queue_server.test.mjs → server/test/core_util.mjs → ws, uWebSockets.js). Phải có trong base.
  let depsTests = [];
  if (dryDeps) {
    const hasServer = deps.entries.some((x) => x.name === 'server');
    const want = dryDepsTests.length ? dryDepsTests : [hasServer && 'server:test/db.test.js', hasServer && '.:tests/ld_queue_server.test.mjs'].filter(Boolean);
    const inBase = (t) => { const [d, f] = [t.slice(0, t.indexOf(':')), t.slice(t.indexOf(':') + 1)]; return run('git', ['-C', repo, 'cat-file', '-e', `${baseSha}:${d === '.' ? '' : d + '/'}${f}`]).status === 0; };
    depsTests = want.filter(inBase);
    if (dryDepsTests.length && depsTests.length !== want.length) { dropIn(); die(`--dry-deps-test: không có trong base: ${want.filter((t) => !inBase(t)).join(' ')}`); }
    if (!depsTests.length) { dropIn(); die('--dry-deps: không có test nào để chạy (dùng --dry-deps-test <thư mục>:<tệp>)'); }
  }
  const need = workNeedMb({ inMb, attachMb, assetsMb, depsMb });
  { const mg = memGate({ memMb, need, assetsMode, deps: !!deps }); if (mg) { dropIn(); die(mg); } }
  if (need > workMb) { dropIn(); die(`base.tar ${inMb.toFixed(0)} MB + attach ${attachMb.toFixed(0)} MB + asset ${assetsMb.toFixed(0)} MB + deps ${depsMb.toFixed(0)} MB cần /work ≥ ${need} MB > --work-mb ${workMb} (dùng --exclude hoặc tăng --work-mb/--memory)`); }
  if (freeGB(HP_DISK) < needGB - 1) { dropIn(); die('ổ C: dưới ngưỡng sau khi tạo base.tar'); }
  if (flag('gate-only')) { // chỉ chạy mọi cổng phía máy chủ (tham số, archive, đính kèm, asset, trần /work + RAM) — không Docker, không relay
    dropIn(); fs.rmSync(runDir, { recursive: true, force: true });
    console.log(JSON.stringify({ ok: true, gate: 'pass', tag, base: baseSha, in_mb: +inMb.toFixed(1), attach_mb: +attachMb.toFixed(1),
      assets: assets ? { mode: assetsMode, sha: assets.sha, store: assets.store, files: assets.files.length, mb: +assetsMb.toFixed(1), tar_mb: +(assets.tarBytes / 2 ** 20).toFixed(1) } : null,
      deps, deps_mb: +depsMb.toFixed(1),
      work_need_mb: need, work_mb: workMb, mem_mb: memMb, mem_need_mb: assetsMode === 'none' && !deps ? null : need + TMP_HOME_MB + CHROME_RESERVE_MB[assetsMode] + (deps ? DEPS_RESERVE_MB : 0), cpus, dry_chrome: dryChrome }, null, 1));
    return;
  }

  ensureInfra();
  if (nr9 && !dry) { try { NR9.ensure9r({ dk, dkOk, netOk: hpNetOk, script: path.join(BOX_DIR, 'nr9fwd.mjs') }); } catch (e) { dropIn(); die(`làn 9r: ${e.message}`, 3); } }
  const reaped = reapLeakedVolumes();
  let egress = null;
  if (!dry && nr9) { // 9r: thăm dò riêng (mạng hp-box-9r-net, bộ lọc, đường hầm sống) — trượt ⇒ không chạy; chỉ GET /v1/models trượt (đường hầm chập chờn) ⇒ thử lại 2 lần cách 30 s
    let g = NR9.egressTest9r({ dk, harden: HARDEN, img: IMG, agentUid: AGENT_UID });
    for (let i = 0; i < 2 && !g.pass && g.failed.length === 1 && g.failed[0] === 'fwd_models'; i++) {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 30000); g = NR9.egressTest9r({ dk, harden: HARDEN, img: IMG, agentUid: AGENT_UID });
    }
    egress = g.pass ? 'pass' : `FAIL ${g.failed.join(',')}`;
    if (!g.pass) { dropIn(); fs.writeFileSync(`${runDir}/egress_fail.json`, JSON.stringify(g, null, 1)); die(`cổng cô lập 9r TRƯỢT (${g.failed.join(', ')}) — không chạy; xem ${runDir}/egress_fail.json`, 3); }
  } else if (!dry) { // cổng cô lập: thăm dò đủ trước mỗi lượt thật, trượt ⇒ không chạy (chưa gọi relay, chưa gửi mã)
    let g = egressTest({ ensure: false });
    // 11/11: relay chậm thoáng qua ⇒ proxy_relay_tls 'timeout' (3/12 hộp VPS2 lúc 17:10–17:17). Chỉ khi ĐÓ là lỗi duy nhất mới thử lại
    // (tối đa 2 lần, cách 30 s); mọi kiểm cô lập khác vẫn fail-closed ngay.
    for (let i = 0; i < 2 && !g.pass && g.failed.length === 1 && g.failed[0] === 'proxy_relay_tls' && g.observed?.proxy_relay_tls === 'timeout'; i++) {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 30000); g = egressTest({ ensure: false });
    }
    egress = g.pass ? 'pass' : `FAIL ${g.failed.join(',')}`;
    if (!g.pass) { dropIn(); fs.writeFileSync(`${runDir}/egress_fail.json`, JSON.stringify(g, null, 1)); die(`cổng cô lập TRƯỢT (${g.failed.join(', ')}) — không chạy; xem ${runDir}/egress_fail.json`, 3); }
  }
  const name = `hp-box-${tag}`;
  const dargs = ['run', '--rm', '--name', name, '--network', dry ? 'none' : nr9 ? NR9.NET9 : NET, ...HARDEN(cpus, mem, 1024, workMb),
    '--mount', `type=bind,src=${inDir},dst=/in,readonly`,
    ...(nr9 ? NR9.boxEnv9() : ['-e', 'APINEW_KEY', '-e', `HTTPS_PROXY=${PROXY_URL}`, '-e', `HTTP_PROXY=${PROXY_URL}`, '-e', `https_proxy=${PROXY_URL}`, '-e', `http_proxy=${PROXY_URL}`,
      '-e', 'NO_PROXY=', '-e', 'no_proxy=', '-e', `BOX_BASE_URL=${RELAY}`]),
    '-e', `BOX_MODEL=${model}`, '-e', `BOX_EFFORT=${effort}`, '-e', `BOX_TIMEOUT_SEC=${Math.round(timeoutMin * 60)}`,
    '-e', `BOX_EVIDENCE_MB=${evidenceMb}`, '-e', `BOX_TAG=${tag}`, '-e', `BOX_RESUME_WAIT_SEC=${Math.round(resumeWaitMin * 60)}`,
    ...(dryKeyswap ? ['-e', 'BOX_DRY=keyswap', '-e', `BOX_DRY_QUOTA_KIDS=${pool[0].id} ${pool[1].id}`, '-e', 'BOX_RESUME_BASE_SEC=1', '-e', 'BOX_KEY_POLL_SEC=1'] : dryResume ? ['-e', 'BOX_DRY=resume', '-e', 'BOX_RESUME_BASE_SEC=1'] : dryChrome ? ['-e', 'BOX_DRY=chrome', '-e', `BOX_DRY_QUALITY=${assetsMode === 'full' ? 'full' : 'lite'}`] : dryDeps ? ['-e', 'BOX_DRY=deps', '-e', `BOX_DRY_DEPS_TESTS=${depsTests.join(' ')}`] : dry ? ['-e', 'BOX_DRY=1'] : []), IMG];
  // Khoá chỉ đi qua env của tiến trình docker CLI (không nằm trên dòng lệnh, không ghi tệp).
  const denv = {}; for (const k of ['PATH', 'Path', 'SystemRoot', 'USERPROFILE', 'HOME', 'APPDATA', 'LOCALAPPDATA', 'ProgramData', 'ProgramFiles', 'TEMP', 'TMP', 'DOCKER_HOST', 'DOCKER_CONTEXT']) if (process.env[k]) denv[k] = process.env[k];
  if (active) denv.APINEW_KEY = active.key;
  if (nr9) denv.APINEW_KEY = 'local'; // 9Router không cần khoá thật (bộ lọc cũng tự đặt Bearer local)
  // Canh khoá phía máy chủ: /usage của khoá đang dùng mỗi --keys-poll-sec (3 phút) + số lỗi API hộp báo trong box.log (20 s); hết ⇒ đổi nóng.
  const keyEvents = [];
  const inuseDir = dryKeyswap ? `${runDir}/keys-inuse` : INUSE_DIR;
  // --dry-keyswap: /usage giả "đồng ý" khoá cạn khi hộp báo quota cho khoá đó (như relay thật) — máy chủ vẫn phải hỏi /usage để xác nhận.
  let dryQ = 0;
  const failures = async () => { const f = await probeFailures(name, AGENT_UID);
    if (fakeBal && f && f.quota > dryQ) { dryQ = f.quota; const k = pool.find((x) => x.id === f.qkid); if (k) fakeBal.set(k.key, 0.5); }
    return f; };
  const watcher = active ? createKeyWatcher({ active, startStat: startStats.get(active.id), tag, est: estUsd, minUsd, swapUsd, holdersDir: inuseDir,
    pollMs: keysPollSec * 1000, failPollMs: dryKeyswap ? 1000 : 20000, pool: () => (dryKeyswap ? pool : loadPool().pool),
    usage: (k) => queryUsage(k, usageBase, { timeoutMs: 15000 }), deliver: (k) => deliverKey(name, k), wake: () => wakeBox(name), failures,
    log: (m) => { const s = redactKeys(m, secrets); keyEvents.push(`${new Date().toISOString()} ${s}`); console.error(`box_codex: ${s}`); } }) : null;
  if (watcher) { releaseHolder = () => watcher.release(); heldId = null; }
  const t0 = Date.now();
  let rb;
  try { rb = await runBox({ name, dargs, denv, runDir, hardMs: (timeoutMin * 60 + 600) * 1000, maxOutBytes: maxOutMb << 20 }); }
  finally { if (watcher) watcher.stop(); }
  // Danh sách quét rò rỉ/kết sổ SAU lượt = kho lúc đầu ∪ kho bây giờ ∪ mọi khoá watcher đã gửi vào hộp (khoá thêm giữa lượt cũng được quét).
  const scanPool = [...pool]; const addKey = (k) => { if (k && !scanPool.some((x) => x.id === k.id)) scanPool.push(k); };
  if (watcher) watcher.delivered.forEach(addKey);
  if (!dryKeyswap) loadPool().pool.forEach(addKey);
  for (const k of scanPool) if (!secrets.includes(k.key)) secrets.push(k.key);
  const { code, killed } = rb;
  const minutes = +((Date.now() - t0) / 60000).toFixed(1);
  if (dk(['container', 'inspect', name]).status === 0) dk(['rm', '-f', name]);
  if (!flag('keep-in')) dropIn();
  const unpack = unpackStream(rb.streamFile, outDir);
  if (!(unpack.err && rb.outBytes <= 16 << 20)) fs.rmSync(rb.streamFile, { force: true }); // giữ luồng hỏng nhỏ để soi
  else redactOut(runDir, secrets);

  // Bằng chứng Codex đi qua proxy: nhật ký proxy trong khung giờ chạy, SAU cổng thăm dò (việc song song sẽ gộp chung số).
  const proxy = { opened: 0, denied: 0, denied_targets: [] };
  for (const l of (dk(['logs', '--since', new Date(t0 - 500).toISOString(), nr9 ? NR9.FWD : PROXY]).stdout || '').split('\n')) {
    try { const j = JSON.parse(l); if (j.reason === 'open') proxy.opened++; else if (j.ok === false) { proxy.denied++; if (proxy.denied_targets.length < 20) proxy.denied_targets.push(`${j.target} ${j.reason}`); } } catch {}
  }
  if (!dry) await new Promise((s) => setTimeout(s, 5000)); // relay ghi sổ trễ
  // Kết sổ theo TỪNG khoá: remaining lúc bắt đầu dùng và lúc kết thúc ⇒ chi phí đúng kể cả khi hộp khác chạy trên khoá khác.
  let usd = null, usdBefore = null, usdAfter = null;
  if (watcher) {
    ({ usd } = await settle(watcher.acct, scanPool, (k) => usageRetry(k, usageBase)));
    const vals = Object.values(watcher.acct);
    if (vals.every((a) => typeof a.start === 'number' && typeof a.end === 'number')) { usdBefore = +vals.reduce((s, a) => s + a.start, 0).toFixed(4); usdAfter = +vals.reduce((s, a) => s + a.end, 0).toFixed(4); }
    releaseHolder();
  }
  if (fake) await fake.close();
  const keyLeaks = fs.existsSync(outDir) ? redactOut(outDir, secrets) : [];
  const evidence = fs.existsSync(outDir) ? await checkEvidence(outDir, secrets) : null;
  const resumes = (readUntrusted(`${outDir}/box.log`, 8 << 20).match(/\] codex start key [0-9a-f]{8} \(attempt [1-9]/g) || []).length; // mọi lần (khởi) chạy lại Codex
  const codexExit = Number(readUntrusted(`${outDir}/exit_code`, 64).trim() || NaN);
  const boxTree = readUntrusted(`${outDir}/base_tree.txt`, 128).trim();
  const accept = parseAccept(readUntrusted(`${outDir}/box.log`, 8 << 20)); // nghiệm thu trong hộp (run.sh accept_flow) — tham khảo
  let imp = { reject: unpack.err ? `luồng ra hỏng: ${unpack.err}` : 'không nhập (container lỗi/hết giờ trước khi xuất)' };
  if (!unpack.err && Number.isFinite(codexExit) && !killed) imp = importPatch({ repo, baseSha, tag, model, effort, runDir, outDir, key: secrets, denyPaths: assets ? new Set(assets.files) : null, denyOids: assets ? new Set(assets.oids) : null, depOids, excludes });
  const branch = imp.commit ? `box/${tag}` : null;
  // --dry-chrome: kết quả game-shot đọc từ box.log (dữ liệu hộp — chỉ lấy số); ảnh + summary.json nằm trong evidence.tar.gz.
  let chrome = null;
  if (dryChrome) {
    chrome = {}; const bl = readUntrusted(`${outDir}/box.log`, 8 << 20);
    for (const m of bl.matchAll(/\] game-shot (day|night) exit (\d+) in (\d+)s/g)) chrome[m[1]] = { exit: +m[2], s: +m[3] };
    // env-probe: Chromium + playwright với ĐÚNG env mà chính sách Codex đưa cho tác tử (dữ liệu hộp — chỉ lấy vài trường, làm sạch)
    const ep = bl.match(/\] env-probe exit (\d+): (.*)$/m);
    if (ep) { let j = {}; try { j = JSON.parse(ep[2].slice(ep[2].indexOf('{'))); } catch {}
      chrome.env_probe = { exit: +ep[1], webgl2: j.webgl2 === true, chromium: clean(String(j.chromium || '')).slice(0, 40), renderer: clean(String(j.renderer || '')).slice(0, 120),
        set: Array.isArray(j.set) ? j.set.map((s) => clean(String(s)).slice(0, 40)).slice(0, 10) : [], error: j.error ? clean(String(j.error)).slice(0, 200) : undefined }; }
  }
  const chromeOk = !dryChrome || (chrome.day?.exit === 0 && chrome.night?.exit === 0 && chrome.env_probe?.exit === 0);
  // --dry-deps: kết quả test đọc từ box.log (dữ liệu hộp — chỉ lấy số theo mẫu cố định); node_modules không lọt vào git status/patch.
  let dryDepsRes = null;
  if (dryDeps) {
    const bl = readUntrusted(`${outDir}/box.log`, 8 << 20), tests = {};
    for (const m of bl.matchAll(/\] dry-deps test (\S+) exit (\d+) in (\d+)s tests (\d+) pass (\d+) fail (\d+)$/gm)) if (depsTests.includes(m[1])) tests[m[1]] = { exit: +m[2], s: +m[3], tests: +m[4], pass: +m[5], fail: +m[6] };
    const st = bl.match(/\] deps git status lines (\d+)$/m), ex = {};
    for (const m of bl.matchAll(/\] deps (root|server): (\d+) files, (\d+) MB(?:, (\d+) dirs read-only)?$/gm)) ex[m[1]] = { files: +m[2], mb: +m[3], ro_dirs: m[4] == null ? null : +m[4] };
    const npmci = {}; // npm ci lỡ chạy trong hộp: thư mục node_modules chỉ đọc ⇒ npm không xoá được gì
    for (const m of bl.matchAll(/\] dry-deps npm-ci (root|server) exit (\d+) before (\d+) after (\d+)$/gm)) npmci[m[1]] = { exit: +m[2], before: +m[3], after: +m[4] };
    const files = imp.commit ? run('git', ['-C', repo, 'show', '--name-only', '--format=', imp.commit]).stdout.split('\n').filter(Boolean) : [];
    dryDepsRes = { tests, extracted: ex, npm_ci: npmci, git_status_lines: st ? +st[1] : null, imported: files,
      npm_ci_survives: deps.entries.every((x) => npmci[x.name] && npmci[x.name].before === x.files && npmci[x.name].after === x.files),
      all_pass: depsTests.every((t) => tests[t] && tests[t].exit === 0 && tests[t].pass > 0 && tests[t].fail === 0),
      extracted_all: deps.entries.every((x) => ex[x.name] && ex[x.name].files === x.files), clean_status: st ? +st[1] === 0 : false,
      only_dry_file: files.length === 1 && files[0] === 'BOX_DRY.txt' };
  }
  const depsOk = !dryDeps || ['all_pass', 'extracted_all', 'npm_ci_survives', 'clean_status', 'only_dry_file'].every((k) => dryDepsRes[k] === true);
  const summary = { ok: !!(imp.commit || imp.files_changed === 0) && codexExit === 0 && !killed && chromeOk && depsOk, tag, dry_chrome: chrome, dry_deps: dryDepsRes, deps, provider, model, effort, repo, base: baseSha, branch, commit: imp.commit || null,
    files_changed: imp.files_changed ?? 0, review: imp.review || [], modified: imp.modified || [], executable: imp.executable || [], reject: imp.reject || null,
    usd, usd_before: usdBefore, usd_after: usdAfter, keys: watcher ? watcher.acct : null, key_swaps: watcher ? watcher.swaps : [], key_leaks: keyLeaks, dry_keyswap: null, minutes,
    code: Number.isFinite(codexExit) ? codexExit : code, docker_exit: code, killed, egress, reaped_volumes: reaped, in_mb: +inMb.toFixed(1), work_mb: workMb, image: IMG,
    assets: assets ? { mode: assetsMode, sha: assets.sha, store: assets.store, files: assets.files.length, mb: +assetsMb.toFixed(1) } : null,
    out_bytes: rb.outBytes, stream_junk_bytes: unpack.junk_bytes ?? null, stream_ignored: unpack.ignored || [], min_free_gb: rb.minFreeGB,
    base_tree_match: excludes.length ? null : boxTree === baseTree, resumes, evidence, proxy, accept,
    tokens: lastUsage(outDir), last: readUntrusted(`${outDir}/last.md`, 1 << 20).slice(0, 1500), out: outDir };
  fs.mkdirSync(path.dirname(SPEND), { recursive: true });
  if (dryKeyswap) { // máy chủ kiểm, CHỈ bằng id: hộp đã chạy với khoá B, đã commit, không văn bản khoá nào trong nhật ký/meta/tóm tắt
    const blog = readUntrusted(`${outDir}/box.log`, 8 << 20); const [A, B, C] = pool;
    writeMeta({ keys: watcher.acct, key_swaps: watcher.swaps, key_wakes: watcher.wakes, key_events: keyEvents });
    const scan = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.isFile() && fs.statSync(f).size < 64 << 20) scan.push(f); } };
    walk(runDir);
    const texts = scan.map((f) => fs.readFileSync(f, 'latin1')).concat([JSON.stringify(summary), keyEvents.join('\n')]);
    const files = imp.commit ? run('git', ['-C', repo, 'show', '--name-only', '--format=', imp.commit]).stdout.split('\n') : [];
    const sw = watcher.swaps.map((s) => `${s.from}>${s.to}`);
    summary.dry_keyswap = { a: A.id, b: B.id, c: C.id, swapped: sw.join(',') === `${A.id}>${B.id},${B.id}>${C.id}`, confirmed: watcher.swaps.every((s) => s.confirmed === true),
      quota_seen: blog.includes(`api failure class=quota key ${A.id}`) && blog.includes(`api failure class=quota key ${B.id}`), started_c: blog.includes(`codex start key ${C.id}`),
      committed_c: blog.includes(`dry keyswap commit key ${C.id}`), kept_work: files.includes(`BOX_DRY_${A.id}.txt`) && files.includes(`BOX_DRY_${B.id}.txt`) && files.includes('BOX_DRY.txt'),
      fresh_fallback: (blog.match(/\] resume under new key failed .*fresh session/g) || []).length === 2,
      no_key_text: !texts.some((t) => secrets.some((k) => t.includes(k))) && keyLeaks.length === 0, files_scanned: scan.length };
    summary.ok = summary.ok && ['swapped', 'confirmed', 'quota_seen', 'started_c', 'committed_c', 'kept_work', 'fresh_fallback', 'no_key_text'].every((k) => summary.dry_keyswap[k] === true);
  } else writeMeta({ keys: watcher ? watcher.acct : null, key_swaps: watcher ? watcher.swaps : [], key_wakes: watcher ? watcher.wakes : [], key_events: keyEvents, accept });
  if (!dry) fs.appendFileSync(SPEND, JSON.stringify({ at: new Date().toISOString(), tag, provider, model, usd, keys: watcher ? Object.fromEntries(Object.entries(watcher.acct).map(([id, a]) => [id, a.usd ?? null])) : null, key_swaps: watcher ? watcher.swaps.length : 0, minutes, branch, files_changed: summary.files_changed, code: summary.code }) + '\n');
  console.log(JSON.stringify(summary, null, 1));
  process.exitCode = summary.ok ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(`box_codex: ${e.stack || e.message}`); process.exitCode = 1; });
