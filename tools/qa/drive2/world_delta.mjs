// DRIVE1, owner 22/11. Only these exact reviewed replacements may be reversed.
import assert from 'node:assert/strict';

const hunks = [
  [
    "import { HP_DRIVE2 } from './drive2/flag.js';\nimport { facadeColliders, clearPavedProxies } from './drive2/landmark.js';\n",
    ""
  ],
  [
    "      if (HP_DRIVE2) facadeColliders(addCollider, x, z, W, D, g.rotation.y);\n      else addCollider(x, z, Math.max(W, D) * 0.5 + 0.5);\n",
    "      addCollider(x, z, Math.max(W, D) * 0.5 + 0.5);\n"
  ],
  [
    "    const bandTower = (x, z, W, D, FL, FH, wallHex, name, signTxt, signBg, yaw) => {\n",
    "    const bandTower = (x, z, W, D, FL, FH, wallHex, name, signTxt, signBg) => {\n"
  ],
  [
    "      if (HP_DRIVE2) facadeColliders(addCollider, x, z, W, D, yaw);\n      else addCollider(x, z, Math.max(W, D) * 0.52);\n",
    "      addCollider(x, z, Math.max(W, D) * 0.52);\n"
  ],
  [
    "    { const g = bandTower(424.5, -815.4, 15, 13, 5, 3.3, 0xeef2f4, 'hotel_hvd', 'KHÁCH SẠN', '#99573a', ang + Math.PI / 2);\n",
    "    { const g = bandTower(424.5, -815.4, 15, 13, 5, 3.3, 0xeef2f4, 'hotel_hvd', 'KHÁCH SẠN', '#99573a');\n"
  ],
  [
    "        if (HP_DRIVE2) facadeColliders(addCollider, cx0, cz0, W, D, g.rotation.y);\n        else for (const lx of [-24, 0, 24]) { const [ccx, ccz] = localPt(cx0, cz0, lx, 0, ang - Math.PI / 2); addCollider(ccx, ccz, 11); }\n",
    "        for (const lx of [-24, 0, 24]) { const [ccx, ccz] = localPt(cx0, cz0, lx, 0, ang - Math.PI / 2); addCollider(ccx, ccz, 11); }\n"
  ],
  [
    "    { const g = bandTower(300.5, -783.5, 16, 12, 2, 3.6, 0xf2ead2, 'congty_taichinh_hd_villa', 'NGÂN HÀNG', '#244e45', ang - Math.PI / 2);\n",
    "    { const g = bandTower(300.5, -783.5, 16, 12, 2, 3.6, 0xf2ead2, 'congty_taichinh_hd_villa', 'NGÂN HÀNG', '#244e45');\n"
  ],
  [
    "    { const g = bandTower(BANK_TOWER.x, BANK_TOWER.z, BANK_TOWER.w, BANK_TOWER.d, 12, 3.3, 0xdfe4e8, 'bank_minhkhai', 'NGÂN HÀNG', '#3d5c77', BANK_TOWER.rot); if (g) g.rotation.y = BANK_TOWER.rot; }\n    { const g = bandTower(428.2, -61.4, 26, 18, 15, 3.3, 0xc9d4dc, 'caooc_minhkhai', null, null, 0.2); if (g) g.rotation.y = 0.2; }\n",
    "    { const g = bandTower(BANK_TOWER.x, BANK_TOWER.z, BANK_TOWER.w, BANK_TOWER.d, 12, 3.3, 0xdfe4e8, 'bank_minhkhai', 'NGÂN HÀNG', '#3d5c77'); if (g) g.rotation.y = BANK_TOWER.rot; }\n    { const g = bandTower(428.2, -61.4, 26, 18, 15, 3.3, 0xc9d4dc, 'caooc_minhkhai', null, null); if (g) g.rotation.y = 0.2; }\n"
  ],
  [
    "        if (HP_DRIVE2) facadeColliders(addCollider, hx, hz, W, D, grp.rotation.y);\n        else addCollider(hx, hz, Math.max(W, D) / 2 + 1);\n",
    "        addCollider(hx, hz, Math.max(W, D) / 2 + 1);\n"
  ],
  [
    "        if (HP_DRIVE2) facadeColliders(addCollider, bx, bz, W, D, grp.rotation.y);\n        else addCollider(bx, bz, Math.max(W, D) / 2 + 1);\n",
    "        addCollider(bx, bz, Math.max(W, D) / 2 + 1);\n"
  ],
  [
    "    if (HP_DRIVE2) facadeColliders(addCollider, bx, bz, W, D, g.rotation.y);\n    else for (const lx of [-12, 12]) { const [cx, cz] = localPt(bx, bz, lx, 0, Math.PI / 2); addCollider(cx, cz, 10); }\n",
    "    for (const lx of [-12, 12]) { const [cx, cz] = localPt(bx, bz, lx, 0, Math.PI / 2); addCollider(cx, cz, 10); }\n"
  ],
  [
    "    if (HP_DRIVE2) facadeColliders(addCollider, bx, bz, W, DP, ry);\n    else for (const lx of [-16, 0, 16]) { const [cx, cz] = localPt(bx, bz, lx, 0, ry); addCollider(cx, cz, 11); }\n",
    "    for (const lx of [-16, 0, 16]) { const [cx, cz] = localPt(bx, bz, lx, 0, ry); addCollider(cx, cz, 11); }\n"
  ],
  [
    "  if (HP_DRIVE2 && clearPavedProxies(colliders, world.roadNet?.surfaceAt, groundHeightNoDeck)) colIdx = null;\n",
    ""
  ]
];

export function beforeDriveWorld(source) {
  for (const [added, prior] of hunks) {
    assert.equal(source.split(added).length, 2, 'one reviewed DRIVE1 world hunk');
    source = source.replace(added, () => prior);
  }
  return source;
}
