# NX16 — durable usage journal (2026-11-08)

BASE của hộp: `f8f45c49eb3f17913570eb719bedc7d9d827110f` (root snapshot noibo; SHA dispatch trong đề là `cb226077e55c5bffcbf6931bd55fbacf8d1c63ab`, không thay BASE đã lưu). Primer đã đọc trước khi khám phá mã. Node `v24.21.0`, Linux CPU, fake streaming events và tệp tạm; không gọi model, trình duyệt, billing hay mạng. APPROACH_NXC cho phép hoàn tất tới commit.

Candidate được nhận diện bằng commit chứa báo cáo này và SHA-256 của ba tệp mã/test trong `/work/evidence/nx16/candidate_manifest.json`; BASE ghi độc lập ở `BASE` và `base_contracts.json`. Không tự đo lại AUDIT1 C10: con số 34/352, gồm 29 failed, chỉ là lịch sử trong đề.

## Thay đổi và hợp đồng dữ liệu

`oa_codex.mjs` tạo độc quyền `<out>.usage.jsonl` (`ax`, mode 0600), append/fsync start trước khi spawn hoặc mở raw log. Mỗi usage được chấp nhận được append đồng bộ và fsync trước khi stdout handler trả về; raw `<out>.jsonl` vẫn giữ byte sự kiện như trước, không dùng làm bằng chứng bền vững. Parser giữ object usage mới nhất theo thứ tự ưu tiên legacy; sidecar phân tích cả ba đường envelope độc lập.

Module mới import an toàn, không IO lúc import; `createUsageJournal({path, io?, now?})` và `recoverUsageJournal({path, io?})` chỉ IO khi gọi rõ ràng. Recovery cũng nhận `{bytes}` để kiểm prefix. `snapshot()`/recovery trả `known`, các ledger theo scope, `sessionCounters`, `sessionObservedIncreases`, `complete`, `unknownCauses`, diagnostics/offset riêng. `known` là phần đóng góp đã biết, có thể chỉ là cận dưới; không phải USD hay cam kết hóa đơn chính xác.

| Trường / bản ghi | Hợp đồng `codex-usage/1` |
| --- | --- |
| `schema` | Giá trị đúng `codex-usage/1`, có assertion giá trị |
| `runId` | UUID mới cho mỗi invocation; được ghi trong start và lặp lại ở mọi record; không gom theo tag |
| `attemptId` | `1`: runner này spawn một child; retry/continuation là invocation/journal khác |
| `outId` | SHA-256 của đường sidecar đã resolve; không chép đường host vào journal |
| `identity` | Hash SHA-256 có phân biệt kiểu của ID thực có ở thread/session/turn/request/event; input tối đa 512 byte; không tạo request ID từ chunk |
| `identity` record | `thread.started` lưu fingerprint thread để parser/recovery có cùng context; không suy ra turn/request thiếu |
| `usage` record | source cố định, counter semantics, normalization rule, scope, các số đã quan sát và issue codes |
| `terminal` | completed/failed/aborted/unknown, child code và usageState observed/unknown; thiếu terminal được recovery gọi incomplete |
| `diagnostic` | Mã cố định; không chứa prompt, answer, raw event, env, credential hoặc stderr |

## Bảng normalization

Chỉ scope có ID thực mới góp số; mọi ID đều được fingerprint trước khi lưu.

| Envelope / bằng chứng đi kèm | Semantics được lưu | Cách góp số |
| --- | --- | --- |
| `j.usage` hoặc `j.payload.usage`, `type=turn.completed` và turn ID | cumulative, turn_total | Maximum từng counter trong turn; snapshot bằng nhau không cộng; turn khác góp riêng |
| Hai đường trên, `type=request.completed` và request ID | cumulative, request_total | Tương tự, trong request thực; request khác góp riêng |
| Hai đường trên có `usage_semantics=cumulative` | cumulative, explicit_cumulative | request scope ưu tiên nếu có request ID, sau đó turn scope; thiếu scope thì unresolved |
| `j.msg.info.total_token_usage` | cumulative, session_total | Giữ maximum session counter theo thread/session thực, tuyệt đối không cộng các snapshot |
| Hai đường usage có `usage_semantics=delta` hoặc `type=usage.delta` | delta, explicit_delta | Cần cả turn/request scope và event ID ổn định; dedup ID trong run/attempt/scope |
| Usage khác / metadata xung đột / scope thiếu | unknown hoặc cumulative/delta với issue rõ | Lưu các counter an toàn và provenance; không đoán nghĩa để góp số |

`total_token_usage` có thể chứa baseline của invocation trước. `sessionCounters` giữ maximum đã thấy; `sessionObservedIncreases` chỉ giữ phần tăng trên quan sát đầu tiên của từng counter trong invocation này. Baseline luôn có `session_baseline_unknown`; không đổi snapshot đầu thành chi phí invocation hoặc số 0 chính xác. Thread/session trong `msg` và `msg.info`, cũng như metadata ở outer/payload, đều được kiểm xung đột.

Counter được nhận: input_tokens, output_tokens, total_tokens, cached_input_tokens, cache_read_input_tokens, cache_creation_input_tokens, reasoning_output_tokens, reasoning_tokens, prompt_tokens, completion_tokens; các trường nested input_tokens_details.cached_tokens, output_tokens_details.reasoning_tokens, prompt_tokens_details.cached_tokens, completion_tokens_details.reasoning_tokens được lưu bằng tên đường dẫn. Chỉ nhận number hữu hạn, không âm, không vượt MAX_SAFE_INTEGER; không ép string, không tạo alias, tổng, cache/reasoning hoặc USD chưa được quan sát. Trường khác bị loại; số không hợp lệ có diagnostic.

Replay event ID giống hệt bị bỏ khỏi phép cộng; cùng ID khác counters/semantics có `conflicting_event_id`, giữ phần biết trước và completeness=false. Snapshot giảm có `counter_decrease`, giữ high-water; chỉ ID scope mới cho phép bắt đầu counter khác. Bổ sung parent identity không âm thầm tạo scope thứ hai; `ambiguous_scope_identity` giữ unresolved. Cumulative và delta trong cùng scope có thể trùng, nên giữ ledger riêng, dùng maximum làm cận dưới và đánh dấu mixed_counter_semantics.

Turn/request/session views có thể chồng nhau: giữ `knownByKind`/`scopes` riêng, không cộng ngang các loại. `known` lấy maximum từng trường của phần turn/request và mức tăng session đã quan sát; `overlapping_scope_kinds` buộc completeness=false. Không có usage trả `known={}`, usage_missing; một unknown envelope vẫn có raw numeric counters trong usage record và nguyên nhân unknown. Chỉ zero đã quan sát rõ mới được trả 0. Coverage counter thiếu giữa các scope có `counter_coverage_incomplete`. `complete` chỉ nói về counters đã quan sát trong protocol này, không xác minh billing hay các usage event upstream chưa từng gửi.

## Durability, recovery và giới hạn

- Start, usage, identity/diagnostic và terminal dùng appendFileSync + fsyncSync trên cùng descriptor. Lỗi persistent được latch; parser catch chỉ bắt JSON parsing, không nuốt lỗi journal. Runner dừng cây, giữ latest legacy usage/last, xuất ok:false qua code/stderrTail có sẵn. Terminal/finish gọi lại không tạo dòng trùng.
- Collision cùng out bị từ chối trước spawn, không mở/truncate raw log và không merge/ghi đè sidecar. Invocation khác dù cùng tag có runId riêng. Runner không tự nối lại sidecar cũ.
- Recovery đọc tuần tự, UTF-8 strict, chỉ prefix newline-delimited hợp lệ. Tail thiếu newline được bỏ với byte offset; corruption ở giữa, sequence/schema/run conflict hoặc record sau terminal làm ok:false, giữ phần đã biết trước lỗi, không nhảy qua dòng hỏng.
- Exact record replay và terminal giống nhau idempotent. Trước append phục hồi phải gọi rõ `resume:true, expectedRunId:<ID đã xác minh>`; terminal đã có thì từ chối. Tail thiếu cần `repairIncompleteTail:true` để truncate đúng validBytes rồi fsync; interior corruption luôn từ chối. Đây là thao tác một writer trên journal đã ngừng, không phải cơ chế khóa writer đồng thời.
- Sidecar line tối đa 16 KiB; file tối đa 64 MiB; tối đa 65.536 unique records và 4.096 scopes; đọc theo khối 16 KiB. Parser stdout giới hạn 1 MiB/record, StringDecoder xử lý UTF-8 chia chunk; oversized/invalid/incomplete được diagnostic, các usage trước vẫn còn. Final JSON hoàn chỉnh thiếu newline được drain tại stdout end/close hoặc fallback 10 giây sau exit khi ống bị giữ.
- fsync là ranh giới acknowledgement của protocol, không chứng minh ổ đĩa/controller hoặc directory entry chịu được mất điện trên mọi filesystem. Không khẳng định byte chưa fsync là bền vững; test phân biệt pending raw/volatile writes với prefix đã ack. Linux local disk và fake disk được kiểm; smoke Windows trên host còn là tùy chọn.
- Nếu cả legacy spend append cũng lỗi đĩa, runner vẫn xuất đúng một result ok:false và không retry append. Không thể hứa tạo một dòng trên filesystem từ chối ghi; usage đã ack trong sidecar vẫn truy hồi được.

## Bằng chứng kiểm thử

Thư mục `/work/evidence/nx16/` chứa số đo, TAP/log và tự kiểm; không commit event/spend thật hoặc fixture có dữ liệu riêng.

| Kiểm tra | Kết quả / bằng chứng |
| --- | --- |
| BASE red trước sửa | `base_red.tap`/`base_red.json`: 1 test thật, assertion actual=0 expected=1 ở durable usage acknowledgement; không import/tool/credential error |
| Overlay test cuối lên BASE | `base_red_final.tap`/JSON: chỉ overlay tệp test mới, runner BASE giữ nguyên toàn bộ accounting/parser; cùng assertion red; NODE_TEST_CONTEXT bị xóa |
| Ca tên bắt buộc | `NX16 usage survives missing child close`: inspect prefix ngay sau emit, chưa close/finish/tick/flush/finalizer; prefix đủ counters/provenance và recovery incomplete |
| Lệnh owned bắt buộc | `timeout 180s node --test --test-concurrency=1 tests/ai/nx16_usage_journal.test.mjs`: 21 pass, 0 fail/skip/TODO; `owned_green_exact.log` |
| Replay/normalization/recovery | Cả ba envelope, nhiều turns/requests, session continuation, unknown/zero, equal/increase/decrease/reset, repeated/conflicting IDs, metadata conflict, UTF-8 chia byte, final record thiếu newline, corrupt/torn prefix, explicit repair; `owned_green.tap` |
| Lỗi IO qua parser thật | Append/fsync, persistent start/terminal, same-path collision và lỗi legacy spend; giữ latest usage/last, không ok:true sai; owned TAP |
| Mutation append disabled | Một nested test thật, exit=1, assertion red ở ca crash |
| Mutation fsync disabled | Một nested test thật, exit=1, assertion red ở ca crash |
| Mutation cộng cumulative hai lần | Một nested test thật, exit=1, assertion red ở ca cumulative replay; không lỗi import/syntax |
| Import safety | Module evaluate với fs Proxy cấm IO; exports và ba constants được assert giá trị |
| Legacy | Một stdout JSON và một spend row/finish khi storage ghi được; key sets và latest usage/null giữ nguyên; success/failure/abort/exit-no-close/idempotent finish đều kiểm |

Mỗi mutation chỉ chạy trong temp tree; nested node --test xóa NODE_TEST_CONTEXT, assert `# tests 1` và `# fail 1`, có timeout 25 giây. Không dùng paid child. Real-disk test chỉ tạo thư mục tạm và xóa sau kiểm; byte-wise reads kiểm boundary/UTF-8 và read-error giữ prefix.

Selector đã preview --json trước --run: `test_select_preview.json`, selected=18/1203, full=no. Lượt đầu `timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run` kết thúc `TEST_SELECT pass=169 fail=1 files=18 ms=204147 skip=14` (exit 1). Duy nhất E10 every pinned Git, host or box input declares its environment contract. BASE re-run 3 test, cùng 1 failure và cùng 12 đường input chưa gate (`base_e10.tap`, `base_inherited_checks.json`); không sửa test ngoài scope. 14 skip thuộc test kế thừa thiếu input/môi trường; owned test 0 skip. Preview cuối tiếp tục chọn 18/1203, full=no; lượt cuối kết thúc `TEST_SELECT pass=171 fail=1 files=18 ms=221772 skip=14` (exit 1), cùng E10 kế thừa (`test_select_run_final.log`). Sau đó siết validation identity/schema khi đọc corruption, rerun toàn bộ 21 owned test; accept_check sau commit tiếp tục kiểm bản cuối, log ở evidence.

## REQUIRES / Provides / scope

Các REQUIRES được kiểm trên saved BASE trước sửa, không giữ lại parser cũ chỉ để khớp regex. `base_contracts.json` ghi source match + line + BASE cho cả năm:

| BASE REQUIRES | Source assertion / hành vi candidate |
| --- | --- |
| raw createWriteStream anchor | PASS; raw byte preservation case PASS |
| ba đường fallback usage | PASS; real parser normalizes all envelopes và latest legacy object cases PASS |
| codex_spend append anchor | PASS; legacy key/count cases PASS |
| stdout JSON anchor | PASS; success/failure/exit/zero key-count cases PASS |
| ds_min guardText export | PASS; không sửa ds_min; runner guard/cwd test PASS |

| Candidate Provides regex | Source assertion / behavior test |
| --- | --- |
| `export function createUsageJournal\(` | PASS; source match lưu ở candidate_contracts.json; `NX16 usage survives missing child close`, append/fsync/collision/mutations PASS |
| `export function recoverUsageJournal\(` | PASS; source match lưu ở candidate_contracts.json; recovery valid-prefix/corruption/repair/idempotence cases PASS |

`USAGE_SCHEMA='codex-usage/1'`, MAX_JOURNAL_LINE_BYTES=16384 và MAX_JOURNAL_BYTES=67108864 có source/value assertions trong owned test và candidate_contracts.json. Hành vi cwd authorization, guardText, env stripping, CODEX flags, taskkill, timeout 180 phút, done fallback 2 phút, exit fallback 10 giây và scheduled exit 3 giây được giữ; có regression test tương ứng.

Scope đúng bốn tệp: oa_codex.mjs, module mới, test mới, báo cáo này. Review kiểm cả diff so BASE, staged, unstaged và untracked; diff --check/--stat lưu trong evidence. Không sửa KNOWLEDGE.md, retry/deadline/NX15, OPS2/W/costwatch/modelwatch/advreview, CI/packages/config, logs thật, game/assets/Activities/chess Board v1/fishing-kite. Dependency proposal vẫn `[]`. World/render không đổi nên diag/tour/Chromium không áp dụng.

`timeout 120s node tools/ci_brand_grep.mjs --json` exit 1 vì 2 hits đã tồn tại ở BASE, 0 stale; BASE và candidate giống hệt (`base_brand_scan.json`, `brand_scan.json`). Changed-file brandHits kiểm cả bốn tệp so BASE: zero new hits (`changed_brands.json`). Self-review acceptance 1–4 có từng PASS/FAIL, command/exit/evidence ở `/work/evidence/nx16/self_review.md`.

## Hành động host an toàn

Integrator có thể chạy owned test trên Windows bằng fake child/IO và thư mục tạm để xác minh fsync/open-exclusive của host; không gọi Codex/model trả phí để thử journal. Recovery read-only dùng `recoverUsageJournal({path:<sidecar đã chọn>})`, xem known cùng complete/unknownCauses/sessionCounters; chỉ repair tail khi đã xác minh runId, boundary và không còn writer. Không dùng session counter hoặc usage legacy làm USD hay wallet reconciliation. Noibo CI xử lý full suite sau merge.

## Ghi chú sẵn để append KNOWLEDGE.md tại EOF

```markdown
## NX16 (2026-11-08)

- oa_codex ghi sidecar độc quyền <out>.usage.jsonl, schema codex-usage/1; start trước spawn, usage append+fsync trước khi parser handler trả về. Raw events và latest-object usage/spend/stdout legacy giữ nghĩa cũ.
- tools/ai/codex_usage_journal.mjs import an toàn; recovery đọc valid prefix, có known và completeness/unknownCauses riêng. Cumulative theo scope, delta cần event identity; session snapshot giữ riêng và baseline invocation trước luôn unknown, không đổi thành spend/USD.
- Corrupt interior từ chối; tail thiếu newline chỉ repair/truncate đúng boundary khi gọi rõ resume + expectedRunId + repairIncompleteTail. Run/attempt/actual provider ID fingerprints chống replay/collision; continuation không gom theo tag.
- NX16 fake parser/IO, local disk và mutation tests trong tests/ai/nx16_usage_journal.test.mjs; báo cáo docs/NX16_REPORT.md, evidence /work/evidence/nx16/. Không gọi model/billing hay đổi retry/W/game. Integrator chỉ append ghi chú này ở EOF trong merge commit.
```

STATUS: GO
