# PHỐI HỢP CLAUDE ⇄ DEEPSEEK — PHƯƠNG PHÁP LÀM VIỆC (rút từ số đo)

Chủ dự án chốt (18–19/10/2026): **Claude Opus ĐIỀU PHỐI, DeepSeek THỰC THI**. Ưu tiên chất lượng và tốc độ, sau đó mới đến chi phí.
Chỉ dùng **DeepSeek-V4.1-Flash** (`deepseek-flash`, `ds_cc --model flash`). KHÔNG dùng `deepseek-v4-pro`.

Tài liệu này là CÁCH LÀM. Năng lực đã kiểm chứng và bài học ngắn nằm ở `docs/ai/SO_TAY_CHUNG.md`. Kiến thức game nằm ở `KNOWLEDGE.md`.
Số liệu gốc: `C:/Users/Admin/hp-world-work/collab/` (bench, `results.md`, `dogfood/`) và `C:/Users/Admin/hp-world-work/deepseek/probe.json`.

---

## 0. Mười quy tắc (đọc cái này nếu không có thời gian đọc phần còn lại)
1. **Sửa lỗi: giao DeepSeek một mình (F1) là mặc định.** 5/6 lỗi thật được sửa đúng, mỗi lỗi $0,01–0,06, DeepSeek chạy 1–10 phút.
2. **Lỗi khó hoặc đã sửa trượt một lần: Opus viết SPEC + KIỂM THỬ CHẤP NHẬN trước** (F4). Lỗi khó nhất trong bộ đo chỉ được sửa khi có spec của Opus.
3. **Không tin test do chính fixer viết.** Ở cả 18/18 lần sửa, test tự viết và suite đều xanh, kể cả 5 lần sửa SAI. Thứ phân biệt đúng/sai là một kiểm thử độc lập do Opus viết.
4. **Không chạy best-of-k cùng một đề (F2).** Tốn gấp 3,2 lần và không cứu được ca nào: khi mô hình hiểu sai nguyên nhân gốc thì cả 3 bản đều sai giống nhau. Muốn đa dạng thì đổi ĐỀ (có spec / không spec), đừng chỉ bốc lại.
5. **Phản biện mã: dùng hội đồng 3 lăng kính chạy song song (`ds_panel`)** để BỔ SUNG cho phản biện của Opus, không thay thế. Hội đồng bắt được 29 % lỗi Opus tìm ra, cộng thêm 19 lỗi thật mà Opus bỏ sót. Độ chính xác 86 %.
6. **Brief của Opus không được thu hẹp phạm vi phản biện.** Khi một người phản biện nhận brief, recall rơi từ 22 % xuống 10 %. Brief chỉ là danh sách soi THÊM (`ds_panel` đã viết sẵn như vậy).
7. **Song song gần như miễn phí**: 16 lời gọi API cùng lúc tốn thời gian như 1 lời gọi (3,1 s so với 3,0 s). Bộ đo đã chạy 12 tiến trình Claude Code + DeepSeek cùng lúc mà không lỗi.
8. **Giới hạn phạm vi và số lượt.** Việc "rà cả repo" sẽ tiêu hết lượt. Mỗi việc phải nêu tệp hoặc vùng cụ thể, kèm cách tự kiểm. Đặt max-turns 120 cho việc sửa, 150 cho phản biện. Một lần chạy không có JSON cuối được 0 điểm.
9. **Opus chỉ đọc kết quả ngắn và kiểm bằng máy**: một dòng JSON, test, diff. Không đọc lại toàn bộ những gì DeepSeek đã đọc.
10. **Không bao giờ gửi bí mật hay dữ liệu người chơi.** Lá chắn (`ds_min.guardText` và deny của `ds_cc`) chặn những thứ này. Nếu lá chắn báo, KHÔNG được lách.

---

## 1. Số đo nền (DeepSeek-V4.1-Flash, giờ thấp điểm, 18/10/2026)

### 1.1 Đặc tính API (`tools/ai/ds_probe.mjs` → `probe.json`)
| Đo | Kết quả | Hệ quả |
|---|---|---|
| Tốc độ ra, không suy luận | 282 token/s; 1.870 token trong 6,6 s; $0,0011 | Dùng cho trích xuất, phân loại, nội dung ngắn |
| Tốc độ ra, có suy luận | 282 token/s, nhưng 12.174/14.293 token là suy luận nên mất 50,7 s; $0,0086 | Suy luận làm chậm khoảng 7,7 lần cho cùng một đầu ra. Chỉ bật khi việc cần suy nghĩ |
| 16 lời gọi song song | 3,1 s, so với 2,95 s cho 1 lời gọi | Chia việc ra song song không tốn thêm thời gian |
| Cache (lặp lại tiền tố 82 nghìn token) | Lần 2: $0,00046, rẻ hơn 27 lần so với lần 1 ($0,0124) | Đặt phần chung (sổ tay, tài liệu) ở ĐẦU đề. Claude Code tự hưởng cache: 95–98 % token vào là cache hit |
| Pro (chỉ để tham khảo, KHÔNG dùng) | 112 token/s, $0,036 | Chủ dự án đã chọn Flash |

### 1.2 Bộ đo phối hợp (27 lần chạy thật trên 3 đợt mã MP-1/MP-2/MP-2b; `collab/results.md`)
**Sửa lỗi** (6 lỗi thật, có kiểm thử ẩn lấy từ commit sửa thật):

| Giao thức | Đạt kiểm thử ẩn | Tổng USD | DeepSeek wall (trung vị) | Ghi chú |
|---|---|---|---|---|
| F1: DeepSeek một mình + finding | **5/6** | $0,18 | 4,5 phút (1,1–10,4) | Trượt ca KHÓ (net4: lỗi gốc là 1 m dư được cấp lại mỗi giây) |
| F2: best-of-3 cùng đề, chọn bằng test tự viết, suite, diff | 5/6 | $0,57 (×3,2) | 7,8 phút | Không cứu ca nào. Ở net4 cả 3 bản đều sai |
| F3: DeepSeek + spec của Opus | **5/6** | $0,18 | 5,6 phút | Sửa được net4. Trượt so2-phone vì SPEC đặt tên mã lý do mới (`phone_split`), trong khi hợp đồng cần `phone` |
| F1 ∪ F3 | **6/6** | $0,36 | | Hai đề KHÁC nhau bù cho nhau |

Cả 18/18 lần chạy đều có test tự viết xanh và suite không lỗi mới, kể cả những lần sửa sai. Số lượt: 20–58. Mỗi lần có 0–5 lệnh bị từ chối.

**Phản biện** (Opus làm trọng tài, đối chiếu 41 lỗi đã biết; `judgments` trong bộ đo):

| Giao thức | Recall (cả 3 đợt) | Recall, chỉ lỗi mã (35) | Lỗi thật NGOÀI danh sách | Nhiễu | Precision | USD (3 đợt) | Wall |
|---|---|---|---|---|---|---|---|
| R1: 1 người phản biện | 9/41 = 22 % | 26 % | 12 | 1/21 | 95 % | $1,04 | 20–27 phút |
| **R2: hội đồng 3 lăng kính** | **12/41 = 29 %** | **29 %** | **19** | 5/37 | 86 % | $1,19 | 26–28 phút |
| R3: 1 người + brief của Opus | 4/41 = 10 % | 11 % | 4 | 1/8 | 88 % | $0,44 | 17–23 phút |
| Hợp cả ba | 17/41 = 41 % | | | | | | |

- Lỗi về hình ảnh (bố cục điện thoại) và vận hành/tài liệu gần như không bắt được: chỉ 1/5 lỗi hình ảnh. Những lỗi này vẫn là việc của Opus và của ảnh chụp thật.
- Mức nặng ≥ 3 trong MP-1: R1 bắt 3/11, R2 bắt 2/11. DeepSeek chưa đủ để làm cổng an toàn duy nhất.
- Mỗi người phản biện mất 16–28 phút dù việc đơn giản, vì phải đọc nhiều. Hội đồng chạy song song nên wall vẫn như một người.
- mp1 R2: một lăng kính (correctness) hết lượt mà không ra JSON nên mất trắng. Vì vậy `ds_panel` có bước cứu JSON.

### 1.3 Những năng lực đã kiểm chứng trước đó (DS-0, 18/10; chi tiết ở SO_TAY §3)
Hiểu app (tra mã): 30/31 câu đúng, có file:dòng. Câu bẫy: 4/4. Viết test bắt lỗi: giết 4/4 lỗi cài vào. Soát XSS: đúng, và không bị mồi giả lừa. Rà lệch hằng số: đạt khi phạm vi hẹp, TRƯỢT khi rà cả repo.

---

## 2. Bảng quyết định: loại việc → giao thức

| Loại việc | Ai lập kế hoạch | Ai làm | Song song | Suy luận | Hồ sơ / công cụ | Lượt | Kiểm thế nào (rẻ nhất trước) | Số đo |
|---|---|---|---|---|---|---|---|---|
| **Sửa lỗi đã rõ** (finding có file:dòng, mức ≤ 3, trong 1–2 module) | Finding của người phản biện, nguyên văn | DeepSeek (F1) | 1 việc/lỗi; nhiều lỗi thì fan-out mỗi lỗi một bản sao | Bật (ds_cc mặc định effort max) | `ds_bestof --k 1 --finding f.md`, hồ sơ edit | 120 | Dòng JSON → suite → Opus đọc diff (thường < 50 dòng) | 5/6, $0,01–0,06, 1–10 phút |
| **Sửa lỗi khó** (nguyên nhân gốc chưa rõ, nhiều module, netcode hoặc thời gian, đã trượt một lần) | **Opus: SPEC nguyên nhân gốc + cách sửa + HỢP ĐỒNG + kiểm thử chấp nhận** | DeepSeek (F4) | Có thể chạy thêm F1 song song làm ứng viên thứ hai | Bật | `ds_bestof --spec s.md --accept … --accept-file …` | 120 | Kiểm thử chấp nhận của Opus (fixer không thấy) → suite → diff | net4 chỉ đạt khi có spec; dogfood 3/3 công cụ đạt |
| **Mức 4 / an toàn trẻ em / chống gian lận** | Opus: kiểm thử chấp nhận BẮT BUỘC | DeepSeek: F1 và F4 song song (2 đề khác nhau) | 2 | Bật | Hai lần `ds_bestof --k 1` cùng `--accept`, chạy song song | 120 | Chấp nhận → suite → Opus phản biện diff → (nếu có) Chrome hoặc abuse dưới khoá GPU | F1 ∪ F3 = 6/6 |
| **Phản biện một đợt mã** | Opus: tiêu đề, phạm vi, danh sách soi THÊM | DeepSeek: hội đồng 3 lăng kính | 3 (thêm lăng kính riêng nếu cần: perf, tests) | Bật | `ds_panel` (hồ sơ test) | 150 | Opus chấm: mỗi phát hiện mở đúng file:dòng (≤ 30 s mỗi cái), loại nhiễu, rồi giao sửa | 29 % recall + 19 lỗi thật thêm, precision 86 %, $0,4/đợt, 27 phút |
| **Viết test** (module thuần, hằng số, giao thức) | Opus: phạm vi + giá trị kỳ vọng VIẾT TAY | DeepSeek | Mỗi module một việc | Bật | `ds_fanout`, hồ sơ edit | 60–120 | **Cài lỗi**: Opus sửa 3–5 chỗ trong mã, test phải đỏ hết | 44 test, giết 4/4, ~4 phút |
| **Bản đồ mã / hỏi đáp / tra cứu** | Opus: câu hỏi cụ thể, yêu cầu file:dòng | DeepSeek | Mỗi câu hoặc vùng một việc | Bật | `ds_fanout`, hồ sơ read | 30–60 | Lấy mẫu 2–3 file:dòng để mở xem; tin câu trả lời "chưa có" | 30/31, 4/4 bẫy |
| **Rà lệch hằng số / tài liệu** | Opus: nhóm hằng số + tệp | DeepSeek | Mỗi nhóm một việc | Bật | hồ sơ test (để chạy drift test) | 60 | Drift test, grep đối chiếu | Đạt trong 58 s khi phạm vi hẹp; TRƯỢT khi rà cả repo |
| **Nội dung tiếng Việt** (thực đơn, lời thoại, biển hiệu, i18n) | Opus: schema JSON + quy tắc (KHÔNG tên thương hiệu thật) | DeepSeek | 16+ lời gọi song song | **Tắt** | `ds_min.chat({json:true, thinking:false})` | n/a | Script kiểm schema, độ dài, cấm tên thương hiệu → Opus duyệt mẫu | 282 token/s, ~$0,001 mỗi lần |
| **Trích xuất / phân loại hàng loạt** | Opus: schema | DeepSeek | Nhiều | **Tắt** | `ds_min` | n/a | Kiểm schema, lấy mẫu 5 % | như trên |
| **Công cụ nhỏ có spec rõ** (tools/, script) | **Opus: SPEC + test chấp nhận viết TRƯỚC** | DeepSeek | Theo sóng phụ thuộc | Bật | repo nháp trong `hp-world-work/`, hồ sơ edit | 120 | Test chấp nhận → Opus đọc mã | Dogfood §8 |
| Kiến trúc, chốt quyết định, kế hoạch, phản biện đối kháng cuối cùng, chấm điểm | **Opus** | Opus | n/a | n/a | n/a | n/a | n/a | Không giao DeepSeek |
| Ảnh chụp, đo GPU, Chrome | Sonnet hoặc Opus (khoá GPU `tools/qa/gpulock.mjs`) | **Không giao DeepSeek** | n/a | n/a | n/a | n/a | n/a | Quy tắc chủ dự án |

**Khi nào Opus PHẢI viết spec hoặc brief trước:**
- Spec sửa lỗi: khi nguyên nhân gốc nằm ở tương tác nhiều phần (cửa sổ thời gian, đồng hồ, trạng thái), khi một lần sửa trước đã trượt, khi lỗi ở mức 4, hoặc khi kết quả có TÊN quan sát được (mã lý do, dạng JSON trả về, tên hàm export).
  - Spec phải ghi HỢP ĐỒNG bằng test chấp nhận, đừng chỉ viết bằng lời. Bài học so2: spec bằng lời đặt tên `phone_split` mới, trong khi test của hợp đồng thật cần `phone`.
- Brief phản biện: luôn được phép, nhưng CHỈ để soi THÊM. Không bao giờ để thay phạm vi.
- KHÔNG cần spec: lỗi đã có file:dòng và cách sửa trong finding, như các lỗi mức 2–3 ở một hàm.

---

## 3. Công cụ (tools/ai/)
| Tệp | Việc | Dòng lệnh chính |
|---|---|---|
| `ds_cc.mjs` | MỘT lần DeepSeek chạy trong Claude Code. Cấu hình riêng, hồ sơ quyền read/research/test/edit, `--deny` cho từng lần chạy, `--no-lessons` | `node tools/ai/ds_cc.mjs --profile edit --cwd <bản sao> --task-file t.md --model flash` |
| `ds_min.mjs` | Gọi thẳng API (không công cụ): `chat({messages, json, thinking, maxTokens ≥ 96000})`, có lá chắn | `import { chat } from './ds_min.mjs'` |
| `ds_lib.mjs` | Thư viện chung: `runDsCc` (luôn flash), `pool`, `prepWorkdir` (copy hoặc worktree), `extractJson`, `diffStat`, `tapSummary`, `costUsd`… | (thư viện) |
| **`ds_fanout.mjs`** | N việc song song có trần. Việc edit chạy trong bản sao riêng. Trả MỘT JSON (usage, usd, diff, lessons) | `node tools/ai/ds_fanout.mjs --jobs jobs.json --concurrency 6 --json-key summary` |
| **`ds_panel.mjs`** | Hội đồng phản biện nhiều lăng kính → gộp + khử trùng → D1…Dn. Cứu JSON khi một người hết lượt | `node tools/ai/ds_panel.mjs --cwd <bản chụp> --title "MP-3" --scope server/src,js/shared --brief b.md` |
| **`ds_bestof.mjs`** | k fixer → chấm bằng kiểm thử chấp nhận (ẩn với fixer), suite, test tự viết, diff → chọn ứng viên + `selected.patch` | `node tools/ai/ds_bestof.mjs --src <repo> --finding f.md [--spec s.md] --k 1 --accept "node --test _acc/x.test.mjs" --accept-file C:/…/x.test.mjs=_acc/x.test.mjs --suite "node --test --test-concurrency=1 server/test/"` |
| `logbook.mjs` | Hộp chờ duyệt của sổ tay (`inbox`, `add`, `size`) | `node tools/ai/logbook.mjs add --from claude --task X "bài học"` |

Test offline (không mạng, dùng ds_cc giả `tests/ai/fixtures/fake_ds_cc.mjs`): `node --test --test-concurrency=1 "tests/ai/*.test.mjs"` (30 test, ~26 s).

**Nơi làm việc:** bản sao và nhật ký mặc định nằm ở `C:/Users/Admin/hp-world-work/collab/{fanout,panel,bestof}/<thời điểm>/`.
- KHÔNG đặt trong %TEMP%, vì thư mục tạm của phiên từng bị xoá sạch.
- Công cụ không bao giờ xoá thư mục. Khi cần, dọn tay những thư mục mình đã tạo.
- Repo lớn (hp-world có audit/ nặng 1,85 GB): dùng `mode: 'worktree'` + `copyPaths: ['server/node_modules']`. Bản chép là bản thật, không phải junction, nên DeepSeek không đụng được node_modules của checkout chính.

---

## 4. Mẫu đề cho DeepSeek
Nguyên tắc chung cho mọi đề:
- Đặt phần chung, dài và ổn định ở ĐẦU đề để hưởng cache.
- Nêu phạm vi bằng TỆP.
- Có quy tắc giới hạn làm việc: không thêm `cd`; lệnh bị từ chối thì không thử biến thể; viết JSON trước khi hết lượt.
- Kết thúc bằng MỘT object JSON có schema, kèm trường `lessons`.

**4.1 Phản biện:** dùng `reviewTask()` trong `ds_panel.mjs`. Đề gồm vai trò đối kháng, `CHANGE.diff` ở gốc repo, SCOPE, LENS, quy tắc bằng chứng file:dòng, brief "KHÔNG thu hẹp phạm vi", và schema `{mustFix:[{id,severity,issue,evidence,fix}],niceToHave,lessons}`.
- Chuẩn bị bản chụp: `git archive <head>` → thư mục trong hp-world-work, commit "snapshot", ghi `CHANGE.diff` = `git diff base head [-- phạm vi]`.
- Bản chụp không có lịch sử, nên DeepSeek không lục được bản sửa tương lai.

**4.2 Sửa lỗi:** dùng `fixTask()` trong `ds_bestof.mjs`. Đề gồm finding NGUYÊN VĂN, spec (nếu có), các bước nguyên nhân gốc → sửa tập trung → test hồi quy đỏ-trước-xanh-sau → chạy test → commit, và JSON `{summary,rootCause,filesChanged,testFiles,testsRun,lessons}`.
- Thêm vào đề: "giữ nguyên tên, mã lý do và dạng trả về hiện có trừ khi spec nói khác".

**4.3 Cài đặt từ spec (công cụ nhỏ):** xem đề trong `C:/Users/Admin/hp-world-work/collab/dogfood/run.mjs`.
- Đọc SPEC.md, các tệp dùng lại, rồi test chấp nhận → viết → chạy test tới khi xanh (KHÔNG sửa test có sẵn) → commit.
- JSON trả về có thêm trường `specGaps` (chỗ spec mơ hồ mà DeepSeek phải tự quyết). Trường này rất đáng đọc.

**4.4 Viết test:**
```
Viết test node:test cho <tệp>. Giá trị kỳ vọng phải VIẾT TAY từ <spec/tài liệu §…>, KHÔNG tính lại bằng chính module đang test.
Phủ: biên, kẹp, làm tròn, round-trip, giá trị lạ. Đặt ở tests/<khu>/<tên>.test.mjs; chạy được bằng "node --test" trần (không import three).
JSON cuối: {"summary","testFile","count","pass","fail","lessons":[]}
```
Kiểm: Opus cài 3–5 lỗi nhỏ vào mã (mỗi lỗi trong một bản sao). Test phải ĐỎ ở cả 3–5 bản. Bản nào xanh nghĩa là test có lỗ hổng, trả lại cho DeepSeek kèm tên lỗi đã cài.

**4.5 Bản đồ / hỏi đáp:**
```
Trả lời các câu sau về mã (hồ sơ read). Mỗi khẳng định kèm file:dòng; không chắc thì ghi "(chưa chắc)"; tính năng không có → "chưa có" + nơi đã tra.
JSON: {"answers":[{"q":1,"a":"…","evidence":["file:dòng"],"confidence":0–1}],"lessons":[]}
```

**4.6 Nội dung (ds_min, tắt suy luận):**
```js
chat({ json: true, thinking: false, maxTokens: 96000, messages: [
  { role: 'system', content: '<quy tắc: tiếng Việt có dấu; KHÔNG tên thương hiệu/nhãn hiệu thật (từ chung OK); độ dài ≤ N; JSON schema …>' },
  { role: 'user', content: '<bối cảnh ngắn + yêu cầu + 2 ví dụ mẫu>' }] })
```
Kiểm bằng script: parse JSON, kiểm độ dài, so với danh sách thương hiệu cấm, chống trùng. Sau đó Opus đọc 10–20 mẫu.

---

## 5. Mẫu điều phối trong Workflow script
```
Opus (kế hoạch, spec, test chấp nhận) ──► Sonnet agent (cơ học): chạy ds_fanout / ds_panel / ds_bestof, trả MỘT dòng JSON
                                      ──► Sonnet agent: chạy suite / đo / ảnh (khoá GPU) trên patch được chọn
Opus (đọc JSON + diff ngắn, chấm phát hiện, chốt) ──► áp patch vào worktree, commit
```
- **Agent gọi DeepSeek là agent Sonnet** (`model: 'sonnet'`). Việc của nó chỉ là chạy lệnh và trả dòng JSON, nên không cần Opus.
  - Opus chỉ vào cuộc ở hai đầu: viết spec, test, brief ở đầu, và chấm, chốt ở cuối.
- **Một tiến trình công cụ cho cả lô**, đừng để nhiều agent cùng gọi ds_cc. `ds_fanout` đã có trần song song và giữ thứ tự kết quả.
  - Trần gợi ý: 6 việc edit (mỗi việc có bản sao + suite riêng), 12 việc read/test (bộ đo đã chạy 12 cùng lúc ổn định).
- **Sóng theo phụ thuộc**: việc B cần sản phẩm của việc A thì chạy A trước, kiểm, chép vào, rồi mới chạy B.
  - Dogfood: `ds_fanout` (sóng 1) → `ds_panel` ∥ `ds_bestof` (sóng 2).
  - Việc độc lập thì chạy cùng một sóng.
- **Chấm TUẦN TỰ, chạy DeepSeek SONG SONG.** Suite máy chủ có thể tranh cổng hoặc DB nên `ds_bestof` chấm từng ứng viên một. Phần DeepSeek mới là phần chậm.
- **Ngân sách vòng**: tối đa 2 vòng kiểm → sửa cho mỗi workflow (quy tắc chủ dự án). Lỗi nhẹ còn lại gom thành một báo cáo.
- **Không để nhiều tiến trình ghi sổ tay cùng lúc.** `ds_fanout`, `ds_panel` và `ds_bestof` truyền `--no-lessons` và gom `lessons` vào JSON. Opus duyệt rồi ghi MỘT lần bằng `logbook.mjs add`.
- Giờ cao điểm DeepSeek (01–04 h và 06–10 h UTC, thứ Hai đến thứ Sáu) giá gấp đôi. Lô lớn như phản biện hội đồng nên chạy ngoài giờ đó nếu không gấp.

**Ví dụ: phản biện rồi sửa một đợt mã (một vòng)**
1. Opus tạo bản chụp, viết brief (10–20 dòng: thay đổi gì, bất biến, chỗ rủi ro).
2. Sonnet chạy `ds_panel` (~27 phút). Song song với việc đó, Opus tự phản biện những vùng khó (hình ảnh, vận hành, an toàn trẻ em).
3. Opus chấm D1…Dn theo §6, gộp với phát hiện của mình, chọn danh sách phải sửa.
4. Với mỗi lỗi: lỗi mức ≤ 3 và đã rõ → `ds_bestof --k 1 --finding`; lỗi khó hoặc mức 4 → Opus viết spec và test chấp nhận, rồi chạy F1 ∥ F4. Tất cả chạy song song qua `ds_fanout`, hoặc nhiều lần `ds_bestof` trong một sóng.
5. Sonnet chạy suite đầy đủ và các cổng của dự án (diag, waterbfs, tour) trên nhánh tích hợp. Opus đọc diff và chốt.

---

## 6. Claude kiểm kết quả DeepSeek thế nào cho rẻ
Thứ tự từ rẻ đến đắt; dừng ngay khi đủ bằng chứng.
1. **Một dòng JSON trạng thái** (`ok`, `parsedCount`, `selected`, `usd`). Có `ok:false` hoặc không có JSON thì đọc `textTail` hoặc `stderrTail`, chưa cần đọc mã.
2. **Máy kiểm**: kiểm thử chấp nhận của Opus, suite, `node --check`, drift test. Việc này giao agent Sonnet chạy.
3. **Diff**: đọc `--stat` trước. Sau đó chỉ đọc các hunk ngoài test. Bản sửa F1 thường có 7–48 dòng ngoài test.
   - Diff > 100 dòng cho một lỗi nhỏ là dấu hiệu sửa lan man (so2-phone F1 có 102 dòng).
4. **Cài lỗi** cho test do DeepSeek viết (§4.4).
5. **Phát hiện phản biện**: mở đúng file:dòng của từng D-id và theo đường mã 1–2 bước.
   - Gắn nhãn match / thật-ngoài-danh-sách / nhiễu.
   - Nhiễu điển hình: "theo thiết kế" (cấp phép theo thời gian thực), suy đoán "chưa kiểm được", và lặt vặt về cú pháp tài liệu.
6. Chỉ khi các bước trên không đủ, Opus mới tự đọc mã sâu.

---

## 7. Lỗi thường gặp và cách chống
| Lỗi | Dấu hiệu | Cách chống |
|---|---|---|
| Suy luận ăn hết `max_tokens` | Nội dung rỗng; 24.000/24.000 token đều là suy luận | `maxTokens ≥ 96000`; `ds_min` báo lỗi rõ khi gặp; việc trích xuất hoặc nội dung thì `thinking:false` |
| Phạm vi rộng nên hết lượt | Không có JSON cuối (mp2b R1 lần đầu: max-turns 80 → mất $0,098; mp1 R2 correctness: 78 lượt, không JSON) | Phạm vi theo tệp; max-turns 150/120; quy tắc "viết JSON trước khi hết lượt"; `ds_panel` cứu JSON từ văn bản (ds_min, tắt suy luận) |
| Lặp lại lệnh bị cấm | 1–10 lần từ chối mỗi lần chạy (`cd …`, `node --import`, grep qua Bash) | Đề ghi rõ: "đã ở gốc repo, không cd; bị từ chối thì đọc mã" |
| Test tự viết luôn xanh | 18/18 xanh, kể cả 5 lần sửa sai | Kiểm thử chấp nhận độc lập (`ds_bestof --accept`, chép vào chỉ lúc chấm) |
| Best-of-k cùng đề sai giống nhau | net4: 0/3 | Đa dạng bằng ĐỀ (spec / không spec), không bằng bốc lại |
| Spec viết bằng lời lệch hợp đồng | so2 F3: `phone_split` ≠ `phone` | Hợp đồng ghi bằng test chấp nhận; spec nói "giữ tên/mã lý do hiện có" |
| Brief làm hẹp phản biện | R3: recall 10 % so với 22 % | Brief = danh sách soi THÊM (`ds_panel`) |
| Ghi sổ tay song song | Nhiều tiến trình đọc-sửa-ghi cùng tệp, dòng đè nhau | `--no-lessons`, gom lessons trong JSON, Opus ghi một lần |
| `node --test` lồng trong `node --test` | Tiến trình con thoát 0 dù test hỏng, do biến `NODE_TEST_CONTEXT` (phát hiện khi dogfood) | `ds_lib.runCmd` luôn bỏ biến này |
| Lá chắn báo bí mật | `lá chắn: phát hiện …` | KHÔNG lách. Bỏ tệp hoặc đoạn đó ra khỏi đề |
| Lỗ còn lại của cách ly | `node --test` trên tệp do DeepSeek viết có thể đọc mọi tệp trên đĩa (deny của Claude Code chỉ áp cho công cụ của nó) | Không để bí mật trong cây làm việc; bản sao không có `.env`; repo nháp nằm trong hp-world-work |
| Đếm lượt sai khi DeepSeek dùng subagent Task | mp1 R1: báo 3 lượt nhưng tốn $0,66 | Đọc `usd` và `usage`, đừng chỉ đọc `turns` |
| Wall của một lần sửa gồm cả thời gian chấm | Suite máy chủ mất 2–2,5 phút mỗi ứng viên | Chấm tuần tự; chỉ chạy suite liên quan khi chọn ứng viên, suite đầy đủ chạy một lần trên bản chọn |
| Chép repo lớn | Mỗi cây ~145 MB, chép mất vài giây; hp-world đầy đủ có audit/ 1,85 GB | `mode: 'worktree'` + `copyPaths`, hoặc `exclude: ['audit']` |

---

## 8. Dogfood: chính các công cụ này được làm theo phương pháp trên (19/10/2026)
Cách làm:
- Opus viết `ds_lib.mjs` (chuyển từ bộ đo) và ds_cc giả.
- Opus viết SPEC và **kiểm thử chấp nhận TRƯỚC** cho từng công cụ (`collab/dogfood/specs/`, `tests/ai/ds_*.test.mjs`).
- DeepSeek-V4.1-Flash cài đặt bằng `ds_cc --profile edit` trong repo nháp `collab/dogfood/<tên>_r<vòng>/`.
- Opus đọc mã, chạy test, rồi chép bản được chấp nhận vào worktree.

| Công cụ | Sóng | DeepSeek wall | Lượt | USD | Test chấp nhận | Opus phải sửa |
|---|---|---|---|---|---|---|
| ds_fanout | 1 | 101 s | 16 | $0,019 | 16/16 ngay lần đầu | 0 lỗi. Ghi chú `specGaps` hợp lý (4 điểm). Opus sửa 1 tiểu tiết trong ds_lib: `headSha` in "fatal" ra stderr |
| ds_panel | 2 (song song với bestof) | 112 s | 16 | $0,021 | 7/7 (+ 7 test fanout vẫn xanh) ngay lần đầu | 2 tiểu tiết: dòng `YOUR LENS` bị thụt 2 khoảng trắng (lỗi do chính SPEC của Opus); cứu JSON dùng đuôi 2.000 ký tự → Opus đổi sang đọc toàn văn từ tệp `--out` (SPEC chưa nói rõ) |
| ds_bestof | 2 (song song với panel) | 137 s | 16 | $0,022 | 6/6 ngay lần đầu | 0 lỗi. Có 7 `specGaps` hợp lý; tự thêm kiểm tra `dest` của tệp chấp nhận phải nằm trong thư mục ứng viên |
| ds_bestof vòng 2 (`tasks` / `--diverse`) | 3 | 91 s | 21 | $0,016 | 7/7 ngay lần đầu (test mới đỏ trước khi giao) | 0 lỗi. DeepSeek tự ghi bài học vào §6 sổ tay trong repo NHÁP (không chép sang) |
| **Tổng** | 3 sóng | ~6 phút DeepSeek | 69 | **$0,078** | 4/4 lần giao đều xanh ngay lần đầu | 3 tiểu tiết, đều do SPEC chưa nói rõ |

Opus tự viết những phần sau: `ds_lib.mjs` (~220 dòng, chủ yếu chép từ bộ đo đã chạy thật), 3 SPEC (~200 dòng), 4 tệp test chấp nhận (~400 dòng), ds_cc giả.
- Phần việc của Opus lớn hơn phần mã DeepSeek viết (~830 dòng). Đổi lại, mã của DeepSeek không cần sửa logic, và mỗi vòng chỉ mất ~2 phút.
- Khi viết test cho thư viện, Opus phát hiện bẫy `NODE_TEST_CONTEXT`. Nếu không biết bẫy này, phần chấm của `ds_bestof` sẽ báo xanh sai khi chạy bên trong test.
- Bài học: SPEC + test chấp nhận của Opus chính là "hợp đồng". Lỗi còn sót lại nằm ở chỗ SPEC im lặng hoặc sai (thụt lề, toàn văn so với đuôi), không nằm ở khả năng viết mã của DeepSeek.
  - Vì vậy cần đọc kỹ `specGaps` mà DeepSeek trả về.
  - Phù hợp nhất cho mẫu F4: công cụ, script, module có ranh giới rõ.

**Chạy thật end-to-end (`collab/dogfood/smoke_bestof.mjs`):** `ds_bestof --diverse --k 2` trên ca mp2-ux1-tf của bộ đo.
- Kiểm thử ẩn của bộ đo được dùng làm kiểm thử chấp nhận (chỉ chép vào lúc chấm); suite là `tools/qa/mp2_c1_unit.mjs`; cách ly theo DENY của bộ đo.
- Kết quả: **cả 2 ứng viên đạt** chấp nhận, suite và test tự viết. Ứng viên được chọn là c1 (không spec, 10 dòng ngoài test), xếp trên c2 (có spec, 19 dòng).
- Wall 89 s (DeepSeek 88 s, chấm 2 s); $0,026; 31 và 35 lượt; 2–3 lệnh bị từ chối.
- Thư mục `_hidden` đã được gỡ khỏi cả hai bản sao; `selected.patch` đã ghi ra. Toàn bộ đường ống chạy đúng với DeepSeek thật.
