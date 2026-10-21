// Wrangler GIẢ cho tests/pages/build_pages.test.mjs (không mạng, không đăng nhập thật).
// STUB_WHOAMI=out → whoami báo chưa đăng nhập (kèm chuỗi tài khoản giả để kiểm deploy_pages không in lại đầu ra thô).
const [cmd] = process.argv.slice(2);
if (cmd === 'whoami') {
  if (process.env.STUB_WHOAMI === 'out') { console.log('stub-account-id stub@example.com\nYou are not authenticated. Please run `wrangler login`.'); process.exit(1); }
  console.log('You are logged in as stub@example.com (stub-account-id)'); process.exit(0);
}
console.error('stub_wrangler: lệnh không hỗ trợ: ' + process.argv.slice(2).join(' '));
process.exit(1);
