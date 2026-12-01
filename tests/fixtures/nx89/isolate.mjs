// Install test-owned host paths before the runner imports env.mjs. Never probe real queues/specs.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { after } from 'node:test';

const root = fs.mkdtempSync(fileURLToPath(new URL('./.nx89-host-', import.meta.url)));
const saved = { HPW_WORK: process.env.HPW_WORK, HPW_REPO: process.env.HPW_REPO };
process.env.HPW_WORK = root;
process.env.HPW_REPO = `${root}/missing-repo`;
after(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
  fs.rmSync(root, { recursive: true, force: true });
});
