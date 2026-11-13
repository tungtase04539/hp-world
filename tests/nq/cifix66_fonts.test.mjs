process.env.CHROME_PATH ||= '/nonexistent-chrome'; // trình duyệt đã bị stub, chỉ để qua cổng kiểm CHROME_PATH
await import('../net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { registerHooks } from 'node:module';
import path from 'node:path';

test('NQ20 QA serves its shared stylesheet and cache-safe font subsets', { timeout: 30000 }, async t => {
  const shotURL = new URL('../../tools/qa/nq/nq20_wall_shot.mjs', import.meta.url);
  const root = new URL('../../', import.meta.url);
  const out = await fs.mkdtemp(new URL('.tmp-cifix66-', root));
  const slot = Symbol.for('cifix66.http-only-browser');
  const dataModule = source => 'data:text/javascript,' + encodeURIComponent(source);
  const browserURL = dataModule('export const chromium = globalThis[Symbol.for("cifix66.http-only-browser")];');
  let inspected = false, closed = false, inspectionError;

  // Keep the production loopback server; replace only the browser/GPU boundary.
  // No renderer, screenshot, GPU lease or external request runs in this test.
  globalThis[slot] = {
    async launch() {
      return {
        async newPage() {
          return {
            on() {},
            async goto(pageURL) {
              try {
                const get = async url => {
                  assert.equal(new URL(url).origin, new URL(pageURL).origin);
                  const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
                  const bytes = Buffer.from(await response.arrayBuffer());
                  assert.equal(response.status, 200, String(url));
                  return { response, bytes };
                };
                const page = await get(pageURL);
                const links = [...page.bytes.toString().matchAll(/<link\b[^>]*>/gi)]
                  .filter(([tag]) => /\brel=["']stylesheet["']/i.test(tag))
                  .map(([tag]) => /\bhref=["']([^"']+)["']/i.exec(tag)?.[1])
                  .filter(href => href && new URL(href, pageURL).pathname === '/css/ui3/fonts.css');
                assert.deepEqual(links, ['/css/ui3/fonts.css'], 'NQ20 must load the single shared font owner');
                const cssURL = new URL(links[0], pageURL);
                const { response, bytes } = await get(cssURL);
                assert.match(response.headers.get('content-type') ?? '', /^text\/css(?:;|$)/i, 'stylesheet must be served as CSS');
                assert.deepEqual(bytes, await fs.readFile(new URL('css/ui3/fonts.css', root)));
                const faces = [...bytes.toString().matchAll(/@font-face\s*\{([^}]+)\}/g)]
                  .map(match => match[1])
                  .filter(face => /font-family:\s*'Be Vietnam Pro'/.test(face));
                for (const weight of [400, 500, 600]) {
                  const group = faces.filter(face => new RegExp('font-weight:\\s*' + weight + ';').test(face));
                  assert.equal(group.length, 3, 'Vietnamese, Latin Extended and Latin for weight ' + weight);
                  for (const face of group) {
                    const fontURL = new URL(/src:\s*url\("([^"]+)"\)/.exec(face)[1], cssURL);
                    assert.equal(fontURL.search, '?v=2', 'retain the repaired immutable font revision');
                    const font = await get(fontURL);
                    assert.match(font.response.headers.get('content-type') ?? '', /^font\/woff2(?:;|$)/i);
                    assert.equal(font.bytes.toString('ascii', 0, 4), 'wOF2');
                    assert.deepEqual(font.bytes, await fs.readFile(new URL('.' + fontURL.pathname, root)));
                  }
                }
              } catch (error) { inspectionError = error; }
              inspected = true;
              throw Error('CIFIX66_HTTP_ONLY_COMPLETE');
            },
          };
        },
        async close() { closed = true; },
      };
    },
  };
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (context.parentURL === shotURL.href) {
        if (specifier === '../gpulock.mjs') return { url: dataModule('export async function acquireGpu() { return () => {}; }'), shortCircuit: true };
        if (specifier === '../pw.mjs') return { url: dataModule('export const PW_URL = ' + JSON.stringify(browserURL) + ';'), shortCircuit: true };
      }
      return next(specifier, context);
    },
  });
  t.after(async () => {
    hooks.deregister();
    delete globalThis[slot];
    await fs.rm(out, { recursive: true, force: true });
  });
  const { shoot } = await import(shotURL);
  await assert.rejects(shoot(['--tier', '1', '--out', out]), /nq20_shot_failed/);
  assert.equal(inspected, true, 'the real QA server must be reached');
  assert.equal(closed, true, 'the browser boundary must be closed');
  const result = JSON.parse(await fs.readFile(path.join(out, 'tier1.json'), 'utf8'));
  assert.deepEqual(result.errors, ['CIFIX66_HTTP_ONLY_COMPLETE']);
  if (inspectionError) throw inspectionError;
});
