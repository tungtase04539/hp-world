"""Offline release audit against accepted task IDs, mastered bytes and the pre-redo catalog."""
import collections
import hashlib
import json
import pathlib
import subprocess

D = pathlib.Path('C:/Users/Admin/hp-world-work/ai33/pilot/voice_redo')
def read(p):
    return json.loads(pathlib.Path(p).read_text(encoding='utf8'))
def git(*args):
    return subprocess.check_output(['git', *args], encoding='utf8').strip()

before = read(D / 'manifest-before.json')
after = read('content/audio/manifest.json')
selected = {r['job']['source']: r for r in read(D / 'selected-results.json')}
masters = {r['assetId']: r for r in read(D / 'postprocess-report.json')}
provenance = {r['id']: r for r in map(json.loads, pathlib.Path('content/audio/provenance.jsonl').read_text(encoding='utf8').splitlines())}
expected_voices = {'V13': 'elevenlabs_oeKUzII6QxB7vwV6fpNJ', 'V14': 'elevenlabs_uvbatWHVYbcsrr3H6hIy'}
assert after['production'] is True and after['enabledRoles'] == ['V05', 'V06', 'V07', 'V08']
assert [e['id'] for e in after['entries']] == [e['id'] for e in before['entries']]
changed_paths, metrics = set(), []
unchanged = 0
for old, new in zip(before['entries'], after['entries']):
    aid = new['id']
    if aid not in selected:
        assert old == new, aid
        unchanged += 1
        continue
    r, master, prov = selected[aid], masters[aid], provenance[aid]
    assert r['payload']['voice_id'] == expected_voices[new['role']] == prov['voiceId'], aid
    provider_meta = r['data']['metadata']
    assert provider_meta['v3']['raw_voice_id'] == r['payload']['voice_id'], aid
    assert provider_meta['data']['model_id'] == 'eleven_v3', aid
    assert r['taskId'] == master['taskId'] == prov['selectedTask'], aid
    assert master['override']['voiceId'] == r['payload']['voice_id'], aid
    for key in ('id', 'kind', 'role', 'group', 'ideaId', 'variant', 'situation'):
        assert old.get(key) == new.get(key), (aid, key)
    for lang in ('vi', 'en'):
        assert [c['text'] for c in old['subtitles'][lang]] == [c['text'] for c in new['subtitles'][lang]], aid
        for cue in new['subtitles'][lang]:
            assert 0 <= cue['start'] < cue['end'] <= new['duration'] + .02, aid
    digest = hashlib.sha256(pathlib.Path(master['outputs']['ogg']['path']).read_bytes()).hexdigest()
    assert new['full']['sha256'] == new['lite']['sha256'] == prov['sha256'] == digest, aid
    assert new['full']['sha256'] != old['full']['sha256'], aid
    for variant in ('full', 'lite'):
        meta = new[variant]
        changed_paths.add(meta['path'])
        assert hashlib.sha256(pathlib.Path(meta['path']).read_bytes()).hexdigest() == digest, aid
    for output in master['outputs'].values():
        assert -16.65 <= output['lufs'] <= -15.3 and output['truePeakDbtp'] <= -1, aid
        metrics.append(output)
    probe = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_streams', '-of', 'json', master['outputs']['ogg']['path']], encoding='utf8'))
    audio = next(s for s in probe['streams'] if s['codec_type'] == 'audio')
    assert audio['codec_name'] == 'opus' and audio['channels'] == 1 and audio['sample_rate'] == '48000', aid

parent = git('rev-parse', after['storageSha'] + '^')
actual_paths = set(git('diff', '--name-only', parent, after['storageSha']).splitlines())
assert actual_paths == changed_paths and len(changed_paths) == 140
assert parent == '6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae'
timelines = read('C:/Users/Admin/hp-world-work/phaseD/qa/voice-redo-send/timeline.json')
for name, reel in timelines.items():
    assert len(reel['clips']) == 5
    for left, right in zip(reel['clips'], reel['clips'][1:]):
        assert abs(right['start'] - left['end'] - .7) < .0001, name

qa = read(D / 'selected-qa.json')
result = dict(storageSha=after['storageSha'], storageParent=parent, changedAudioFiles=140,
    replacedClips=70, unchangedEntries=unchanged, roles=dict(collections.Counter(r['job']['role'] for r in selected.values())),
    selectedVoiceIds=expected_voices, taskMasterProvenanceHashMatches=70,
    lufsRange=[min(x['lufs'] for x in metrics), max(x['lufs'] for x in metrics)],
    maximumTruePeakDbtp=max(x['truePeakDbtp'] for x in metrics), reels=timelines,
    normalizedAsrMeanWer=sum(q['wer'] for q in qa)/len(qa), asrFlags=sum(q['wer'] > 0 for q in qa),
    perceptualAgeAccentVerified=False)
pathlib.Path('docs/ai/voice-redo-validation.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
print(json.dumps({k:v for k,v in result.items() if k != 'reels'}, ensure_ascii=False))
