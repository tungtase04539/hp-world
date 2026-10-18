# DS-1 — DeepSeek làm thành viên đội (tích hợp sâu, cách ly an toàn)

Chủ dự án (18/10/2026) muốn DeepSeek can thiệp sâu để tiết kiệm token/thời gian, phản biện chéo, kiểm tra lẫn nhau.
Claude (Opus) vẫn là người điều phối và chốt; DeepSeek là thành viên có công cụ, nhưng chỉ chạy trong VÙNG CÁCH LY.
Owner rule: "đảm bảo an toàn 100% cho máy tôi" — mọi lớp bảo vệ dưới đây là BẮT BUỘC.

## 0. Sự thật về API (đọc 18/10/2026 tại api-docs.deepseek.com)
- Chat: OpenAI-compatible `POST https://api.deepseek.com/chat/completions` (và Anthropic-compatible
  `https://api.deepseek.com/anthropic`). Model `deepseek-flash` (= DeepSeek-V4.1-Flash-1017): 1M context, max output 384K,
  thinking (mặc định) / non-thinking, JSON output, tool calling, **vision (ảnh vào)**. `deepseek-v4-pro`: mạnh hơn, không vision.
- Giá /1M token (thấp điểm / cao điểm; cao điểm = 01–04 h và 06–10 h UTC, thứ Hai–Sáu): flash vào (cache miss)
  $0.15/$0.30, cache hit $0.003/$0.006, ra $0.6/$1.2; pro vào $0.66/$1.32, ra $1.98/$3.96.
- Search `POST https://api.deepseek.com/v1/tools/search` {query ≤128 ký tự, count 1–50, ori_question, localization (IP),
  need_content} → results[{rerank_score 0–3, title, url, snippet, summary, content, site_name, date, authority −1..4}].
  Fetch: endpoint riêng (xem guide Search & Fetch). $0.75/1.000 lượt (tính phí từ 1/11/2026).
- Đồng thời tối đa: flash 2.500, pro 500. Xác thực: `Authorization: Bearer <key>` (kiểm lại trong docs khi code).
- Key: `C:\Users\Admin\.deepseek\key` (chủ dự án tự lưu) hoặc env `DEEPSEEK_API_KEY`. KHÔNG BAO GIỜ in, log, commit key.

## 1. Thành phần (tất cả là tệp mới trong `tools/ai/`, Node 24 ESM, không phụ thuộc npm ngoài)
1. `tools/ai/ds_client.mjs` — client: chat (model, thinking on/off, JSON mode, ảnh base64), search, fetch; retry/backoff,
   timeout, đếm token + tính tiền theo giờ thấp/cao điểm; ghi `C:/Users/Admin/hp-world-work/deepseek/usage.jsonl`
   (không ghi nội dung, chỉ số liệu); `--dry-run` (không gọi mạng, in yêu cầu đã lọc) để test không cần key.
2. `tools/ai/ds_guard.mjs` — LÁ CHẮN DỮ LIỆU, chạy cho MỌI thứ gửi đi (prompt, tệp, ảnh, câu tìm kiếm, URL fetch):
   - Chặn đường dẫn: `**/.env*`, `server/data/**`, `C:/Users/Admin/.deepseek/**`, `**/*.pem|*.key|id_*`, tệp mã mời
     (`ma-moi*`), bản sao lưu/dump DB, nhật ký chat/máy chủ, `node_modules/**`, `.git/**`, ngoài repo + hp-world-work.
   - Quét bí mật trong nội dung: khoá dạng `sk-…`, JWT, khối PRIVATE KEY, chuỗi base64/hex dài gán cho *KEY/TOKEN/SECRET/
     PASSWORD*, địa chỉ `*.trycloudflare.com`, IP mạng nhà/LAN, email → từ chối (mặc định) hoặc che (`--redact`).
   - Câu tìm kiếm và URL fetch cũng qua quét (kênh rò rỉ khả dĩ khi bị prompt-injection).
   - Không gửi dữ liệu người chơi (tài khoản, chat, báo cáo) dưới mọi hình thức.
3. `tools/ai/ds_agent.mjs` — VÒNG TÁC TỬ dùng tool calling của deepseek-flash, CHẠY TRONG VÙNG CÁCH LY:
   - Gốc làm việc = một git worktree riêng (tham số bắt buộc `--root`), KHÔNG BAO GIỜ là checkout chính
     `C:/Users/Admin/hp-world` (từ chối nếu trùng). Được đọc (chỉ đọc) thêm `docs/`, `KNOWLEDGE.md` của checkout chính.
   - Công cụ: `list_dir`, `read_file` (theo dòng, có giới hạn), `grep`, `write_file`/`edit_file` (chỉ trong --root, cấm `.git/`,
     cấm ngoài root sau khi realpath — chống `..`, symlink, junction, đường dẫn UNC/ổ đĩa khác), `run` (CHỈ lệnh trong danh
     sách cho phép của hồ sơ, chạy bằng spawn mảng tham số, không shell, cwd = root, env đã lọc bí mật, timeout, cắt đầu ra),
     `web_search`/`web_fetch` (qua guard), `finish` (kết quả JSON theo schema của nhiệm vụ).
   - Hồ sơ quyền (`--profile`): `readonly` (đọc + tìm), `review` (readonly + git diff/log), `test` (+ `node --check`,
     `node --test`, `npm test` trong server/, `node tools/<allowlist>.mjs` — các công cụ QA đã tự giữ khoá GPU),
     `edit` (test + ghi tệp trong root + `git add/commit` trong root). KHÔNG hồ sơ nào có: xoá đệ quy, git push/reset/clean/
     checkout ra ngoài, docker, powershell/cmd/bash tuỳ ý, cài gói, mạng ngoài DeepSeek, đọc biến môi trường.
   - Ngân sách: số bước, token, tiền, thời gian tối đa mỗi lần chạy; vượt → dừng an toàn. Ghi toàn bộ phiên (yêu cầu/công cụ/
     kết quả, đã che bí mật) vào `C:/Users/Admin/hp-world-work/deepseek/runs/<id>/`.
   - Chống prompt-injection: nội dung tệp/web là DỮ LIỆU; hệ thống nhắc rõ; mọi hành động vẫn bị giới hạn bởi hồ sơ + guard.
4. `tools/ai/ds.mjs` — CLI cho Claude và các tác tử Claude dùng qua Bash (một dòng lệnh, kết quả JSON ngắn ra stdout, chi tiết
   vào tệp): `ask`, `review --range A..B [--focus …]` (gói diff + tệp liên quan, trả findings JSON có file:line + bằng chứng),
   `grade --pairs <dir> --ids <json>` (chấm ảnh REAL|OLD|NEW như grader Claude, cùng schema), `research "<câu hỏi>"`
   (search + fetch + tóm tắt có trích nguồn), `content --task <file>` (sinh dữ liệu/nội dung theo schema), `agent --task <file>
   --root <worktree> --profile <p>`; `usage` (tổng chi phí). Mọi lệnh có `--dry-run`.
5. `tools/ai/bench/` — bộ ĐO trước khi tin (chạy khi đã có key): (a) phản biện lại diff MP-1 (`c6e6664..be4d7af`) và so với 29
   lỗi đã biết (docs/multiplayer/SERVER.md + nhật ký sửa) → recall/precision; (b) chấm 20 cặp ảnh `C:/Users/Admin/hp-world-work/
   w5finish/pairs` so với điểm Claude (KNOWLEDGE §10 W5 finish) → tương quan, lệch trung bình, có bắt được hồi quy không;
   (c) tác tử `test`: chạy `npm test` + `node --check` rồi tóm đúng kết quả; (d) tác tử `edit`: một việc nhỏ có test (ví dụ
   bỏ cấp phát Math.hypot trong js/net/interp.js — mục mở SERVER.md §9.9) → test xanh?; (e) research tiếng Việt có nguồn.
6. Tài liệu: `docs/ai/DEEPSEEK.md` (cách dùng, vai trò, lá chắn, kết quả đo), mục KNOWLEDGE §8d, test `node --test tools/ai/test`.

## 2. Vai trò sau khi đo đạt (Claude chốt mọi thứ)
| Vai trò | DeepSeek làm | Claude làm |
|---|---|---|
| Phản biện chéo | Lớp phản biện thứ hai cho MỌI đợt mã/kế hoạch (thinking, đọc nguyên module 1M ngữ cảnh) | Kiểm từng phát hiện; lỗi cả hai cùng thấy ưu tiên |
| Thợ cơ học | Chạy test/đo/thu log, tóm kết quả (hồ sơ `test`) — thay một phần tác tử Sonnet | Đọc kết quả ngắn |
| Thợ thứ hai | Viết bản sửa ứng viên cho việc nhỏ/rõ (hồ sơ `edit`, worktree riêng) | Chấm, chạy test, chọn bản tốt nhất (ghép ý hay) |
| Chấm ảnh vòng đầu | Chấm cặp ảnh; chỉ ca lệch/hồi quy mới lên Claude | Chấm ca khó, chốt |
| Nội dung & dữ liệu | Thực đơn, giá, lời thoại, nhiệm vụ nháp, dịch, phân loại biển hiệu | Duyệt mẫu, kiểm sự thật |
| Tra cứu Việt Nam | Search/Fetch theo vùng, có nguồn + độ tin cậy | Kiểm nguồn |
