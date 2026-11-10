// Copied as the extensionless CommonJS file "exec" in the native fake repo.
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
const out = args[args.indexOf('-o') + 1];
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  if (input !== 'synthetic native task' || !out || !args.includes('--json')) process.exit(90);
  fs.writeFileSync(path.join(process.cwd(), 'receipt.json'), JSON.stringify({
    pid: process.pid, parentPid: process.ppid, executable: process.execPath,
    accountHome: process.env.CODEX_HOME, out,
    contextRemoved: process.env.NODE_TEST_CONTEXT === undefined,
    noProviderEnv: !Object.keys(process.env).some(key => /^(?:OPENAI_|CODEX_)/i.test(key) && key !== 'CODEX_HOME'),
  }));
  fs.writeFileSync(out, 'synthetic native completion');
  const event = { type: 'turn.completed', thread_id: 'native-thread', turn_id: 'native-turn',
    usage: { input_tokens: 3, output_tokens: 1, fixture_unknown: 'preserved' } };
  const lines = [JSON.stringify(event)];
  if (process.env.NX58_FAKE_CASE === 'failed') lines.push(JSON.stringify({ type: 'turn.failed' }));
  // Also exercise a real final JSONL record without a terminating newline.
  process.stdout.write(lines.join('\n'));
  process.exitCode = Number(process.env.NX58_FAKE_EXIT || 0);
});
