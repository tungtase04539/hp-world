import fs from 'node:fs';
import { register } from 'node:module';

register('./loader.mjs', import.meta.url, {
  data: JSON.parse(fs.readFileSync(process.env.NX21_READ_OVERLAY, 'utf8')),
});
