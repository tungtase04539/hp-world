"""Master the selected replacement takes without modifying the shared v2 pilot.

Run from the repo after voice-redo-production.json and independent QA finish.
Writes a package_audio --voice-overrides file and four five-clip audition reels.
"""
import os
os.environ.update(OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1')
import difflib
import importlib.util
import json
import pathlib
import re
import subprocess
import time
import numpy as np

P = pathlib.Path('C:/Users/Admin/hp-world-work/ai33/pilot')
D = P / 'voice_redo'
SEND = pathlib.Path('C:/Users/Admin/hp-world-work/phaseD/qa/voice-redo-send')
D.mkdir(exist_ok=True)
SEND.mkdir(parents=True, exist_ok=True)
spec = importlib.util.spec_from_file_location('post', P / 'postprocess.py')
post = importlib.util.module_from_spec(spec)
spec.loader.exec_module(post)
original = post.run
def run(args):
    args = list(args)
    if args[0] == 'ffmpeg':
        args[1:1] = ['-threads', '1', '-filter_threads', '1']
    return original(args)
post.run = run
def read(p):
    return json.loads(pathlib.Path(p).read_text(encoding='utf8'))
def save(p, x):
    pathlib.Path(p).write_text(json.dumps(x, ensure_ascii=False, indent=2) + '\n', encoding='utf8')

script = {x['assetId']: x for x in read('docs/ai/voice-casual-script.json')}
baseline = D / 'manifest-before.json'
if not baseline.exists():
    save(baseline, read('content/audio/manifest.json'))
old = read(baseline)
selected_file = D / 'selected-results.json'
rows = read(selected_file)
qa_file = D / 'selected-qa.json'
voices = {'V13': ('elevenlabs_oeKUzII6QxB7vwV6fpNJ', 'Hùng'),
          'V14': ('elevenlabs_uvbatWHVYbcsrr3H6hIy', 'Linh')}
expected = {x['id'] for x in old['entries'] if x.get('role') in ('V13', 'V14')}
assert {r['job']['source'] for r in rows} == expected
report_file = D / 'postprocess-report.json'
report = read(report_file) if report_file.exists() else []
overrides = []
for r in rows:
    aid = r['job']['source']
    x = script[aid]
    assert r['status'] == 'done' and r['payload']['text'] == x['tts_text']
    assert r['payload']['voice_id'] == voices[x['role']][0], (aid, r['payload']['voice_id'])
    prior = next((v for v in report if v['assetId'] == aid and v['taskId'] == r['taskId']), None)
    if prior:
        overrides.append(prior['override'])
        continue
    while True:
        try:
            qa = {x['assetId']: x for x in read(qa_file)}
            q = qa.get(r['assetId'])
            if q:
                break
        except (FileNotFoundError, json.JSONDecodeError):
            pass
        time.sleep(3)
    src = pathlib.Path(r['files'][0])
    data = post.decode(src, 1)
    words = q['words']
    target = re.findall(r'\w+', x['text'].lower())
    heard, owners = [], []
    for i, w in enumerate(words):
        for token in re.findall(r'\w+', w['word'].lower()):
            heard.append(token)
            owners.append(i)
    mapping = {}
    for block in difflib.SequenceMatcher(None, target, heard, autojunk=False).get_matching_blocks():
        for k in range(block.size):
            mapping[block.a + k] = owners[block.b + k]
    boundaries, count = [], 0
    for sentence in x['subtitle_sentences'][:-1]:
        count += len(re.findall(r'\w+', sentence['vi']))
        left, right = mapping.get(count-1), mapping.get(count)
        if right is None:
            following = [k for k in mapping if k >= count]
            if following:
                right = mapping[min(following)]
        if left is None and right is not None and right > 0:
            left = right-1
        if left is None or right is None or right <= left:
            raise ValueError(f'Need sentence boundary review: {aid}')
        end, start = words[left]['end'], words[right]['start']
        boundaries.append(dict(at=(end+start)/2, add=max(0, .3-max(0, start-end))))
    for b in reversed(boundaries):
        at = round(b['at']*post.RATE)
        data = np.concatenate((data[:at], np.zeros((round(b['add']*post.RATE), 1), np.float32), data[at:]))
    frame = 480
    blocks = np.pad(data, ((0, (-len(data)) % frame), (0, 0))).reshape(-1, frame, 1)
    active = np.flatnonzero(np.sqrt(np.mean(blocks**2, axis=(1, 2))) > .004)
    trim_start = max(0, active[0]*frame-1920)/post.RATE
    adjusted = src
    if boundaries:
        adjusted = D / (aid + '-pauses.wav')
        pcm = D / (aid + '.f32')
        post.save_pcm(pcm, data)
        post.ff('-f', 'f32le', '-ar', post.RATE, '-ac', 1, '-i', pcm, '-c:a', 'pcm_s24le', adjusted)
        pcm.unlink()
    rendered = post.render(dict(assetId=aid, kind='voice', role=x['role'], text=x['text'],
        targetLufs=-16, bitrate='32k', files=[str(adjusted)], taskId=r['taskId']), D)
    duration = rendered['outputs']['mp3']['duration']
    subtitles = {'vi': [], 'en': []}
    cursor, shift = 0., 0.
    for i, sentence in enumerate(x['subtitle_sentences']):
        end = duration if i == len(x['subtitle_sentences'])-1 else boundaries[i]['at']+shift+boundaries[i]['add']/2-trim_start
        for lang in subtitles:
            subtitles[lang].append(dict(start=round(cursor, 3), end=round(end, 3), text=sentence[lang]))
        cursor = end
        if i < len(boundaries):
            shift += boundaries[i]['add']
    override = dict(id=aid, role=x['role'], text=x['text'], taskId=r['taskId'], selectedAsset=r['assetId'],
        file=rendered['outputs']['ogg']['path'], voiceId=r['payload']['voice_id'],
        voiceName=voices[x['role']][1], subtitles=subtitles,
        audition='catalog-and-independent-ASR-only; age/accent/prosody require owner listening',
        transforms=['trim 40ms padding', 'speech compressor', 'two-pass -16 LUFS loudnorm', '48kHz mono Opus 32k / MP3 128k'])
    rendered['override'] = override
    report = [v for v in report if v['assetId'] != aid] + [rendered]
    save(report_file, report)
    overrides.append(override)
save(D / 'package-overrides.json', overrides)

selection = {'V13': [2, 48, 75, 89, 104], 'V14': [4, 44, 64, 78, 100]}
timelines = {}
for role, numbers in selection.items():
    for version in ('moi', 'cu'):
        pieces, timeline, cursor = [], [], 0.
        for n in numbers:
            aid = f'hp_voice_{n:03d}'
            if pieces:
                pieces.append(np.zeros((round(.7*post.RATE), 1), np.float32))
                cursor += .7
            if version == 'moi':
                audio = post.decode(D / 'voice' / (aid+'.mp3'), 1)
            else:
                meta = next(e for e in old['entries'] if e['id'] == aid)['full']
                backup = D / (aid+'-old.ogg')
                if not backup.exists():
                    backup.write_bytes(subprocess.check_output(['git', 'show', old['storageSha']+':'+meta['path']]))
                audio = post.decode(backup, 1)
            end = cursor + len(audio)/post.RATE
            timeline.append(dict(id=aid, text=script[aid]['text'], start=cursor, end=end))
            pieces.append(audio)
            cursor = end
        pcm = D / f'{role}_{version}.f32'
        post.save_pcm(pcm, np.concatenate(pieces))
        output = SEND / f'{role}_{version}.mp3'
        post.ff('-f', 'f32le', '-ar', post.RATE, '-ac', 1, '-i', pcm, '-c:a', 'libmp3lame', '-b:a', '128k', output)
        pcm.unlink()
        stats = post.measure(output, -16)
        timelines[output.name] = dict(clips=timeline, seconds=cursor, lufs=stats['input_i'], truePeakDbtp=stats['input_tp'])
save(SEND / 'timeline.json', timelines)
print('Complete:', len(overrides), 'replacement clips and four audition reels')
