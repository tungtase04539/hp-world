// Hoàn nguyên các hunk NOSLOGAN1 đã duyệt theo quyết định “Gỡ hết” ngày 22/11/2026.
// D6CORE1 tiếp tục kiểm tra từng byte của world.js ngoài các hunk này.
import assert from 'node:assert/strict';

const hunks = [
  [
    "// NOSLOGAN1 — bỏ phép đặt cột dọc phố.\n",
    "import { furnitureLine } from './xsection.js';\n",
  ],
  [
    "      // NOSLOGAN1 — bộ hình ven hồ sau khi gỡ khung áp phích.\n      const perG = [], binGreen = [], binBlue = [], bikeG = [];\n",
    "      const perG = [], binGreen = [], binBlue = [], bikeG = [], postRed = [], postWhite = [];\n",
  ],
  [
    "      // NOSLOGAN1 — gỡ hai cụm áp phích ven hồ Tam Bạc.\n",
    "      // CỘT ÁP PHÍCH khung đỏ ven hồ (pano_012 bờ bắc x≈-957; pano_032 bờ nam x≈-576)\n      for (const [axp, azp] of [[-957, 250], [-576, 300]]) {\n        const p = projQuay(axp, azp, 2.8);\n        if (!p || !okSpot(p.x, p.z)) continue;\n        const gy = groundHeight(p.x, p.z) + SLAB;\n        for (const s of [-0.75, 0.75]) { const c = new THREE.BoxGeometry(0.1, 2.6, 0.1); c.translate(p.x + p.ux * s, gy + 1.3, p.z + p.uz * s); postRed.push(c); }\n        const fr = new THREE.BoxGeometry(1.8, 1.3, 0.1); fr.rotateY(p.barAng); fr.translate(p.x, gy + 1.9, p.z); postRed.push(fr);\n        const pn = new THREE.BoxGeometry(1.62, 1.12, 0.12); pn.rotateY(p.barAng); pn.translate(p.x, gy + 1.9, p.z); postWhite.push(pn);\n      }\n",
  ],
  [
    "      // NOSLOGAN1 — gỡ lưới khung và mặt áp phích.\n",
    "      if (postRed.length) addMerged(postRed, mat(0xb32424), 'lake_posters');       // khung áp phích đỏ\n      if (postWhite.length) addMerged(postWhite, mat(0xf1ece0), 'lake_posterpanels');\n",
  ],
  [
    "  // NOSLOGAN1 — gỡ ba mẫu băng dọc phố và hai cột ở mỗi vị trí.\n  const propReserved = [];\n",
    "  // propReserved: cột dựng sớm ở đây (băng rôn) → xe máy/cột điện của props.js né.\n  const propReserved = [];\n\n  // ---------- BĂNG RÔN CỔ ĐỘNG đỏ chữ vàng căng dọc phố (rất thân thuộc, hợp 2/9) ----------\n  {\n    const slogans = ['CHÀO MỪNG QUỐC KHÁNH 2 · 9', 'MỪNG ĐẢNG · MỪNG XUÂN · MỪNG ĐẤT NƯỚC ĐỔI MỚI', 'THÀNH PHỐ HOA PHƯỢNG ĐỎ'];\n    const banMats = slogans.map((s) => {\n      const tex = makeTex(512, 72, (g, w, h) => {\n        g.fillStyle = '#c8102e'; g.fillRect(0, 0, w, h);\n        g.strokeStyle = '#ffdd00'; g.lineWidth = 5; g.strokeRect(4, 4, w - 8, h - 8);\n        g.fillStyle = '#ffdd00'; g.font = \"bold 34px 'Arial', sans-serif\"; g.textAlign = 'center'; g.textBaseline = 'middle';\n        g.fillText(s, w / 2, h / 2 + 2);\n      });\n      return new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });\n    });\n    const banGeos = [[], [], []], banPoles = [];\n    let bs = 4242; const brnd = () => { bs = (bs * 1103515245 + 12345) & 0x7fffffff; return bs / 0x7fffffff; };\n    let bi = 0;\n    for (let ri = 0; ri < ROADS_DT.length; ri++) {\n      const r = ROADS_DT[ri];\n      if (r.c !== 'p') continue;\n      for (let i = 0; i < r.pts.length - 1; i++) {\n        const [x1, z1] = r.pts[i], [x2, z2] = r.pts[i + 1];\n        const segLen = Math.hypot(x2 - x1, z2 - z1);\n        if (segLen < 40) continue;\n        const dxn = (x2 - x1) / segLen, dzn = (z2 - z1) / segLen;\n        const rotY = Math.atan2(x2 - x1, z2 - z1);\n        const px = Math.cos(rotY), pz = -Math.sin(rotY);\n        for (let d = 30; d < segLen - 30; d += 68) {   // băng rôn cách ~68m\n          const mx = x1 + dxn * d, mz = z1 + dzn * d;\n          if (mx * mx + mz * mz > 1300 * 1300) continue;\n          const side = brnd() < 0.5 ? 1 : -1;\n          const off = side * furnitureLine(r);            // dải cột/biển sát bó vỉa (xsection, lòng riêng phố) — không chắn hàng xe máy\n          const cx = mx + off * px, cz = mz + off * pz;\n          const gy = groundHeight(cx, cz);\n          if (gy < LAND_H - 0.5 || isWater(cx, cz)) continue;\n          const BW = 6, BH = 0.85, PH = 4.6;\n          if ([-1,1].some(e => onCarriageDisc(cx+dxn*BW/2*e,cz+dzn*BW/2*e,.6))) continue;\n          // 2 cột 2 đầu băng rôn\n          for (const e2 of [-1, 1]) { const ex = cx + dxn * (BW / 2) * e2, ez = cz + dzn * (BW / 2) * e2; const pole = new THREE.CylinderGeometry(0.07, 0.09, PH, 6); pole.translate(ex, gy + PH / 2, ez); banPoles.push(pole); propReserved.push([ex, ez, 0.25]); }\n          const pl = new THREE.PlaneGeometry(BW, BH);\n          const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0));\n          pl.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(cx, gy + PH - 0.7, cz), q, new THREE.Vector3(1, 1, 1)));\n          banGeos[bi % 3].push(pl); bi++;\n        }\n      }\n    }\n    if (banPoles.length) addMerged(banPoles, mat(0x9aa0a6), 'bannerpoles');\n    banGeos.forEach((geos, k) => { if (!geos.length) return; const m = mergeGeometries(geos); geos.forEach((g) => g.dispose()); const mesh = new THREE.Mesh(m, banMats[k]); mesh.name = 'banner' + k; scene.add(mesh); });\n  }\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ băng trên biển tên tổ dân phố ở cổng chợ Kỳ Đồng.\n",
    "    const b1 = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 0.8), hbSign('TOÀN DÂN ĐOÀN KẾT XÂY DỰNG ĐỜI SỐNG VĂN HÓA, ĐÔ THỊ VĂN MINH', '#c62828', '#ffe066', 26));\n    b1.position.set(bx, groundHeight(bx, bz) + 4.1, bz); b1.rotation.y = HB_RYN; g.add(b1); // +Z quay RA PHỐ (nam) — chữ không ngược\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ băng phòng cháy trên mặt nhà ở Hai Bà Trưng.\n",
    "    const ban = new THREE.Mesh(new THREE.PlaneGeometry(15, 0.8), hbSign('TÍCH CỰC THAM GIA PHONG TRÀO TOÀN DÂN PHÒNG CHÁY VÀ CHỮA CHÁY', '#c62828', '#ffe066', 24));\n    ban.position.set(0, H - 0.9, D / 2 + 0.1); g.add(ban);\n",
  ],
  [
    "      // NOSLOGAN1 — gỡ bảng dọc trên trụ cổng Đinh Tiên Hoàng.\n",
    "      const bn = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.4), tbSign('THI ĐUA DẠY TỐT', '#c22a1e', '#ffe9b0', 30));\n      bn.position.set(26.95, gy + 1.7, -301 + dz); bn.rotation.y = Math.PI / 2; scene.add(bn);\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ dòng chào năm học cố định ở cổng Đinh Tiên Hoàng.\n",
    "    const led = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.5), tbSign('CHÀO MỪNG NĂM HỌC MỚI', '#101418', '#ff4040', 26));\n    led.position.set(26.9, gy + 2.4, -301); led.rotation.y = Math.PI / 2; scene.add(led);\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ dòng chào năm học cố định ở cổng Lê Hồng Phong.\n",
    "    const led = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 0.62), twSign('CHÀO MỪNG NĂM HỌC MỚI', '#131313', '#ff5533', 30));\n    led.position.set(0, 2.85, 0.72); g.add(led);              // bảng LED đen\n",
  ],
  [
    "// NOSLOGAN1 — dãy nhà mái tôn đỏ, rào xanh và trạm điện ở Phạm Phú Thứ.\n",
    "//     (pano_096 h270 score 1.0 sev3: \"chợ 1 tầng mái tôn đỏ dài, rào sắt xanh,\n//     băng rôn khẩu hiệu, bạt che, trạm điện\"; ảnh 096_h270: 2 khối mái tôn đỏ\n//     dốc + tường thấp vàng + song sắt XANH DƯƠNG + cổng xanh lá + băng rôn đỏ\n//     'VÌ LỢI ÍCH TRĂM NĂM PHẢI TRỒNG NGƯỜI' + phượng lớn nhiều thân) ===\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ băng giáo dục ở dãy mái tôn Phạm Phú Thứ.\n",
    "    const br = new THREE.Mesh(new THREE.PlaneGeometry(11, 0.95),\n      twSign('VÌ LỢI ÍCH TRĂM NĂM PHẢI TRỒNG NGƯỜI', '#b91c1c', '#ffe08a', 30));\n    br.position.set(-836.2, groundHeight(-836.2, -267) + 4.6, -267); br.rotation.y = Math.PI / 2; scene.add(br);\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ băng trên trạm y tế Hạ Lý.\n",
    "    const br = new THREE.Mesh(new THREE.PlaneGeometry(15, 0.7), twSign('SỐNG VÀ LÀM VIỆC THEO PHÁP LUẬT', '#b91c1c', '#ffe08a', 28));\n    br.position.set(0, 6.9, 5.14); g.add(br);\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ hai băng dọc cạnh biển tiếp nhận hồ sơ.\n",
    "    for (const lx of [-5, 5]) {                                // băng rôn đỏ dọc\n      const b = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 4.2), twSign('MỪNG ĐẢNG MỪNG XUÂN', '#c01f1f', '#ffe08a', 30));\n      b.position.set(lx, 4.4, 7.1); b.rotation.z = Math.PI / 2; g.add(b);\n    }\n",
  ],
  [
    "// NOSLOGAN1 — nhà hàng Dân Chủ ở góc phố và kho tôn kế bên.\n",
    "// === (11) NHÀ HÀNG DÂN CHỦ (góc bo) + BILLBOARD 'VIỆT NAM TIẾN LÊN' + KHO TÔN\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ bảng và chân đỡ trên sân thượng Dân Chủ.\n",
    "    const bbP = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 4.4),\n      twSign('VIỆT NAM TIẾN LÊN', '#bcd7e8', '#c01f1f', 56));\n    bbP.position.set(2, 12.6, 1.5); bbP.rotation.x = -0.06; g.add(bbP); // billboard cổ động trên nóc\n    twBox(g, 0.3, 4.4, 0.3, mat(0x6a7176), -2.5, 12.4, 0.6);\n    twBox(g, 0.3, 4.4, 0.3, mat(0x6a7176), 6.5, 12.4, 0.6);\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ băng phòng cháy trên cổng Điện lực Minh Khai.\n",
    "    const bn = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 1.0), dlSign('THỰC HIỆN TỐT LUẬT PHÒNG CHÁY CHỮA CHÁY', '#b3241c', '#ffe9b0', 24));\n    bn.position.set(gX + 0.15, gy + 3.7, -160); bn.rotation.y = Math.PI / 2; scene.add(bn);\n",
  ],
  [
    "      // NOSLOGAN1 — gỡ băng chữ đỏ trên trường học Lạch Tray.\n",
    "      const bn = new THREE.Mesh(new THREE.PlaneGeometry(26, 1.0), dlSign('VÌ LỢI ÍCH MƯỜI NĂM THÌ PHẢI TRỒNG CÂY — VÌ LỢI ÍCH TRĂM NĂM THÌ PHẢI TRỒNG NGƯỜI', '#eed9a0', '#b3241c', 18));\n      bn.position.set(0, 10.2, 6.7); g.add(bn);          // ry nhóm = thFace+π → local +Z quay ĐB ra phố\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ băng trên Trung tâm Y tế quận Hồng Bàng.\n",
    "    const ban = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.82, 1.0), v5Sign('SỐNG VÀ LÀM VIỆC THEO HIẾN PHÁP VÀ PHÁP LUẬT', '#c1201a', '#ffe08a', 22));\n    ban.position.set(0, H - 3.2, D / 2 + 0.09); g.add(ban);\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ băng tháng Tám trên công sở Phan Chu Trinh.\n",
    "    const ban = new THREE.Mesh(new THREE.PlaneGeometry(20, 1.2), v4Sign('CHÀO MỪNG — CÁCH MẠNG THÁNG TÁM', '#c01a1a', '#ffe14a', 30)); ban.position.set(0, 4.2 - 0.3, 9 / 2 + 0.12); g.add(ban);\n",
  ],
  [
    "// NOSLOGAN1 — kè bờ đông ở pano_200, với tủ điện, trạm xe đạp và thùng rác đôi.\n",
    "// === (V1-2) NỘI THẤT KÈ BỜ ĐÔNG — cột áp phích ĐỎ tuyên truyền + tủ điện xám +\n//     trạm xe đạp công cộng + thùng rác đôi (pano_200 h0/h180: \"bảng tuyên truyền\n//     đỏ ĐẢNG CỘNG SẢN VN QUANG VINH MUÔN NĂM, tủ điện, trạm xe đạp, cọc đỏ-trắng\").\n",
  ],
  [
    "  // NOSLOGAN1 — gỡ bảng hai mặt, trụ và vật cản ở kè bờ đông.\n  // tủ điện xám lớn\n  let p = put(2, 6);\n",
    "  // cột áp phích đỏ 2 mặt\n  let p = put(-6, 5);\n  if (p) {\n    const g = new THREE.Group(); g.name = 'v1_kedong_board';\n    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.4, 0.2), mat(0x9a2018)); post.position.set(p[0], p[2] + 1.7, p[1]); g.add(post);\n    const bd = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.0, 0.18), v1Sign('ĐẢNG CỘNG SẢN VIỆT NAM QUANG VINH MUÔN NĂM', '#c0201a', '#ffe066', 34));\n    bd.position.set(p[0], p[2] + 3.4, p[1]); bd.rotation.y = Math.atan2(-snx, -snz); g.add(bd);\n    g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(g); addCollider(p[0], p[1], 0.5);\n  }\n  // tủ điện xám lớn\n  p = put(2, 6);\n",
  ],
  [
    "  // NOSLOGAN1 — gỡ băng và hai cột ở miệng Ngõ 125.\n",
    "  // cổng Ngõ 125 (banner đỏ khẩu hiệu bắc ngang miệng ngõ, đặt tại tim ngõ)\n  { const cx = px + ux * 0 + nx * 4.6, cz = pz + uz * 0 + nz * 4.6; w2Banner(cx, cz, ry, 'TOÀN DÂN ĐOÀN KẾT XÂY DỰNG ĐỜI SỐNG VĂN HÓA', 6); }\n",
  ],
  [
    "  // NOSLOGAN1 — gỡ bảng, hai chân và vật cản cạnh Trung tâm Dịch vụ Môi trường.\n",
    "  // tranh cổ động ĐỎ (bảng tuyên truyền dựng đứng cạnh Môi trường, quay ra phố)\n  {\n    const off = half + 2.3 + 1.2, bx = qx + nx * off + ux * 9, bz = qz + nz * off + uz * 9;\n    if (w3OK(bx, bz)) {\n      const bd = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 0.2), w3Sign('ĐẢNG BỘ • CHÍNH QUYỀN • QUÂN & DÂN QUẬN LÊ CHÂN', '#c1201a', '#ffe066', 22));\n      bd.position.set(bx, groundHeight(bx, bz) + 2.4, bz); bd.rotation.y = Math.atan2(-nx, -nz); bd.castShadow = true; scene.add(bd);\n      for (const s of [-1.5, 1.5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.4, 0.18), mat(0x9a2018)); p.position.set(bx + ux * s, groundHeight(bx, bz) + 1.7, bz + uz * s); scene.add(p); }\n      addCollider(bx, bz, 1.8);\n    }\n  }\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ băng cạnh biển tên trụ sở phường Lê Lợi.\n",
    "    const [bxr, bzr] = localPt(bx, bz, 7, 9.6, ry);\n    const bn = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.5), w4Sign('CHÀO MỪNG · TOÀN DÂN ĐOÀN KẾT XÂY DỰNG ĐỜI SỐNG VĂN HOÁ', '#c62828', '#ffffff', 22));\n    bn.position.set(bxr, groundHeight(bxr, bzr) + 1.7, bzr); bn.rotation.y = ry; scene.add(bn);\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ băng kỷ niệm trên công sở gần Lê Đại Hành.\n",
    "    const ban = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.8, 0.9), s4Sign('CHÀO MỪNG — KỶ NIỆM', '#b91c1c', '#ffe066', 34));\n    ban.position.set(0, H - 0.7, D / 2 + 0.09); gg.add(ban);\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ danh sách vị trí panô sao vàng.\n",
    "    const MURALS = [[616.2,-869.1],[498.1,-844.5],[-575.9,281],[-300.7,224.1],[-429.1,73.9],[-129.7,683.5],[-187.8,201.6],[-119.7,97.5],[-256,-291.7],[387.1,-135.3],[68.3,-616.8],[-45.6,-319.3]];\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ vật liệu mặt panô.\n",
    "    const muralTex = makeTex(256, 160, (g, w, h) => {\n      g.fillStyle = '#c1201a'; g.fillRect(0, 0, w, h);\n      g.fillStyle = '#ffd21a'; const cx = w * 0.22, cy = h * 0.5, R = h * 0.32, r = R * 0.42; g.beginPath();\n      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r : R, px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); g.fill();\n      g.fillStyle = '#ffe9a8'; for (let i = 0; i < 3; i++) g.fillRect(w * 0.42, h * (0.3 + i * 0.2), w * 0.5, h * 0.09);\n    });\n    const muralMat = new THREE.MeshLambertMaterial({ map: muralTex });\n",
  ],
  [
    "    // NOSLOGAN1 — gỡ panô sao vàng, cột và vật cản.\n",
    "    const postG = [];\n    for (const [x, z] of MURALS) { const gy = groundHeight(x, z); if (gy < LAND_H - 0.5 || isWater(x, z) || onRoadM(x, z) || lakeSD(x, z) < 18) continue;\n      const ry = faceRoadM(x, z);\n      const panel = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.6, 0.2), [mat(0x9a1c17), mat(0x9a1c17), mat(0x9a1c17), mat(0x9a1c17), muralMat, muralMat]);\n      panel.position.set(x, gy + 3.0, z); panel.rotation.y = ry; panel.name = 'mural'; scene.add(panel);\n      const dx = Math.sin(ry + Math.PI / 2), dz = Math.cos(ry + Math.PI / 2);\n      for (const s of [-1, 1]) { const p = new THREE.CylinderGeometry(0.1, 0.12, 3.6, 6); p.translate(x + dx * 1.7 * s, gy + 1.8, z + dz * 1.7 * s); postG.push(p); }\n      addCollider(x, z, 0.6);\n    }\n    if (postG.length) addMerged(postG, mat(0x8a8f92), 'mural_posts');\n",
  ],
];

export function beforeNoSlogan1(source) {
  for (const [marker, original] of hunks) {
    assert.equal(source.split(marker).length, 2, marker.trim());
    source = source.replace(marker, () => original);
  }
  return source;
}
