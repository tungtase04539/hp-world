-- 062_dot2_boot_stats.sql — Đợt 2 D2-14 (DOT2_SPEC §2.10): thời gian vào game, CHỈ số liệu GỘP theo ô.
-- Không cột nào chứa tài khoản, IP, user-agent hay thời điểm chính xác (dữ liệu tối thiểu, §0 luật 4).
-- bucket = floor(log2(readyMs / 250)) kẹp 0..15; giữ 180 ngày (job dọn chạy cùng nhịp job netprobe).
CREATE TABLE IF NOT EXISTS boot_stats (
  day date NOT NULL, tier smallint NOT NULL, gpu_class text NOT NULL, first_visit boolean NOT NULL,
  from_link text NOT NULL, bucket smallint NOT NULL, n integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, tier, gpu_class, first_visit, from_link, bucket)
);
