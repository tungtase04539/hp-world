// Offline packaging only. No network, credentials, publishing or provider calls.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const source = process.argv[2];
if (!source) throw Error('Usage: node tools/package_audio.mjs <ai33 directory> [--voice-overrides=FILE]');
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
// Replacement audio stays outside the shared pilot and never restores a held role.
const overridesFile = process.argv.find(v => v.startsWith('--voice-overrides='))?.slice('--voice-overrides='.length);
const overrides = overridesFile ? read(overridesFile) : [];
const priorCatalog = fs.existsSync('content/audio/manifest.json') ? read('content/audio/manifest.json') : null;
if (overridesFile && !priorCatalog) throw Error('Replacement packaging requires an existing catalog');
const priorProvenance = overridesFile && fs.existsSync('content/audio/provenance.jsonl')
  ? new Map(fs.readFileSync('content/audio/provenance.jsonl', 'utf8').trim().split(/\r?\n/).filter(Boolean).map(line => { const row = JSON.parse(line); return [row.id, row]; })) : new Map();
if (!Array.isArray(overrides) || new Set(overrides.map(v => v.id)).size !== overrides.length) throw Error('Invalid/duplicate voice overrides');
for (const v of overrides) {
  const script = scripts.find(s => s.assetId === v.id);
  if (!script || !['V13', 'V14'].includes(script.role) || v.role !== script.role || v.text !== script.text || !v.taskId || !v.voiceId || !v.file) throw Error(`Invalid voice override: ${v.id}`);
  for (const lang of ['vi', 'en']) {
    if (v.subtitles?.[lang]?.map(c => c.text).join(' ') !== script[`subtitle_${lang}`]) throw Error(`Changed replacement subtitle: ${v.id}/${lang}`);
  }
}
const effects = read(path.join(pilot, 'sfx/manifest.json'));
const items = [
  ...read(path.join(pilot, 'manifest-music.json')).map(v => ({ ...v, kind: 'music', file: `music/${v.assetId}.ogg` })),
  ...scripts.map(v => ({ ...v, kind: 'voice', file: `voice_v2/voice/${v.assetId}.ogg` })),
  ...['sfx', 'ambience'].flatMap(kind => fs.readdirSync(path.join(pilot, kind)).filter(v => v.endsWith('.ogg')).map(f => ({ ...effects.find(v => v.assetId === f.slice(0, -4)), assetId: f.slice(0, -4), kind, file: `${kind}/${f}` }))),
];
git(['read-tree', before], { env });
try {
  for (const item of items) {
    const replacement = overrides.find(v => v.id === item.assetId);
    if (overridesFile && !replacement) {
      const existing = priorCatalog.entries.find(v => v.id === item.assetId);
      if (!existing || !priorProvenance.has(item.assetId)) throw Error(`Missing unchanged audio: ${item.assetId}`);
      for (const variant of ['full', 'lite']) {
        const meta = existing[variant];
        const blob = `${priorCatalog.storageSha}:${meta.path}`;
        const oid = git(['rev-parse', blob]);
        git(['update-index', '--add', '--cacheinfo', `100644,${oid},${meta.path}`], { env });
        if (!fs.existsSync(meta.path) || createHash('sha256').update(fs.readFileSync(meta.path)).digest('hex') !== meta.sha256) {
          const data = execFileSync('git', ['show', blob], { maxBuffer: 8 * 1048576 });
          if (createHash('sha256').update(data).digest('hex') !== meta.sha256) throw Error(`Unchanged audio hash mismatch: ${meta.path}`);
          fs.mkdirSync(path.dirname(meta.path), { recursive: true });
          fs.writeFileSync(meta.path, data);
        }
      }
      entries.push(existing);
      provenance.push(priorProvenance.get(item.assetId));
      continue;
    }
    const src = replacement ? path.resolve(replacement.file) : path.join(pilot, item.file);
    const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', src], { encoding: 'utf8' }));
    const stream = probe.streams.find(s => s.codec_type === 'audio');
    if (stream?.codec_name !== 'opus') throw Error(`Expected Opus: ${item.assetId}`);
    const entry = { id: item.assetId, kind: item.kind, duration: +probe.format.duration, channels: stream.channels, event: item.event, loop: !!item.loop, group: item.group, role: item.role, ideaId: item.ideaId, variant: item.variant, situation: item.situation, cooldown: item.cooldown, distance: item.distance };
    if (item.kind === 'voice') {
      const cues = lang => fs.readFileSync(path.join(pilot, `voice_v2/subtitles/${item.assetId}.${lang}.srt`), 'utf8').trim().split(/\r?\n\s*\r?\n/).map(block => {
        const rows = block.split(/\r?\n/), times = rows[1].split(' --> ').map(t => t.split(/[:,]/).map(Number)).map(([h,m,s,ms]) => h*3600+m*60+s+ms/1000);
        return { start: times[0], end: times[1], text: rows.slice(2).join(' ') };
      });
      entry.subtitles = replacement?.subtitles || { vi: cues('vi'), en: cues('en') };
      if (replacement) {
        for (const lang of ['vi', 'en']) for (const cue of entry.subtitles[lang]) {
          if (!Number.isFinite(cue.start) || !Number.isFinite(cue.end) || cue.start < 0 || cue.end <= cue.start || cue.end > entry.duration + .02) throw Error(`Invalid replacement cue: ${item.assetId}`);
        }
      }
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
    const original = replacement ? { taskId: replacement.taskId, assetId: replacement.selectedAsset } : item.kind === 'voice' ? selected.find(v => v.job?.source === item.assetId || v.assetId === item.assetId) : null;
    const record = ledger.find(v => v.task_id === original?.taskId || (!original && v.assetId === item.assetId));
    const rights = cc0.find(v => path.basename(v.game_file.replaceAll('\\', '/')) === `${item.assetId}.ogg`);
    provenance.push({ id: item.assetId, sha256: entry.full.sha256, selectedTask: original?.taskId || item.task_id, selectedAsset: original?.assetId, model: record?.model, provider: record?.upstream || record?.provider, rights: rights?.license || record?.rights || 'owner-authorized-ai33-pilot-2026-10-24', status: 'owner-approved-production-2026-10-27', sources: rights?.sources?.map(s => ({ url: s.page_url, author: s.author, license: s.license, sha256: s.sha256 })), transforms: rights?.transforms, note: rights?.note });
    entries.push(entry);
    provenance[provenance.length-1].sourceStatus = record?.status;
    provenance[provenance.length-1].sourceAudition = rights?.audition;
    if (replacement) Object.assign(provenance[provenance.length-1], {
      voiceId: replacement.voiceId, voiceName: replacement.voiceName,
      status: 'voice-redo-owner-audition-pending; role-disabled',
      rights: 'owner-authorized-ai33-commercial-2026-10-27',
      audition: replacement.audition, transforms: replacement.transforms,
    });
    else if (priorProvenance.get(item.assetId)?.sha256 === entry.full.sha256) provenance[provenance.length-1] = priorProvenance.get(item.assetId);
  }
  const tree = git(['write-tree'], { env });
  const message = overrides.length ? 'assets(audio): replace V13 and V14 full and lite voices' : 'assets(audio): package B3 internal pilot full and lite Opus';
  // A local rerun can amend this package's own unpublished commit; never other work.
  const prior = fs.existsSync('content/audio/manifest.json') ? read('content/audio/manifest.json') : null;
  const own = prior?.storageSha === before && git(['log','-1','--format=%s',before]) === message;
  const parent = own ? git(['rev-parse',`${before}^`]) : before;
  const sha = tree === git(['rev-parse',`${before}^{tree}`]) ? before : git(['commit-tree', tree, '-p', parent, '-m', message]);
  if (sha !== before) git(['update-ref', 'refs/heads/assets-storage', sha, before]);
  fs.mkdirSync('content/audio', { recursive: true });
  // Packaging never grants or restores release approval/category kill switches.
  const catalog = { schema: 1, storageSha: sha, production: prior?.production === true, approvedKinds: prior?.approvedKinds || [], enabledKinds: prior?.enabledKinds || [], enabledRoles: prior?.enabledRoles || [], entries };
  fs.writeFileSync('content/audio/manifest.json', JSON.stringify(catalog, null, 2) + '\n');
  fs.writeFileSync('content/audio/provenance.jsonl', provenance.map(v => JSON.stringify(sanitize(v))).join('\n') + '\n');
  fs.writeFileSync('js/audio_catalog.js', '// Generated by tools/package_audio.mjs. Production audio catalog.\nexport const catalog = ' + JSON.stringify(catalog) + ';\n');
  console.log(JSON.stringify({ sha, files: entries.length, fullBytes: entries.reduce((n,v) => n+v.full.bytes,0), liteBytes: entries.reduce((n,v) => n+v.lite.bytes,0) }));
} finally { fs.rmSync(temp, { recursive: true, force: true }); }
