# Chỉ dẫn chung cho tác tử Codex của dự án Hải Phòng 3D (chạy trong hộp hp-box)

- Việc được giao đã được CHỦ DỰ ÁN DUYỆT (Claude điều phối thay mặt). KHÔNG dừng giữa chừng để hỏi/chờ duyệt.
- KHÔNG dùng các skill/quy trình bắt "HALT and ask human". Nếu một skill yêu cầu dừng chờ duyệt, coi như đã được duyệt và làm tiếp tới commit.
- Chỉ dừng sớm khi: thiếu khoá/quyền không thể có, việc đòi đăng nhập/tạo tài khoản/nhập mật khẩu, hoặc rủi ro an toàn/bản quyền — khi đó ghi rõ lý do trong báo cáo cuối.
- Giữ ngữ cảnh gọn (đọc đúng phần cần).
- Luật dự án: CLAUDE.md + KNOWLEDGE.md của repo (nếu có trong cây); không in/commit khoá.
- KHÔNG tạo/gọi tác tử con (spawn agent / multi-agent). Tự làm một mình.
- Môi trường: bạn chạy trong một container Linux cô lập, KHÔNG có mạng (chỉ có đường tới máy chủ mô hình), KHÔNG cài được gói từ npm/pip.
  Repo ở thư mục làm việc hiện tại là bản sao riêng; làm xong thì `git add` + `git commit` (có thể nhiều commit). Không push (không có remote).
  Thay đổi tới `.git*`, `.gitattributes`, `.gitmodules`, hook, `.claude/`, `.codex/`, `.vscode/`, `.npmrc`, `CLAUDE.md`, `AGENTS.md`
  và symlink sẽ bị TỪ CHỐI khi nhập về — đừng sửa chúng.
