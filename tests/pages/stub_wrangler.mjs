// Wrangler GIẢ cho tests/pages/build_pages.test.mjs (không mạng, không đăng nhập thật).
// STUB_WHOAMI=out → whoami báo chưa đăng nhập (kèm chuỗi tài khoản giả để kiểm deploy_pages không in lại đầu ra thô).
// deploy --config <tệp> → đọc tệp cấu hình (phải có name + assets.directory) và in đầu ra giống wrangler 4.15x
// (địa chỉ https://<name>.<STUB_SUBDOMAIN|stub-sub>.workers.dev; STUB_CUSTOM_DOMAIN → thêm dòng "<host> (custom domain)").
import fs from 'node:fs';
const args = process.argv.slice(2);
const [cmd] = args;
if (cmd === 'whoami') {
  if (process.env.STUB_WHOAMI === 'out') { console.log('stub-account-id stub@example.com\nYou are not authenticated. Please run `wrangler login`.'); process.exit(1); }
  console.log('You are logged in as stub@example.com (stub-account-id)'); process.exit(0);
}
if (cmd === 'deploy') {
  const i = args.indexOf('--config');
  if (i < 0) { console.error('stub_wrangler: thiếu --config'); process.exit(1); }
  const cfg = JSON.parse(fs.readFileSync(args[i + 1], 'utf8'));
  if (!cfg.name || !cfg.assets || !cfg.assets.directory) { console.error('stub_wrangler: cấu hình thiếu name/assets.directory'); process.exit(1); }
  const sub = process.env.STUB_SUBDOMAIN || 'stub-sub';
  console.log(` ⛅️ wrangler 4.151.3\n───────────────────\n✨ Success! Uploaded 3 files (1.20 sec)\nTotal Upload: 0.10 KiB / gzip: 0.10 KiB\nUploaded ${cfg.name} (3.10 sec)`);
  console.log(`Deployed ${cfg.name} triggers (0.80 sec)\n  https://${cfg.name}.${sub}.workers.dev`);
  if (process.env.STUB_CUSTOM_DOMAIN) console.log(`  ${process.env.STUB_CUSTOM_DOMAIN} (custom domain)`);
  console.log('Current Version ID: 00000000-0000-0000-0000-000000000000');
  process.exit(0);
}
console.error('stub_wrangler: lệnh không hỗ trợ: ' + args.join(' '));
process.exit(1);
