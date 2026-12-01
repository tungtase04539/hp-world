# N1 bản 2 — định nghĩa nhân vật dựng bằng MPFB (MakeHuman CC0).
# Mỗi lớp: macro (0..1 như thanh trượt MakeHuman), targets (tên tệp target MPFB, giá trị 0..1), tài sản CC0 (tóc/mày/mi/da/áo),
# màu tóc (nhân vào texture tóc), dáng đi đề xuất (gait — cho N1 sau, chưa dùng trong game).
# Chiều cao: macro height chỉ gần đúng → build_mh.py co giãn đều cả nhân vật về đúng height_m.

# Nét mặt chung "đẹp tự nhiên" theo concept sunburst: mắt to hơn mẫu châu Á mặc định, mí đôi nhẹ (epicanthus giảm),
# sống mũi thẳng, cánh mũi gọn, môi vừa, cằm thon V, mặt trái xoan.
FACE_M = {
    # đầu nhỏ lại + cổ dài hơn → bớt "trẻ con" (đầu to so với thân là nét trẻ em của lưới gốc)
    'head-scale-vert-decr': 0.12, 'head-scale-horiz-decr': 0.15, 'head-scale-depth-decr': 0.10, 'head-fat-decr': 0.45,
    'measure-neck-height-incr': 0.35, 'neck-scale-horiz-decr': 0.10,
    'head-oval': 0.45, 'head-invertedtriangular': 0.25, 'forehead-scale-vert-decr': 0.25,
    'l-eye-scale-incr': 0.70, 'r-eye-scale-incr': 0.70, 'l-eye-trans-in': 0.15, 'r-eye-trans-in': 0.15,
    'l-eye-epicanthus-out': 0.30, 'r-eye-epicanthus-out': 0.30,
    'l-eye-height2-incr': 0.45, 'r-eye-height2-incr': 0.45, 'l-eye-height1-incr': 0.25, 'r-eye-height1-incr': 0.25,
    'l-eye-eyefold-up': 0.30, 'r-eye-eyefold-up': 0.30,
    'l-eye-corner1-up': 0.15, 'r-eye-corner1-up': 0.15,
    'nose-scale-vert-incr': 0.0, 'nose-hump-decr': 0.2, 'nose-greek-incr': 0.25, 'nose-scale-horiz-decr': 0.15,
    'nose-flaring-decr': 0.5, 'nose-nostrils-width-decr': 0.35, 'nose-point-width-decr': 0.5, 'nose-trans-forward': 0.2,
    'mouth-scale-horiz-decr': 0.0, 'mouth-angles-up': 0.60, 'mouth-cupidsbow-incr': 0.25,
    'mouth-upperlip-volume-decr': 0.35, 'mouth-lowerlip-volume-decr': 0.5, 
    'chin-width-decr': 0.25, 'chin-prominent-incr': 0.35, 'chin-height-incr': 0.25, 'chin-bones-incr': 0.25,
    'l-cheek-volume-decr': 0.35, 'r-cheek-volume-decr': 0.35, 'l-cheek-bones-incr': 0.15, 'r-cheek-bones-incr': 0.15,
    'eyebrows-trans-down': 0.15, 'eyebrows-angle-up': 0.15, 'mouth-trans-backward': 0.3,
    'l-ear-rot-backward': 0.3, 'r-ear-rot-backward': 0.3, 'mouth-upperlip-middle-down': 0.2, 'mouth-lowerlip-middle-up': 0.2, 'mouth-scale-depth-decr': 0.35,
}
FACE_F = dict(FACE_M, **{
    'forehead-scale-vert-decr': 0.9, 'head-scale-vert-decr': 0.15, 'measure-neck-height-incr': 0.4,
    'l-eye-scale-incr': 0.80, 'r-eye-scale-incr': 0.80, 'l-eye-corner2-up': 0.3, 'r-eye-corner2-up': 0.3,
    'l-eye-height2-incr': 0.30, 'r-eye-height2-incr': 0.30, 'l-ear-rot-backward': 0.4, 'r-ear-rot-backward': 0.4,
    'l-ear-scale-decr': 0.2, 'r-ear-scale-decr': 0.2, 'forehead-trans-backward': 0.3,
    'nose-scale-vert-incr': 0.0, 'nose-scale-horiz-decr': 0.25, 'nose-point-up': 0.2, 'nose-greek-incr': 0.2,
    'mouth-scale-horiz-decr': 0.08, 'mouth-angles-up': 0.65, 'mouth-upperlip-volume-decr': 0.0, 'mouth-lowerlip-volume-decr': 0.0,
    'mouth-lowerlip-volume-incr': 0.0, 'mouth-lowerlip-volume-decr': 0.1,
    'chin-width-decr': 0.45, 'chin-prominent-incr': 0.2, 'chin-height-incr': 0.1, 'chin-bones-incr': 0.0, 'chin-triangle': 0.3,
    'head-oval': 0.6, 'l-cheek-volume-decr': 0.2, 'r-cheek-volume-decr': 0.2, 'l-cheek-bones-incr': 0.0, 'r-cheek-bones-incr': 0.0,
    'eyebrows-trans-down': 0.0,
})

def _c(cid, sex, label, height_m, macro, face, hair, hair_color, brow, gait, skin=None, clothes=None, extra=None, tee=None, pants=None):
    f = dict(face)
    f.update(extra or {})
    m = dict(gender=1.0 if sex == 'm' else 0.0, age=0.5, muscle=0.5, weight=0.5, proportions=0.9, height=0.5,
             cupsize=0.5, firmness=0.5)
    m.update(macro)
    old = m['age'] > 0.8
    mid = 0.62 < m['age'] <= 0.8
    skin = skin or ('%s_asian_%s' % ('old' if old else 'middleage' if mid else 'young', 'male' if sex == 'm' else 'female'))
    return dict(id=cid, sex=sex, label=label, height_m=height_m, macro=m, targets=f, hair=hair, hair_color=hair_color,
                eyebrows=brow, eyelashes='eyelashes02' if sex == 'f' else 'eyelashes01', eyes='brown', skin=skin,
                clothes=clothes or ['male_casualsuit06', 'shoes05'], gait=gait,
                hair_drop=0.0, skin_tint=(0.95, 0.86, 0.80) if old else (1.0, 0.92, 0.85) if mid else (1.0, 0.90, 0.82),
                **({'tee': tee} if tee else {}), **({'pants': pants} if pants else {}))

# age macro MakeHuman: 0 = 1 tuổi, 0.1875 = 11, 0.5 = 25, 1 = 90 (nội suy tuyến tính từng đoạn).
CLASSES = [
    # --- cặp chính ---
    _c('N1_Nam', 'm', 'Nam chính (thanh niên)', 1.75, dict(age=0.53, muscle=0.6, weight=0.45), FACE_M, 'short02', (0.06, 0.05, 0.05), 'eyebrow002',
       'chuẩn: Walk 1,4 m/s, tay vung vừa'),
    _c('N1_Nu', 'f', 'Nữ chính (thanh niên)', 1.63, dict(age=0.51, muscle=0.45, weight=0.42, cupsize=0.45), FACE_F, 'ponytail01', (0.07, 0.055, 0.05), 'eyebrow011',
       'chuẩn: Walk 1,35 m/s, bước gọn'),
    # --- bảng lớp nam ---
    _c('M_SinhVien', 'm', 'Sinh viên mảnh khảnh', 1.72, dict(age=0.42, muscle=0.35, weight=0.30, proportions=0.55), FACE_M, 'short04', (0.05, 0.045, 0.045), 'eyebrow004',
       'bước ngắn hơi nhanh, vai hơi khom, tay vung ít', extra={'neck-scale-horiz-decr': 0.3}),
    _c('M_CongNhan', 'm', 'Công nhân cảng vạm vỡ', 1.74, dict(age=0.58, muscle=0.95, weight=0.75, proportions=0.45), FACE_M, 'short01', (0.05, 0.045, 0.04), 'eyebrow009',
       'bước rộng nặng, vai lắc, tay dang khỏi thân', extra={'chin-width-incr': 0.5, 'chin-width-decr': 0.0, 'head-square': 0.5, 'head-oval': 0.0, 'neck-scale-horiz-incr': 0.5},
       clothes=['male_worksuit01', 'shoes03']),
    _c('M_VanPhong', 'm', 'Dân văn phòng', 1.70, dict(age=0.55, muscle=0.45, weight=0.62), FACE_M, 'short03', (0.04, 0.035, 0.035), 'eyebrow002',
       'đều, thẳng lưng, tay vung ngắn', clothes=['male_casualsuit03', 'shoes04']),
    _c('M_NgheSi', 'm', 'Nghệ sĩ đường phố', 1.76, dict(age=0.46, muscle=0.5, weight=0.38, proportions=0.7), FACE_M, 'long01', (0.10, 0.07, 0.05), 'eyebrow007',
       'thả lỏng, nảy theo nhịp, đầu gật', clothes=['male_casualsuit05', 'shoes06']),
    _c('M_VanDongVien', 'm', 'Vận động viên', 1.80, dict(age=0.45, muscle=0.9, weight=0.5, proportions=0.8), FACE_M, 'short02', (0.03, 0.03, 0.03), 'eyebrow005',
       'nhanh nhẹn, bước dài, Run mặc định khi giữ phím', extra={'torso-vshape-incr': 0.5}, tee=(0.55, 0.06, 0.05), pants=(0.02, 0.02, 0.025)),
    _c('M_TrungNien', 'm', 'Người trung niên', 1.68, dict(age=0.72, muscle=0.45, weight=0.7), FACE_M, 'short03', (0.12, 0.11, 0.10), 'eyebrow010',
       'chậm vừa, bụng đưa trước, tay chắp sau khi đứng', clothes=['male_casualsuit01', 'shoes01']),
    _c('M_OngCu', 'm', 'Ông cao tuổi', 1.64, dict(age=0.95, muscle=0.3, weight=0.45), FACE_M, 'short04', (0.62, 0.60, 0.58), 'eyebrow003',
       'chậm 0,9 m/s, lưng còng nhẹ, bước ngắn, đứng tựa', clothes=['male_casualsuit01', 'shoes04']),
    # --- bảng lớp nữ ---
    _c('F_SinhVien', 'f', 'Sinh viên mảnh khảnh', 1.60, dict(age=0.40, muscle=0.35, weight=0.30, cupsize=0.35), FACE_F, 'bob01', (0.05, 0.04, 0.04), 'eyebrow006',
       'bước nhỏ nhanh, tay ôm cặp khi đứng', tee=(0.45, 0.62, 0.80), pants=(0.10, 0.13, 0.22)),
    _c('F_CongNhan', 'f', 'Công nhân khoẻ khoắn', 1.62, dict(age=0.55, muscle=0.8, weight=0.65), FACE_F, 'braid01', (0.06, 0.05, 0.04), 'eyebrow008',
       'bước chắc, vai mở', clothes=['male_worksuit01', 'shoes02']),
    _c('F_VanPhong', 'f', 'Dân văn phòng', 1.62, dict(age=0.52, muscle=0.45, weight=0.5), FACE_F, 'bob02', (0.08, 0.06, 0.05), 'eyebrow011',
       'thẳng lưng, bước đều trên một đường', clothes=['female_elegantsuit01', 'shoes04']),
    _c('F_NgheSi', 'f', 'Nghệ sĩ đường phố', 1.65, dict(age=0.44, muscle=0.5, weight=0.4, proportions=0.7), FACE_F, 'long01', (0.20, 0.10, 0.07), 'eyebrow006',
       'thả lỏng, hông lắc theo nhịp', tee=(0.80, 0.55, 0.12), pants=(0.03, 0.03, 0.03), clothes=['male_casualsuit06', 'shoes06']),
    _c('F_VanDongVien', 'f', 'Vận động viên', 1.68, dict(age=0.44, muscle=0.85, weight=0.45, proportions=0.8), FACE_F, 'ponytail01', (0.04, 0.035, 0.03), 'eyebrow012',
       'nhanh nhẹn, bước dài nảy', clothes=['female_sportsuit01', 'shoes05']),
    _c('F_TrungNien', 'f', 'Người trung niên', 1.57, dict(age=0.72, muscle=0.4, weight=0.68), FACE_F, 'bob01', (0.10, 0.08, 0.07), 'eyebrow011',
       'chậm vừa, tay xách túi khi đứng', tee=(0.35, 0.05, 0.10), pants=(0.05, 0.05, 0.06), clothes=['male_casualsuit06', 'shoes01']),
    _c('F_BaCu', 'f', 'Bà cao tuổi', 1.52, dict(age=0.95, muscle=0.3, weight=0.5), FACE_F, 'braid01', (0.66, 0.64, 0.62), 'eyebrow003',
       'chậm 0,8 m/s, lưng còng, bước ngắn, tay chắp sau', clothes=['female_elegantsuit01', 'shoes01']),
]
BY_ID = {c['id']: c for c in CLASSES}
