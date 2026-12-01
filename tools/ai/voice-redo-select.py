"""Select the isolated voice-redo session; never mutate the shared casual selection."""
import json
import pathlib

P = pathlib.Path('C:/Users/Admin/hp-world-work/ai33/pilot')
D = P / 'voice_redo'
D.mkdir(exist_ok=True)
def read(p):
    return json.loads(p.read_text(encoding='utf8'))
def save(p, value):
    p.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf8')

voices = {'V13': 'elevenlabs_oeKUzII6QxB7vwV6fpNJ',
          'V14': 'elevenlabs_uvbatWHVYbcsrr3H6hIy'}
sources = ['voice-redo-production', 'voice-redo-linh',
           'voice-redo-retakes', 'voice-redo-linh-retakes']
rows, qa = [], {}
for name in sources:
    rows += read(P / 'voice_casual' / (name + '.json.results.json'))
    qa.update({q['assetId']: q for q in read(P / 'voice_casual' / (name + '.json.results.json.qa.json'))})
script = {x['assetId']: x for x in read(pathlib.Path('docs/ai/voice-casual-script.json'))
          if x['role'] in voices}
chosen = {}
for r in rows:
    aid = r['job']['source']
    assert r['status'] == 'done' and r['files'] and r['payload']['text'] == script[aid]['tts_text']
    if r['payload']['voice_id'] != voices[r['job']['role']]:
        continue
    assert r['assetId'] in qa
    previous = chosen.get(aid)
    if previous is None or qa[r['assetId']]['wer'] < qa[previous['assetId']]['wer']:
        chosen[aid] = r
assert set(chosen) == set(script) and len(chosen) == 70
selected = [chosen[aid] for aid in sorted(chosen)]
save(D / 'selected-results.json', selected)
save(D / 'selected-qa.json', [qa[r['assetId']] for r in selected])
save(D / 'selection-summary.json', [dict(id=r['job']['source'], taskId=r['taskId'],
    voiceId=r['payload']['voice_id'], selectedAsset=r['assetId'], text=script[r['job']['source']]['text'],
    transcript=qa[r['assetId']]['transcript'], wer=qa[r['assetId']]['wer']) for r in selected])
print('Selected 70 clips from the two expected voice IDs; each text and task verified')
