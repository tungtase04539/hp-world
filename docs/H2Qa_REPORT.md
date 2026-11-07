# H2Qa — công cụ QA giọng nói, retake giới hạn và nghe riêng tư

Ngày: 07/11/2026. Base single-root `4e4b3e404cacb7e87a10f3a15b8b8cfc66b1cc01`. Commit triển khai cuối trước báo cáo: `133b7fd3676ef1e1e0d4e6f3172b4b5512a53398`; commit hoàn tất báo cáo/KNOWLEDGE được ghi cùng HEAD cuối trong `/work/evidence/h2qa/final-state.json`.

Đã triển khai 16 Provides và kiểm 5 Requires. Hộp không gọi recognizer/provider thật, không tạo âm thanh sản xuất, không đọc budget/key thật, không tích hợp asset hay phát hành. Trạng thái nghiệm thu là PARTIAL: detector cắt đuôi còn miss và fresh consensus phải chạy ở H2Qb; census toàn repo có một test lỗi sẵn trên base.

## Inputs và corpus

Đã đọc primer trước, CLAUDE và các đoạn KNOWLEDGE được yêu cầu. `timeout 60s sha256sum -c SHA256SUMS` trong input directory đạt; `attachment-final-sha.log` giữ kết quả từng tệp. Không sửa attachment/SHA256SUMS. `released-identities.json` đối chiếu đủ150 blob với manifest hiện tại:150 khớp. SOURCE ghim storage `2a4e1d3905dfa22c0ab415e413c5ffbee2bf737e`; E11 hiện ghim `c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea`, manifest SHA `f1a0ce9f7129f2cd45122954cf8bf01632ad846ff8a95e27162e10010ceb4afb`. Khác storage/manifest là thay đổi dự kiến; blob SHA của từng entry là identity.

Tám export interim được đọc theo file: NPC920/920/920/940, story820, side1400, tasks240, Sổ48. Tổng6208 lineId duy nhất,289991 VI code points,9 roles,10 emotions,0 nl_intentional. Dry builder giữ nguyên VI/EN, từ chối duplicate dù hai bản bằng nhau. IDs dùng UTF-8 hex có inverse, không dựa vào regex nội dung ID. Self-score/idempotence/mutation evidence trong `dry/dry-evidence.json` và `dry/self-score.jsonl`.

|Role|Lines|
|---|---:|
|m_elder|1298|
|f_adult|1033|
|f_middle|873|
|m_young|745|
|m_middle|660|
|f_young|632|
|m_adult|595|
|f_elder|283|
|f_teen|89|

Structural openings hiện76: first scene của6 chapter-0 origins rồi chapter1, gồm voiced origin variants/choice replies theo file order; không lấy labels/notes/steps. Runtime không ép future inventory về6208/76.

## Calibration

150 approved negatives,0 signal-HARD. Reference calibration-only là median integrated loudness `-16.121355358115096` LUFS; không phải target owner và không ghi giá trị này vào thresholds. Baseline chars/active-second frozen theo index.role: V13(30),V14(40),V07/V08/V05/V06(mỗi20); production dùng voice_id và targetLufs do H2 cung cấp. Không có estSec/mastering/voice_id của H2 cho calibration; các trạng thái thiếu được giữ rõ.

Có2250 positive variants (15 lớp ×150); detector chỉ nhận PCM/metadata có thể có trong production, không nhận nhãn corruption/counterpart/oracle. Ma trận và exact misses ở `calibration/matrix.jsonl.gz` và `calibration/summary.json`.

|Variant|Intended reason|Detected/total|Evidence|
|---|---|---:|---|
|tail_cut_25|abrupt_end|128/150|PCM/WAV|
|tail_cut_40|abrupt_end|126/150|PCM/WAV|
|head_cut_20|text_head_deletion|150/150|Injected text fixture|
|leading_silence|leading_silence|150/150|PCM/WAV|
|trailing_silence|trailing_silence|150/150|PCM/WAV|
|internal_silence|internal_pause|150/150|PCM/WAV|
|clamp_plus12|clipped_run|150/150|PCM/WAV|
|quiet_minus20|loudness|150/150|PCM/WAV|
|all_zero|near_silent|150/150|PCM/WAV|
|swapped|text_mixup|150/150|Injected text fixture|
|appended|text_extra_speech|150/150|Injected text fixture|
|identical_pcm|identical_pcm|150/150|PCM/WAV|
|clicks|crackle|150/150|PCM/WAV|
|noise_bed|pause_noise|150/150|PCM/WAV|
|truncated_wav|decode_failure|150/150|PCM/WAV|

Cắt đuôi25% miss22/150, cắt40% miss24/150; không dùng một cờ khác để tính đạt intended reason abrupt_end. `end-detector-grid.json` giữ grid toàn cục: lựa chọn zero false-HARD tốt nhất trong grid phát hiện254/300 tail cuts. Hạ amplitude đến0.002 làm10 negatives bị cờ ở ratio−28dB; không dùng ngoại lệ ID để sửa số. Đây là giới hạn của detector hiện tại, chưa chứng minh mọi thuật toán khác đều bất khả thi.

Crackle phát hiện150/150 positives nhưng9/150 approved negatives cũng có candidate flag; vì vậy luôn SOFT trong bản này. Noise-bed phát hiện150/150,0 candidate false positive; vẫn giữ SOFT để H2Qb kiểm lại codecs/mastering thực trước bất kỳ promotion nào. F0 là optional SOFT và chưa đo trong pipeline hiện tại. True peak dùng4x Hann-windowed sinc, radius12, zero extension; có intersample/short-clip tests, không gọi sample peak là true peak và không coi estimator là meter chứng nhận.

Historical selected PRE-MASTER transcripts:48/150 SOFT (32%). Chỉ dùng phân tích SOFT rate, không dùng timestamps release hay giả kết quả model thứ hai. Selected80casual+70redo,70casual superseded vẫn là history. **fresh consensus deferred to H2Qb**. Các lớp text mix-up/extra/head trong bảng là transcript fixtures được inject rõ ràng; không chứng minh ASR thật trên audio bị sửa.

## API, CLI và bảo toàn trạng thái

`docs/v2/VOICE_QA.md` mô tả hp.v2.voice_qa_run/1, producer/master callable, final marker do orchestrator ghi, settings mapping, normalization/denominators, safe paths, scope và handoff. Cả hai JSON Schema đều ở tools/voice_qa, không tải từ mạng. `contracts` kiểm source regex đúng chính tả và runtime cho13functions+2schema IDs+run guide; Requires giữ nguyên5 exports.

CLI đủ: contracts, dry-run, preflight, benchmark, calibrate(attachment và host --with-stt), host-run, owner-round, audit-run, verify-page, brand-check. Host chỉ nhận generated+G13-final+DEPS_OK+hash-pinned cast/master/model/client. Master adapter probe/call, ffmpeg decode và worker subprocess đều có giới hạn; stdout worker JSONL, stderr logs; Python stub tests chạy worker thật với package giả, không model. Parent kill/wait trước nhả gpulock, CPU medium Idle/2 threads; GPU ngoại lệ secondary phải có benchmark hash. Journal/cache keys pin audio/model/settings; thay threshold/master/script không tái dùng verdict cũ.

Retake dùng take2/3 trọn đời qua mọi snapshot/client task/reservation/intent, kể cả thất bại/ambiguous. Intent durable trước create, deterministic assetId, không POST lại slot đã dùng. Terminal failed có cost biết rõ được ghi lịch sử và chỉ tiến tới slot còn lại; ambiguous cần client recovery. Payload deep-equal take1, chỉ bỏ exact bracketed tag có proof; không đổi VI/EN/voice/settings/seed. Ưu tiên openings/story/side/tasks/NPC/Sổ; hết headroom dừng đúng vị trí, kể cả owner requests. Mỗi paid create đọc lại client state và một mutex generation bảo vệ admission. Shared scope write-once; lost journal/scope/changed margin fail closed. Billed+remaining reservations+unacknowledged intents được join/dedupe, không trừ hai lần khi task đã giảm reservation. Client source/clamp/default100000 giữ nguyên; không suy Q6 thành runtime cap. Paid STT diagnostic mặc định OFF, chỉ explicit orchestrator, có measured hash-joined price/duration, chung margin, không third-vote rule.

H2-owned manifest/take1/h2q-run.json được hash-protect. Output chỉ qa/**, listen/**, retakes/<safeId>/take2 hoặc3/**, kể cả audit. Frozen snapshot/listen/handoff không overwrite; partial cuối vẫn có report API. Không có audio/asset/ledger/client changes trong Git.

Sample random100 là constrained stratified source largest remainder + feasible role coverage, Mulberry32 v1; khác openings và chỉ final PASS. Không đủ quota/role/codec tạo PARTIAL. Seed=SHA256 exact snapshot bytes; sampleSha=SHA256 exact sample.json bytes, chỉ nhúng HTML/export. Trang nội bộ file/LAN có inline code/data, hai audio codecs local, CSP/referrer/robots, không network APIs/external URLs, không autoplay. Public allowlist giữ nguyên VI/EN; unsafe note/script làm fail, không redact. Inline metadata, notes, HTML attributes/CSS/src đều được kiểm; playable hashes ràng buộc sampled take.

Owner import cấu trúc/hash trước action, partial exports merge/idempotent, conflict một dòng không chặn dòng khác. Đạt lock take+hashes; bỏ là text-problem bền vững. Original random100 outcomes không bị re-listen ghi lại. Thống kê riêng rejection(thu lại+bỏ)/retake-only(thu lại), denominator explicit n, Wilson95 z=1.959963984540054; n<100 incomplete, n0 không interval. Retake PASS mới vẫn chờ fresh hash-bound listening export/marker. Bulk button chỉ nhận NEW take ended, không tự đạt cho unplayed/old/same rejected take.

## Kiểm chứng offline

Node v24.21.0; Python3.11.2. Test mới không cần attachment/ffmpeg/model/browser; host E2E dùng fake adapters, riêng real Python worker protocol dùng stub package. Không đo performance game/GPU trong hộp. World/render không đổi nên diag/tour không áp dụng.

|Command|Result|Evidence|
|---|---|---|
|`timeout 120s node tools/voice_qa/cli.mjs contracts`|PASS, 16 provides/5 requires|contracts-verified.json|
|`timeout 600s node --test --test-concurrency=1 "tests/voice_qa/*.test.mjs"`|PASS, 196/196, 0 fail, 0 skip|suite-verified.log; suite-final-v2.log|
|Base worktree + ONLY tests/fixtures, exact glob above|EXPECTED RED: missing new modules; no H2Qa census additions|red-on-base-verified.log|
|`timeout 30s git add -- tests/voice_qa` rồi census unchanged|PARTIAL: 2/3 census tests pass; 10 pre-existing offenders|census-final-stage.log; census-base.log|
|`timeout 600s node tools/voice_qa/cli.mjs dry-run --repo . --out /work/evidence/h2qa/dry`|PASS, 6208/6208 self-score and 76 openings|dry-verified.log; dry/dry-evidence.json|
|`timeout 900s node tools/voice_qa/cli.mjs calibrate --inputs /work/attach/H2Qa-in --out /work/evidence/h2qa/calibration`|PARTIAL, honest exit 2: tail misses|calibration-verified.log; calibration/summary.json|
|`timeout 180s node tools/voice_qa/cli.mjs verify-page --page /work/evidence/h2qa/dry/listen --takes /work/evidence/h2qa/dry/takes.json --synthetic`|PASS, 3 synthetic rows and page contract|verify-page-verified.json|
|`timeout 300s node --test --test-concurrency=1 "tests/ai/ai33.test.mjs"`|PASS, 38 offline cases, 0 skip|ai33-final-v2.log|
|`timeout 120s node tools/voice_qa/cli.mjs brand-check --base "$BASE" --out /work/evidence/h2qa/brands.json`|PARTIAL: 92 historical KNOWLEDGE hits; no new H2Qa-file hits|brand-check-verified.log; brands.json|

Census baseline offenders: e3c1_contract, e3c1_strips, gfx_street_data, v2/g15d_transit, g2d_host, g4b_data, g5a_data, g5b_integration, g5d_acceptance, g7_rules. Không sửa chúng ngoài allowlist. Host regression gate vẫn fail closed nếu các lỗi này còn ở host.

Brand command trả exit 1 vì quét cả KNOWLEDGE đã thay đổi: 92 hit đều ở các dòng lịch sử giữ nguyên byte so với base, không nằm trong mục H2Qa mới. `brands-manual-review.json` giữ từng hit/context/line và kết quả đối chiếu; không thêm exemption hay sửa luật. Tất cả tệp H2Qa mới, phần KNOWLEDGE append và trang nghe synthetic có 0 hit. Vì stock scan vẫn nonzero, kết quả thô được giữ PARTIAL thay vì ghi sạch toàn repo.

## Ngưỡng kỹ thuật và điều kiện host

Version `h2qa-engineering-2`, SHA256 bytes `ea2e2126b7f8f312d947894e1b13dd79292e49d0be7f7cf386d556b9cf9831bf`; SHA256 JSON canonical `5883958f778c4b533e5c669f170a589bb8f9584532c43c3bba2cca5bff446e4e` dùng cho calibration/report/journal. Tất cả giá trị dưới đây là engineering/client guard values, không phải owner approvals; owner invariants riêng: random100, tối đa2retakes,3STT/8tasks. Rationale/units/provenance nằm trong thresholds.json.

|Field|Value|
|---|---|
|normalization.integerMax|`"999999999999999999"`|
|normalization.alignmentMaxCells|`4000000`|
|text.maxWer|`0`|
|text.noSpeechProb|`0.6`|
|text.hallucinationRms|`1e-05`|
|signal.frameMs|`10`|
|signal.activeDb|`-48`|
|signal.silentRms|`1e-05`|
|signal.minActiveSec|`0.25`|
|signal.clipAmplitude|`0.999`|
|signal.clipRunSamples|`3`|
|signal.truePeakDbtp|`-1`|
|signal.oversample|`4`|
|signal.sincRadius|`12`|
|signal.endWindowMs|`20`|
|signal.endRelativeDb|`-28`|
|signal.endAmplitude|`0.01`|
|signal.leadingSilenceSec|`1.2`|
|signal.trailingSilenceSec|`1.2`|
|signal.internalPauseSec|`1.2`|
|signal.durationLowRatio|`0.45`|
|signal.durationHighRatio|`1.8`|
|signal.rateMinSupport|`8`|
|signal.rateMadScale|`1.4826`|
|signal.rateMadMultiples|`5`|
|signal.rateMinRelativeWidth|`0.45`|
|signal.lufsTolerance|`4`|
|signal.clickJump|`0.25`|
|signal.clickRelative|`4`|
|signal.clickClusterMs|`4`|
|signal.clickClusters|`2`|
|signal.noisePauseDb|`-39`|
|signal.noiseRelativeDb|`-6`|
|signal.noiseMinPauseSec|`0.05`|
|signal.noiseFlatnessMin|`0.35`|
|signal.crackleHard|`false`|
|signal.noiseHard|`false`|
|signal.f0RelativeRatio|`2.5`|
|signal.noiseLowQuantile|`0.15`|
|runtime.startupMs|`180000`|
|runtime.requestMs|`300000`|
|runtime.decodeMs|`120000`|
|runtime.masterMs|`300000`|
|runtime.maxWorkerLineBytes|`4194304`|
|runtime.mutexPollMs|`100`|
|runtime.subprocessMs|`600000`|
|runtime.reserveMinutes|`15`|
|runtime.benchmarkSafetyFactor|`1.8`|
|runtime.maxChunkMinutes|`20`|
|pricing.ttsPerCodePoint|`1.11`|
|pricing.roundingCredits|`1`|
|pricing.reservationPerCodePoint|`4`|
|pricing.reservationFixed|`100`|
|pricing.sttSafetyFactor|`2`|
|pricing.sttClientMinimum|`100`|
|listening.gapSec|`0.35`|
|calibration.seed|`"h2qa-corruptions-v1"`|
|calibration.version|`1`|
|calibration.tailCutFractions|`[0.25, 0.4]`|
|calibration.headCutFraction|`0.2`|
|calibration.silenceSec|`1.5`|
|calibration.clipGainDb|`12`|
|calibration.quietGainDb|`-20`|
|calibration.noiseDb|`-30`|
|calibration.clickAmplitude|`0.9`|
|calibration.clickCount|`8`|
|calibration.truncateBytes|`7`|

Host cần H2 generated manifest đầy đủ take1/raw/OGG/MP3+exact payload+approved cast, callable master module/settings/hash, absolute model/Python/ffmpeg/DLL paths, G13-final record/log khớp script/story bytes, DEPS_OK của job, client source/clamp/explicit budget đã xác minh, fixed sharedMarginId/limitCredits và H2Qb handoff/owner export marker khi chạy c. H2Qa không viết marker, không nâng cap/margin, không cung cấp model hay giá STT mới. Regression wall time và lock waits nằm trong deadline chung,15phút cuối dành đóng child/audit/report. Timed-out stage checkpoint PARTIAL, không tự chạy stage sau.

`self_review.md`, `diff-stat.txt`, `diff-names.txt`, `protected-check.json` và `allowlist.json` trong evidence đối chiếu từng acceptance, protected hashes và scope. Chỉ thêm công cụ/tests/docs được phép cùng một mục KNOWLEDGE ở EOF. Không push/deploy/sub-agent hay package install. Evidence compressed giữ dưới40MB, không giữ toàn bộ corrupted PCM/audio.

STATUS: PARTIAL: tail-cut25% misses22/150, tail-cut40% misses24/150; fresh consensus deferred to H2Qb; census has10 pre-existing offenders outside H2Qa.
