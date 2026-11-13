# R2aR — vanh B Tay Bac

Du lieu ngoai tuyen, Ring O0 OFF. Index `hp.ring-b.sector/1` khong duoc runtime,
Pages hoac R2e nap tu dong. R2e la owner duy nhat tong hop/stream va kich hoat rows.
`hp.gfx.cityx/1` va tat ca ma runtime/upstream duoc giu nguyen.

## Quyen so huu va nguon

OWN la sectors co `ring === 'B' && world !== 'out' && rMin > 6000 && x < 0 && z < 0`,
sap theo `(z,x)`: 104 key, 73 in va 31 partial. Key SHA-256 (noi LF, LF cuoi)
`b2f3f3a585d9d53ac86bb069d797ff3e3b3b5299d1d1907138ec8dcb48fdab19`.
Khong giao bat ky ownedKeys nao cua bon ring_a. Cac o B-border thuoc R1 khong
chuyen owner. Co 20 o chung canh voi R1a, trong do 19 o co 142 port trong inventory.

CSV SHA-256: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`.
Sectors SHA-256: `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`.
Index ghi BASE, pin CSV/source, tool, surface, RSEAM, R1 va shared import fingerprints.
Khong ghi ten kinh doanh, operator hoac du lieu nguon chua duoc cap phep.

## Duong sinh dung chung

`tools/data/ring_b_nw.mjs` xuat `buildRingBSector(options)`. CLI:

```sh
node tools/data/ring_b_nw.mjs --csv <csv> --out /work/evidence/scratch/first --workers 1 --resume
node tools/data/ring_b_nw.mjs --csv <csv> --out /work/evidence/scratch/again --workers 1 --resume
node tools/data/ring_b_nw.mjs --out /work/evidence/scratch/first --check /work/evidence/scratch/again
```

`--keys 'a;b'` chi tao probe, khong the dat check 104 o. Dau ra sinh va scaleDir
bat buoc nam trong `/work/evidence/scratch`. Khong goi buildRingASector hoac
ring_scale.verifyInputs. partitionRing luon nam trong withDarwinResourceAdapter;
tren Linux adapter pass-through va enforceResources giu gioi han cgroup/toan /work.
Partition la toan vung, readHalo 60 m khong cat context tai canh quadrant.

Moi key dung ringTerrain va ringSurfaceCell cua RSURF, sau do processRingCell theo
RSURF.md; wrapper nay giu processCell/readHalo/rows/context va goi buildCityxGfx
cho typing XB1, assignment, XB2 LOD/cards, token fallback va wire packing.
Khong chep generator, terrain, roadnet, kit hay surface. Ground/roads/alley/deck
la mesh that cua RSURF; nuoc giu polygon/holes nguon va co che plane hien co.
Unsupported bridge chan o; terrain fallback khong duoc goi la mat duong.
Partial-WORLD chi ghi share 900 mau cua RSURF va danh sach fallbacks, khong doi height.

Checkpoint moi o pin inputs + BASE + key, co digest record va inventory bytes/SHA
cua payload. Resume kiem lai digest, inventory va deep schema. Partition cache
cung kiem inventory rows/context. Hai output co cache rieng, khong dung chung o.
Worker process dung V8 heap 1536 MiB; chi so RSS va cgroup la so do Linux, khong
phai chung nhan GPU hoac ngan sach thiet bi.

Manifest cuoi duoc tao qua owned-key region `ring:'B'`. Khi ghep payload tung o,
chi doi ten resource token fallback sang ID theo hash anh da sinh, khong sua typed
buffers, geometry, layer index, material hay card faces. cityxPacker dung chung
lap lai dictionary LITE/FULL; validateCityxGfx deep kiem catalog va moi o.

## Payload va index

Payload de ngoai Git tai `/work/evidence/ring_b/nw/`: manifest/cards, 104 cell,
FULL khi khac LITE, surfaces diagnostics, graph.json.gz, water.json.gz, seams.json,
rows.proposed.json. Manifest van la `hp.gfx.cityx/1`. Graph giu nguyen edge/node ID
va whole source edges giao owned squares; nuoc giu polygon va holes. Rows chi la
candidate source-grounded (fronts, markets, bus stops, destinations), khong active.

Chi commit sector.json, seams.json, rows.proposed.json trong content/cityx/ring_b/nw,
tong khong qua 4 MiB. Inventory `{path,bytes,sha256Raw}` dung byte nen cho bytes va
SHA noi dung giai nen/chuan CRLF thanh LF cho sha256Raw. Manifest co pin rieng.
Moi o co ground, road count hoac empty reason, bridge sources, partial share va
fallbacks. Costs ghi 104 x 5 profile, gom surfaces, gzip FULL/LITE, decode/wall ms;
p95 dung ring_budget.p95, ratio so voi docs/gfx/ring_options.json. `claim:'none'`,
`budgetChoice:'O0'`; far-cell over la bat ky ratio > 1 tai T1/T0, khong phai fit gate.

Inventory khong gom sector.json (tranh self hash), timers costs.json/telemetry.json
va _state checkpoints. Timers trong index la phep do cua run dau, duoc bao cao rieng;
payload inventory phai bang nhau o hai run doc lap. Check khong chi so hash: bat
buoc 104 key, deep geometry, sourced bridge/water/graph/row va moi reverse port.

## Noi 6 km va R2e

seams.json chua `{seamId,ownKey,edgeId,point,y,dxz,ySource,tol}` cho dung 142 port.
`point` giu toa do sidecar da serialize; `samplePoint` giu toa do R1 goc de lap lai
cung inward clamp 0.02 m cua RSEAM. Chi so voi side a/b co key bang ownKey,
khong dao chieu. RSEAM host phai rong, R1 seams/source surface pins phai khop BASE.
Tolerance lay nguyen tu RSURF: endpointM = 0.15000000000000002,
heightM = 0.0309765625. Khong snap, noi rong tolerance hoac dung terrain fallback.

Port huong R2b/R2c va duong tron 10 km duoc ghi cho R2e voi height thuc neu hit;
missing class giu y:null va reason, claim none. Day khong phai chung nhan noi lien
cac quadrant chua nghiem thu. CellMix dung full halo; waived keys chay strictAudit
G1/G2/W1/W2SS = 0, non-waived over-cap duoc giao HOST, variant exhaustion chan run.

## R2aR (2026-11-13)

Hai run doc lap deu du 104/104 o, 23.463 nha, ground tai 104 o va roads tai 97 o;
7 o con lai co emptyRoadReason tu nguon. Co 15 o chua 19 bridge ways; deep schema
0 errors, 142/142 reverse ports trong tolerance. Inventory 318 tep / 28.233.631
byte, digest `ab784bb28356c926e33c904b4f1e87724204447737bd38ae273bc85531d003a1`.

Giao R2e 15 port co y thuc (R2b: 12, R2c: 3); khong co sourced 10 km crossing.
CellMix khong co waived key, hard counts bang 0, 60 non-waived over-cap giao HOST.
Far-cell over: T1 97/104, T0 104/104. Day la so lieu ghi nhan voi claim none/O0.

Bai hoc: 20 o chung canh khong dong nghia 20 o co port. Can doi chieu ca topology
R1 va danh sach 142 sidecar obligations; khong suy cao do tu inventory 2D.
Kiem thu can do mat RSURF theo class va giu dung side key, dong thoi tach timers
khoi payload hash de co the kiem tat dinh ma van giu so do that.
Hop cam browser can go CHROME_PATH/PW_PATH truoc test_select: selector co the
chon ca fixture native nam trong thu muc fixtures. Giua nguyen ENV gate cua test,
khong them skip vao test R2a. Su co va cach dung duoc ghi trong bao cao.
Xem docs/R2a_REPORT.md va /work/evidence/self_review.md de biet ket qua nghiem thu.
