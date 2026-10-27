// Offline packaging only. No network, credentials, publishing or provider calls.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const source = process.argv[2];
if (!source) throw Error('Usage: node tools/package_audio.mjs <ai33 directory>');
const pilot = path.join(source, 'pilot');
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const git = (args, options = {}) => execFileSync('git', args, { encoding: 'utf8', ...options }).trim();
const before = git(['rev-parse', 'assets-storage']);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-b3-'));
const env = { ...process.env, GIT_INDEX_FILE: path.join(temp, 'index') };
const entries = [], provenance = [];
const sanitize = value => Array.isArray(value) ? value.map(sanitize) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).filter(([key]) => !/key|token|password|payload/i.test(key)).map(([key,v]) => [key, key === 'path' ? path.basename(String(v).replaceAll('\\','/')) : sanitize(v)])) : value;
const ledger = fs.readFileSync(path.join(source, 'provenance.jsonl'), 'utf8').trim().split(/\r?\n/).map(JSON.parse);
const cc0 = fs.readFileSync(path.join(source, 'sfx_provenance_cc0.jsonl'), 'utf8').trim().split(/\r?\n/).map(JSON.parse);
const scripts = read('docs/ai/voice-casual-script.json');
const selected = read(path.join(pilot, 'voice_v2/selected-results.json'));
const effects = read(path.join(pilot, 'sfx/manifest.json'));
const items = [
  ...read(path.join(pilot, 'manifest-music.json')).map(v => ({ ...v, kind: 'music', file: `music/${v.assetId}.ogg` })),
  ...scripts.map(v => ({ ...v, kind: 'voice', file: `voice_v2/voice/${v.assetId}.ogg` })),
  ...['sfx', 'ambience'].flatMap(kind => fs.readdirSync(path.join(pilot, kind)).filter(v => v.endsWith('.ogg')).map(f => ({ ...effects.find(v => v.assetId === f.slice(0, -4)), assetId: f.slice(0, -4), kind, file: `${kind}/${f}` }))),
];
git(['read-tree', before], { env });
try {
  for (const item of items) {
    const src = path.join(pilot, item.file);
    const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', src], { encoding: 'utf8' }));
    const stream = probe.streams.find(s => s.codec_type === 'audio');
    if (stream?.codec_name !== 'opus') throw Error(`Expected Opus: ${item.assetId}`);
    const entry = { id: item.assetId, kind: item.kind, duration: +probe.format.duration, channels: stream.channels, event: item.event, loop: !!item.loop, group: item.group, role: item.role, ideaId: item.ideaId, variant: item.variant, situation: item.situation, cooldown: item.cooldown, distance: item.distance };
    if (item.kind === 'voice') {
      const cues = lang => fs.readFileSync(path.join(pilot, `voice_v2/subtitles/${item.assetId}.${lang}.srt`), 'utf8').trim().split(/\r?\n\s*\r?\n/).map(block => {
        const rows = block.split(/\r?\n/), times = rows[1].split(' --> ').map(t => t.split(/[:,]/).map(Number)).map(([h,m,s,ms]) => h*3600+m*60+s+ms/1000);
        return { start: times[0], end: times[1], text: rows.slice(2).join(' ') };
      });
      entry.subtitles = { vi: cues('vi'), en: cues('en') };
    }
    for (const lite of [false, true]) {
      let file = src;
      if (lite && item.kind === 'music') {
        file = path.join(temp, `${item.assetId}.ogg`);
        execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-threads', '1', '-c:a', 'libopus', '-b:a', '64k', '-vbr', 'off', file]);
      }
      const data = fs.readFileSync(file), target = `${lite ? 'assets_lite' : 'assets'}/audio/${item.kind}/${item.assetId}.ogg`;
      const oid = git(['hash-object', '-w', '--', file]);
      git(['update-index', '--add', '--cacheinfo', `100644,${oid},${target}`], { env });
      const metadata = { path: target, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
      entry[lite ? 'lite' : 'full'] = metadata;
      // Local QA copies are ignored; runtime never uses them outside localhost.
      fs.mkdirSync(path.dirname(target), { recursive: true }); fs.copyFileSync(file, target);
    }
    const original = item.kind === 'voice' ? selected.find(v => v.job?.source === item.assetId || v.assetId === item.assetId) : null;
    const record = ledger.find(v => v.task_id === original?.taskId || (!original && v.assetId === item.assetId));
    const rights = cc0.find(v => path.basename(v.game_file.replaceAll('\\', '/')) === `${item.assetId}.ogg`);
    provenance.push({ id: item.assetId, sha256: entry.full.sha256, selectedTask: original?.taskId || item.task_id, selectedAsset: original?.assetId, model: record?.model, provider: record?.upstream || record?.provider, rights: rights?.license || record?.rights || 'owner-authorized-ai33-pilot-2026-10-24', status: 'owner-approved-production-2026-10-27', sources: rights?.sources?.map(s => ({ url: s.page_url, author: s.author, license: s.license, sha256: s.sha256 })), transforms: rights?.transforms, note: rights?.note });
    entries.push(entry);
    provenance[provenance.length-1].sourceStatus = record?.status;
    provenance[provenance.length-1].sourceAudition = rights?.audition;
  }
  const tree = git(['write-tree'], { env });
  // A local rerun can amend this package's own unpublished commit; never other work.
  const prior = fs.existsSync('content/audio/manifest.json') ? read('content/audio/manifest.json') : null;
  const own = prior?.storageSha === before && git(['log','-1','--format=%s',before]) === 'assets(audio): package B3 internal pilot full and lite Opus';
  const parent = own ? git(['rev-parse',`${before}^`]) : before;
  const sha = tree === git(['rev-parse',`${before}^{tree}`]) ? before : git(['commit-tree', tree, '-p', parent, '-m', 'assets(audio): package B3 internal pilot full and lite Opus']);
  if (sha !== before) git(['update-ref', 'refs/heads/assets-storage', sha, before]);
  fs.mkdirSync('content/audio', { recursive: true });
  // Packaging never grants or restores release approval/category kill switches.
  const catalog = { schema: 1, storageSha: sha, production: prior?.production === true, approvedKinds: prior?.approvedKinds || [], enabledKinds: prior?.enabledKinds || [], enabledRoles: prior?.enabledRoles || [], entries };
  fs.writeFileSync('content/audio/manifest.json', JSON.stringify(catalog, null, 2) + '\n');
  fs.writeFileSync('content/audio/provenance.jsonl', provenance.map(v => JSON.stringify(sanitize(v))).join('\n') + '\n');
  fs.writeFileSync('js/audio_catalog.js', '// Generated by tools/package_audio.mjs. Production audio catalog.\nexport const catalog = ' + JSON.stringify(catalog) + ';\n');
  console.log(JSON.stringify({ sha, files: entries.length, fullBytes: entries.reduce((n,v) => n+v.full.bytes,0), liteBytes: entries.reduce((n,v) => n+v.lite.bytes,0) }));
} finally { fs.rmSync(temp, { recursive: true, force: true }); }
