"""Publish review notes and reproducible text/QA snapshots; audio remains outside Git."""
import collections,hashlib,json,pathlib,statistics,re
P=pathlib.Path('C:/Users/Admin/hp-world-work/ai33/pilot');D=P/'voice_casual';R=pathlib.Path(__file__).resolve().parents[2]
def read(p):return json.loads(p.read_text(encoding='utf8'))
def save(p,x):p.write_text(json.dumps(x,ensure_ascii=False,indent=2),encoding='utf8')
script=read(D/'script.json');changes=read(D/'changes.json');report=read(D/'length-postprocess-report.json');qc=read(D/'reel-qc.json');qa=read(D/'selected-qa.json');selected=read(D/'selected-results.json');lengths=read(D/'length-audit.json')
assert len(script)==len(report)==len(qa)==150 and not lengths['errors']
assert collections.Counter(x['group'] for x in script)==dict(traffic=32,greeting=30,hawker=20,weather=20,task=16,tutorial=28,story=4)
assert all(x['text']==x['subtitle_vi'] for x in script)
voices=read(P/'voice_v2_prev/selected-voices.json');assert voices==read(P/'voice_v2/selected-voices.json')
for r in selected:
 x=next(x for x in script if x['assetId']==r['job']['source']);v=voices[x['role']]
 assert r['job']['nl_intentional']==x['nl_intentional']
 assert r['payload']==dict(text=x['tts_text'],voice_id='elevenlabs_'+v['id'],model_id='eleven_v3',language='vi',voice_settings=dict(stability=v['stability'],similarity_boost=.75,style=0))
probes=read(D/'probes.json.results.json.qa.json');assert len(probes)==30 and not any(x['spoken_tags'] for x in probes+qa)
tasks={}
for f in D.glob('*.results.json'):
 for x in read(f):tasks[x['taskId']]=x
budget=read(P.parent/'budget.json')
# Older STT tasks were reconciled during recovery: never charge those to this session.
gross=sum(budget['tasks'][tid] for tid in tasks);assert gross<=12000
assert all(x.get('status')=='done' for x in tasks.values())
assert not [x for x in budget['reservations'].values() if x['assetId'].startswith(('casual','retake_casual'))]
queue=read(D/'final-queue.json');assert queue['observed']==queue['total'] and not queue['active']
for m in report:
 x=next(x for x in script if x['assetId']==m['assetId'])
 assert m['text']==x['text'] and m['nl_intentional']==x['nl_intentional']
 assert len(m['sentence_cues'])==len(x['subtitle_sentences'])
 for ext,v in m['outputs'].items():
  assert hashlib.sha256(pathlib.Path(v['path']).read_bytes()).hexdigest()==v['sha256']
  assert v['truePeakDbtp']<=-1 and -16.66<=v['lufs']<=-15.3
road=[x['outputs']['mp3']['duration'] for x in report if x['group']=='traffic'];assert max(road)<=1.55,road
flags=[x for x in qa if x['wer']>0 or x['spoken_tags']]
secondary=read(D/'secondary-review.json.results.json.qa.json')
assert len(secondary)==8 and all(q['model']=='large-v2' and q['device']=='cpu' for q in secondary)
fullqa=[dict(q,source=r['job']['source'],taskId=r['taskId']) for q,r in zip(qa,selected)];save(D/'full-qa.json',fullqa)
save(P/'voice_v2/selected-qa.json',fullqa);save(P/'voice_v2/postprocess-report.json',report)
old=read(P/'voice_v2_prev/script.json')
prior_ids={r['taskId'] for f in ['plain.json.results.json','tagged.json.results.json'] for r in read(D/f)}
reused=sum(r['taskId'] in prior_ids for r in selected)
summary=dict(changed=len(changes),text_changed=sum(x['before']['text']!=x['after']['text'] for x in changes),reused_prior_draft_audio=reused,gross=gross,cap=12000,tasks=len(tasks),tag_probes=30,tag_literal_detections=0,qa_count=len(qa),qa_exact=len(qa)-len(flags),qa_flags=len(flags),qa_mean_wer=statistics.mean(x['wer'] for x in qa),exclamation_lines_before=sum('!' in x['text'] for x in old),exclamation_lines_after=sum('!' in x['text'] for x in script),groups=dict(collections.Counter(x['group'] for x in script)),reels=qc,word_lengths=lengths['rows'],reaction_duration=dict(min=min(road),median=statistics.median(road),max=max(road),limit=1.55),stt=dict(device='cpu',compute_type='int8',priority='idle',threads=2,model='medium',prompt=None),limitations='STT is not human listening or proof of Hai Phong intonation. Voice settings unchanged; forwarding unverified.')
summary.update(sentence_count=sum(len(x['subtitle_sentences']) for x in script),intentional_nl_lines=sum(bool(x['nl_intentional']) for x in script),tag_counts=dict(collections.Counter(t for x in script for t in x['audio_tags'])))
summary['secondary_review']=dict(model='large-v2',device='cpu',priority='idle',count=len(secondary),exact=sum(q['wer']==0 for q in secondary),purpose='Independent review of the eight highest medium WER flags; primary scores retained.')
save(D/'summary.json',summary)
save(P/'voice_v2/summary.json',summary)
save(P/'voice_v2/production.json',read(D/'length-production.json'))
save(P/'voice_v2/selected-results.json',selected)
def duration(s):return f'{int(s//60):02d}:{s%60:05.2f}'
text=f'''# Nghe NPC đời thường — 24/10/2026

Rà đủ **150 ID**, sửa **{len(changes)} câu** ({summary['text_changed']} đổi lời). Yêu cầu độ dài mới tác động cả nhóm phản xạ/rao/chào/thời tiết; vì vậy số sửa vượt dự kiến 40–70. Bản chọn cuối dùng lại **{reused} bản thu khớp nguyên lời/thẻ/cấu hình** từ lượt dở, chỉ gửi lời sửa chưa có bản thu và các retake có cờ. Giữ nhóm **32/30/20/20/16/28/4**, sáu vai, thông tin và tín hiệu nhập môn. Chưa có người Hải Phòng nghe duyệt.

- [reel_voice_v3.mp3](reel_voice_v3.mp3): đủ 150 ID, **{duration(qc['full']['seconds'])}**.
- [reel_voice_casual_AB.mp3](reel_voice_casual_AB.mp3): 10 cặp **v2 → đời thường**, **{duration(qc['ab']['seconds'])}**, ID 003/007/033/035/038/040/063/083/127/136. Nghỉ 0,55 giây trong cặp, 0,85 giây giữa cặp; gain chung. Không tăng tốc hoặc cắt lời.
- Bộ v2 giữ nguyên tại [voice_v2_prev/LISTEN.md](voice_v2_prev/LISTEN.md), script/6 giọng/300 OGG–MP3 và metadata cũ; hai reel v2 cũ vẫn còn.

## Độ dài theo tình huống

Đếm đơn vị cách nhau bằng khoảng trắng của tiếng Việt (thường là tiếng/âm tiết), không tính dấu câu/thẻ. Mỗi ô là **nhỏ nhất / trung vị / lớn nhất**. Phân loại theo lúc phát, tách chào đi ngang khỏi hội thoại bấm nói chuyện. Đây là đề xuất metadata cho tích hợp; lượt này xuất pilot, không sửa bộ phát thoại trong game.

| Tình huống | Số ID | V2: từ/clip | Mới: từ/clip | Dài nhất/câu mới |
|---|---:|---:|---:|---:|
'''
labels=dict(road_reaction='Phản xạ đường',passing_greeting='Chào đi ngang/lại gần',clicked_conversation='Bấm nói chuyện',street_call='Rao/mời lặp',weather_mutter='Lẩm bẩm thời tiết',task='Giao việc',tutorial='Nhập môn',story='Câu chuyện')
for row in lengths['rows']:
 def trip(x):return f"{x['min']}/{x['median']:g}/{x['max']}"
 text+=f"| {labels[row['situation']]} | {row['count']} | {trip(row['before'])} | {trip(row['after'])} | {row['max_sentence_after']} |\n"
text+=f'''
Kiểm tự động: **0 vi phạm từ**, các câu giao việc/nhập môn/truyện ≤10 từ/câu; hội thoại bấm ≤12 từ/1–2 câu. Phản xạ MP3 sau trim **{min(road):.2f}–{max(road):.2f} giây**, trung vị {statistics.median(road):.2f}, giới hạn kiểm 1,55 giây cho yêu cầu “khoảng 1,5”. Không rút thời lượng bằng tăng tốc. Mỗi tình huống có ≥3 lời khác nhau: va chạm 4, suýt va 9, bị chắn 7, bị còi 3, xe phóng qua 5; thêm 4 câu nhường/tấp lề. `reaction_scenario` và `ideaId`/`variant` mới nhóm đúng các biến thể này; `previousIdeaId`/`previousVariant` giữ dấu vết cặp cũ. Không nối lại phản xạ đã đổi tình huống bằng cặp ID ý tưởng cũ.

Clip có nhiều câu được căn theo timestamp từ STT độc lập, giữ nguyên mẫu âm thanh, chèn thêm lặng nếu cần để có **ngắt ≥0,3 giây**, rồi hậu kỳ. Phụ đề mỗi câu tại `voice_casual/subtitles/*.vi.srt` và `*.en.srt`, sao chép sang `voice_v2/subtitles/`; cue trong report. Không dùng một phụ đề dài cho cả đoạn. [Bảng máy đầy đủ/histogram](voice_casual/length-audit.json).

## Giọng, thẻ và kiểm phát âm

Giữ [sáu giọng/cấu hình đã chốt](voice_v2_prev/selected-voices.json): Khải Lotis/V05, Hiếu Trần/V07 stability gửi 0; Yuna/V06, Mai Hoàng/V08, Eldrin/V13, Chieko/V14 gửi 0,5; similarity_boost 0,75, style 0; `elevenlabs_<id>`, model `eleven_v3`, language vi. Chưa chứng minh ai33 chuyển tiếp voice_settings. Không thay casting.

Đối chiếu [tài liệu ElevenLabs](https://elevenlabs.io/docs/best-practices/prompting) và [audio tags](https://help.elevenlabs.io/hc/en-us/articles/35869142561297-How-do-audio-tags-work-with-Eleven-v3). Dùng lại 30 probe đã có: sáu giọng × `[chuckles]`/`[sighs]`/`[curious]`/`[softly]`/`[warmly]`. Đọc toàn bộ transcript: không thấy tên thẻ tiếng Anh hoặc phần đọc phiên âm tên thẻ. Đây là kiểm máy trên mẫu thử, không bảo đảm mọi tag/take đều đúng sắc thái. Đã kiểm lại trên từng take chọn; không phát hiện thẻ bị đọc ra chữ. Dấu “!” từ {summary['exclamation_lines_before']} còn {summary['exclamation_lines_after']} câu, tập trung cảnh giật mình/cảnh báo. Phần lớn không thẻ; không còn `[excited]`/`[cheerfully]` quảng cáo đều đều.

Faster-Whisper **medium CPU int8, hai luồng, Windows Idle**, không GPU, không initial_prompt, beam 5, không condition_on_previous_text. QA đủ **150/150** bản chọn: **{len(qa)-len(flags)} khớp, {len(flags)} cờ cần nghe**, WER TB **{summary['qa_mean_wer']:.2%}**. Chuẩn hóa NFC/dấu câu, nhá≈nhé, nhể≈nhỉ; N/L chỉ cặp đã đánh dấu; tr≈ch, gi≈d, s≈x; giữ dấu thanh khác. Mỗi câu tối đa một từ N/L, nhập môn/giao việc không pha; chỉ bạn trẻ câu 149 dùng “chill”. Cờ STT không phải kết luận phát âm sai, STT không thay nghe duyệt ngữ điệu Hải Phòng. [QA](voice_casual/selected-qa.json).

Đối chiếu thêm **8 cờ WER nặng nhất bằng large-v2 CPU int8, hai luồng, Idle**, chạy sau medium, không GPU/prompt; {summary['secondary_review']['exact']}/8 khớp theo cùng phép so. Giữ nguyên điểm/cờ medium, không lấy transcript thuận lợi hơn để hạ WER. Cờ còn gồm cách đặt dấu khoẻ/khỏe, chữ số và phiên âm La-tinh ở câu cực ngắn. [Đối chiếu độc lập](voice_casual/secondary-review.json.results.json.qa.json).

Hậu kỳ cùng `postprocess.py`: trim chừa 40 ms, compressor nhẹ, loudnorm hai lượt, 48 kHz mono, Opus 32k + MP3 128k; kiểm decode/true peak/SHA256 đủ 300 tệp. Reel dùng gain chung và limiter đỉnh chung nếu đo sau codec vượt −1 dBTP. Reel đạt {qc['full']['lufs']:.2f}/{qc['ab']['lufs']:.2f} LUFS; peak {qc['full']['truePeakDbtp']:.2f}/{qc['ab']['truePeakDbtp']:.2f} dBTP. [Report](voice_casual/length-postprocess-report.json).

## Credit, phục hồi và tái lập

Gross **{gross:,}/12.000 credit**, **{len(tasks)} task**, tính cả 30 probe, mọi lời nháp dài đã tạo trước khi dừng và mọi take loại; không trừ refund giả định. Phục hồi đúng bốn ID dở 125–128, không tạo trùng. Ba STT lịch sử được đối soát cùng lúc (8+1.016+178 credit), thuộc đợt trước, loại khỏi chi phí casual; vì vậy không dùng chênh `budget.spent` đơn thuần để tính đợt này. Đếm task ID riêng, đối chiếu `budget.tasks` và ledger.

Key chỉ client đọc từ tệp. Admission giữ nguyên: phân trang đủ, tối đa 8 task/3 STT, TTS lô ≤5, không with_transcript, không gửi lại tạo mơ hồ, không xóa để lách queue. Lúc chốt kiểm đủ {queue['total']} task, **0 active**, không còn reservation casual. Ngân sách task riêng tại `voice_casual/session.json`; ledgers ở thư mục ai33 cha. Không push/tích hợp game.

Tái lập từ repo: `voice-casual-prepare.py` → `voice-casual-lengths.py` → `voice-casual-run.mjs length-production.json` + `voice-casual-qa.py` + `voice-casual-master.py`; retake có giới hạn qua `voice-casual-select.py`; `voice-casual-reels.py` → `voice-casual-audit.mjs` → `voice-casual-publish.py`. Kết quả và ID cũ được giữ để tiếp tục idempotent, không chạy lại tạo từ đầu. Dữ liệu nghe/request/audio ở ngoài Git; snapshot lời/QA/bảng độ dài/tổng kết trong `docs/ai/`.

## Trước → sau từng câu đã sửa

| ID / nhóm / vai | Trước (gồm thẻ) | Sau (gồm thẻ) |
|---|---|---|
'''
for c in changes:
 x=c['after'];text+=f"| {x['assetId']} / {x['group']} / {x['role']} | {c['before']['tts_text']} | {x['tts_text']} |\n"
text+='\n## Cờ STT cần nghe\n\n| ID | Lời mong đợi | STT | WER |\n|---|---|---|---:|\n'
for x in flags:text+=f"| {x['assetId']} | {x['text']} | {x['transcript']} | {x['wer']:.1%} |\n"
(P/'LISTEN.md').write_text(text,encoding='utf8')
(P/'voice_v2/LISTEN.md').write_text(text,encoding='utf8')
for name,content in [('voice-casual-script.json',script),('voice-casual-summary.json',summary),('voice-casual-qa.json',fullqa),('voice-casual-lengths.json',lengths),('voice-casual-secondary-qa.json',secondary)]:save(R/'docs/ai'/name,content)
(R/'docs/ai/ENV5_VOICE_CASUAL.md').write_text(re.sub(r'\]\((?!https?://)([^)]+)\)',lambda m:'](C:/Users/Admin/hp-world-work/ai33/pilot/'+m[1]+')',text),encoding='utf8')
print(json.dumps(summary,ensure_ascii=False,indent=2))
