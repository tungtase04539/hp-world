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
- Bằng chứng NGOÀI repo (số đo thô, nhật ký, bảng tổng hợp mà báo cáo dựa vào) đặt trong `/work/evidence/`. Nó được nén thành evidence.tar.gz
  rồi mang ra cùng kết quả, trần mặc định 300 MB sau khi nén, nên hãy gzip tệp JSON lớn. Mọi thứ khác ngoài repo và ngoài `/work/evidence/` sẽ MẤT khi lượt kết thúc.
  Ghi vào đó dần dần trong lúc làm, đừng đợi tới cuối: lượt có thể bị cắt vì hết giờ.
- Nếu lượt bị cắt vì lỗi API tạm thời (429/5xx), hộp sẽ chờ rồi nối lại đúng phiên này. Tiến trình nền của bạn vẫn chạy trong lúc chờ.
  Khi được nối lại, kiểm lại trạng thái rồi làm tiếp, đừng làm lại từ đầu.
