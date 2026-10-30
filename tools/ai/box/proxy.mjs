// hp-box-proxy: proxy HTTPS CONNECT danh sách trắng cho container tác tử (mạng hp-box-net --internal).
// CHỈ nhận `CONNECT <host>:<port>` với host:port nằm trong BOX_ALLOW; không HTTP thường, không IP literal.
// Tên được phân giải TẠI ĐÂY; địa chỉ phải công khai (không private/loopback/link-local/CGNAT/multicast…) và, nếu đặt
// BOX_PIN_IP, phải đúng một trong các IP đó (chống DNS rebinding). Ghi nhật ký JSON từng kết nối ra stdout (docker logs).
import net from 'net';
import dns from 'dns/promises';

const ALLOW = new Set((process.env.BOX_ALLOW || '103-77-209-160.sslip.io:443').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean));
const PIN = new Set((process.env.BOX_PIN_IP || '').split(',').map((s) => s.trim()).filter(Boolean));
const PORT = Number(process.env.BOX_PORT || 3128);
const IDLE_MS = Number(process.env.BOX_IDLE_MS || 30 * 60 * 1000);
const MAX_CONN = Number(process.env.BOX_MAX_CONN || 64);
let open = 0;

const log = (o) => process.stdout.write(JSON.stringify({ t: new Date().toISOString(), ...o }) + '\n');

function v4num(ip) { return ip.split('.').reduce((a, x) => a * 256 + Number(x), 0); }
function inV4(ip, cidr) { const [b, l] = cidr.split('/'); const div = 2 ** (32 - Number(l)); return Math.floor(v4num(ip) / div) === Math.floor(v4num(b) / div); }
const BAD_V4 = ['0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16', '172.16.0.0/12', '192.0.0.0/24', '192.0.2.0/24',
  '192.88.99.0/24', '192.168.0.0/16', '198.18.0.0/15', '198.51.100.0/24', '203.0.113.0/24', '224.0.0.0/4', '240.0.0.0/4'];
export function publicIp(ip) {
  if (net.isIPv4(ip)) return !BAD_V4.some((c) => inV4(ip, c));
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    const m = l.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/); if (m) return publicIp(m[1]);
    if (l === '::' || l === '::1' || /^f[cd]/.test(l) || /^fe[89ab]/.test(l) || /^ff/.test(l) || l.startsWith('64:ff9b') || l.startsWith('2001:db8')) return false;
    return /^[23]/.test(l); // chỉ unicast toàn cầu
  }
  return false;
}

const server = net.createServer((sock) => {
  const from = `${sock.remoteAddress}:${sock.remotePort}`;
  const t0 = Date.now();
  if (open >= MAX_CONN) { sock.end('HTTP/1.1 503 Busy\r\n\r\n'); log({ from, ok: false, reason: 'max-conn' }); return; }
  open++;
  let done = false;
  const fin = () => { if (!done) { done = true; open--; } };
  sock.on('close', fin);
  sock.on('error', () => {});
  sock.setTimeout(15000, () => sock.destroy());
  let head = Buffer.alloc(0);
  const deny = (code, reason, target) => { log({ from, target, ok: false, reason }); sock.end(`HTTP/1.1 ${code} Denied\r\nContent-Length: 0\r\nConnection: close\r\n\r\n`); };
  const onData = (d) => {
    head = Buffer.concat([head, d]);
    const i = head.indexOf('\r\n\r\n');
    if (i < 0) { if (head.length > 8192) { sock.removeListener('data', onData); deny(431, 'header-too-big'); } return; }
    sock.removeListener('data', onData);
    sock.pause();
    const rest = head.subarray(i + 4);
    const line = head.subarray(0, i).toString('latin1').split('\r\n')[0];
    const m = line.match(/^CONNECT ([A-Za-z0-9.-]{1,253}):(\d{1,5}) HTTP\/1\.[01]$/);
    if (!m) return deny(405, 'not-connect', line.slice(0, 120));
    const host = m[1].toLowerCase(); const port = Number(m[2]); const target = `${host}:${port}`;
    if (!ALLOW.has(target)) return deny(403, 'not-allowed', target);
    if (net.isIP(host)) return deny(403, 'ip-literal', target);
    dns.lookup(host, { all: true }).then((addrs) => {
      const ok = addrs.map((a) => a.address).filter((a) => publicIp(a) && (!PIN.size || PIN.has(a)));
      if (!ok.length) return deny(403, 'resolved-not-allowed ' + addrs.map((a) => a.address).join(','), target);
      const ip = ok[0];
      const up = net.connect({ host: ip, port });
      let upB = 0, downB = 0;
      up.setTimeout(15000, () => up.destroy());
      up.once('connect', () => {
        up.setTimeout(IDLE_MS, () => { up.destroy(); sock.destroy(); });
        sock.setTimeout(IDLE_MS, () => { up.destroy(); sock.destroy(); });
        sock.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        if (rest.length) { up.write(rest); upB += rest.length; }
        sock.on('data', (d) => { upB += d.length; });
        up.on('data', (d) => { downB += d.length; });
        sock.pipe(up); up.pipe(sock); sock.resume();
        log({ from, target, ip, ok: true, reason: 'open' });
      });
      up.on('error', (e) => { if (!sock.destroyed) deny(502, 'upstream ' + e.code, target); });
      sock.on('close', () => { up.destroy(); });
      up.on('close', () => { sock.destroy(); log({ from, target, ip, ok: true, reason: 'close', up: upB, down: downB, ms: Date.now() - t0 }); });
    }).catch((e) => deny(502, 'dns ' + e.code, target));
  };
  sock.on('data', onData);
});
server.on('error', (e) => { log({ fatal: e.message }); process.exit(1); });
if (!process.env.BOX_PROXY_NOLISTEN) server.listen(PORT, '0.0.0.0', () => log({ listen: PORT, allow: [...ALLOW], pin: [...PIN] }));
process.on('SIGTERM', () => process.exit(0));
