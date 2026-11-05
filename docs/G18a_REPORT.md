# G18a report — 2026-11-05

Base: `dd56e40b90bf5aeb4c22fd50bd35ae624bcf3dd9` (provided snapshot; G0a/G0a2 contracts present). Read CLAUDE.md, relevant KNOWLEDGE.md guidance, the complete G0 contracts/root shared modules and reports, required G0 tables/harness, owner GDD §§3/14/16/19, BUILD_PLAN §0/G18 and D1 §11. No G0b report is present. Core origin/NPC/bus contracts exist; no stop condition was triggered.

Implemented the pure shared half only: six origins, static source manifest, seven story modules, additive quest3 fact/condition/metadata support and two independent legacy GUARDs. There are 227 quests, 635 dialogue segments, 2,460 preserved authored lines and 967 steps. Maximum per quest: 6 steps, 8 counted events (engine limit 512). Conversion digest: `b8a7772bf0b9acf02778e937871ad081f9367d6ad9f07e5b45d7d9327ec861fa`. Real createQuest3Engine reload accepts the combined legacy/new catalog. Existing account selection, persistence and runtime wiring are intentionally G18c/G18b responsibilities.

## Contracts used

All production imports introduced by the seven modules (the relative source is relative to that consumer):

| Consumer | Imported symbols | Source |
|---|---|---|
| story/convert.js | `freezeData` | `../econ.js` |
| story/convert.js | `npcId, fromInterimNpc` | `../npc.js` |
| story/convert.js | `NPC_IDS` | `../../quest3_catalog.js` |
| story/convert.js | `chapterQuestId, sideQuestId, taskQuestId, dialogueId, storyId, jobId, assertInjectiveIds` | `./ids.js` |
| story/convert.js | `landmarkId` | `./places.js` |
| story/flags.js | `freezeData` | `../econ.js` |
| story/gates.js | `freezeData, rankOf, shiftPay, dailyCap` | `../econ.js` |
| story/gates.js | `LEGACY_MAPS, SO_PAGE_IDS` | `../ids.js` |
| story/gates.js | `npcId, REL_LEVELS, relLevel` | `../npc.js` |
| story/gates.js | `BUS_EVENTS, validateBusEvent` | `../bus_events.js` |
| story/gates.js | `validFact, factMatchesEvent` | `../../quest3.js` |
| story/gates.js | `GROUP_IDS` | `./ids.js` |
| story/ids.js | `freezeData` | `../econ.js` |
| story/ids.js | `INTERIM_JOB_IDS` | `../npc.js` |
| story/origins.js | `freezeData` | `../econ.js` |
| story/places.js | `freezeData` | `../econ.js` |
| story/places.js | `PASSPORT_IDS` | `../../quest3_catalog.js` |
| story/side_arcs.js | `freezeData` | `../econ.js` |
| story/side_arcs.js | `chapterQuestId` | `./ids.js` |

`rankOf` validates rank rows/caps, `shiftPay`/`dailyCap` quote daily pay; there is no copied wage or level formula. INTERIM_JOB_IDS and LEGACY_MAPS.jobs serve different namespaces. fromInterimNpc/legacyRefs.kind plus NPC_IDS decide whether a real legacy target exists; legacyIds alone never implies a point. REL_LEVELS/relLevel supply relationship ordering. BUS_EVENTS/validateBusEvent are the sole accepted bus catalog; SO_PAGE_IDS supplies category mapping.

Test-only contracts: tests/v2/harness.mjs loadTables; server quest3_engine createQuest3Engine/loadQuest3Content; story3 pinStoryDialogues/storyIntent; story2 STORY2_FLAG_PAIRS; quest3 validateQuest/eligible/advance/chooseDialogue/dialogueNodeAllowed and the new validFact/factMatchesEvent; quest3_catalog JOB_IDS/FEATURE_FLAGS/STEP_KINDS/NPC_IDS/PASSPORT_IDS; G0 economy jobXp/shiftPay/dailyCap and BUS_EVENTS samples. Node built-ins occur only in tests/evidence, never the seven shared modules.

The import statements in quest3.js and quest3_catalog.js are unchanged. quest3 retains its existing catalog, content4, story2, tour_steps imports and onboarding3 re-export; no v2 module enters the default client graph.

## Contract gaps for a G0 follow-up

- **G0 follow-up needed: purity scan not recursive.** tests/v2/contracts.test.mjs readdirSyncs the root and readFileSyncs the new directory. Final v2 suite: 97 tests, 96 pass, one EISDIR. Temporarily moving only story/ away makes that entire unchanged test file pass 11/11; restored immediately with a shell trap. Evidence: v2_final.txt and contracts_without_story.txt. g18_gates applies the exact same purity regex to every story file and checks frozen exports. No G0 test was edited.
- No fish catch, completed transit ride, gift, street-help or photo-mission bus evidence contract. Fallback: bus:none for fish/ride/gift/street event; an explicitly closed photo gate for mission photos. No tour acknowledgement is promoted into authority evidence.
- Shift payloads have no group participation count. Fallback: a players-constrained job never receives a matching normalized event. G2/G3 and a G0 bus follow-up must supply a verified crew contract (distinct from the real-player wage bonus).
- G0 places have semantic zone names and null positions; 14 of the 25 authored near values lack an exact supported landmark. Fallback: null table entry plus unresolved per-step service target. G12/D7 and the owning world package must provide canonical anchors. No coordinates or proximity guesses. Target radius reuses the current main story's 4 m; the conversion test derives the allowed radius from that unchanged content.
- Exact purchase receipts do not identify generic vehicle/cart/stall categories; only exact item IDs can satisfy buy. Broader ownership uses verified state supplied by G7/G8/G9. No invented item alias table.
- G13 anyJob=true carries no evidence of an earlier shift's group. Fallback: honor the explicit anyJob conversion contract; the narrated second-group suggestion is guidance, not a fabricated verified condition. Any enforced comparison with a previous group needs a later shared fact contract.
- G0 Sổ quotas/aliases and service-premium limitations disclosed in its reports are unchanged; G18 does not reimplement those systems or resolve unrelated G0 findings.

## Base proof and verified checks

Both GUARDs use captures from probes imported from the untouched `/work/base` worktree. Initial captures preceded production edits. The final probe expanded eligibility coverage and was recaptured on that same unchanged base, never from the modified tree; both guards then ran on base and final. quest3_base.json records complete observations for every quest/dialogue in every dot3q JSON (including empty collections in non-quest files): validation errors, a fixed 45-context grid, matching/nonmatching events per step/branch and replay, node visibility and every option. story512_base.json contains 512 SHA-256 digests over five game hours, 18 original quests and all their pinned dialogues. Generation code is in the GUARD tests; G18_CAPTURE only suppresses test registration for the explicit base-capture command. Ordinary guard runs never rewrite fixtures.

Final non-GUARD files also fail on base. Exact lines from new_base_final.txt:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/shared/v2/story/convert.js' imported from /work/base/tests/v2/g18_convert.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/shared/v2/story/gates.js' imported from /work/base/tests/v2/g18_gates.test.mjs
```

New tests: 21/21 pass (convert 8, gates 11, GUARDs 2), included in v2_final.txt. Both GUARDs pass 2/2 on base (guards_base.txt). Existing 76 G0/G13 tests are unchanged; 75 pass and the sole directory-scan exception is proven above. All six origins and each chapter threshold/unknown case are covered, including each of ch4's seven alternatives. Dialogue traversal checks all six origins and both option choices while preserving authored line order. Tests also cover UTF-8 FNV independently, global ID injectivity/case collision, effects, Linh branches, raw profile conversion, metadata validation, event replay, unsupported bus facts, group evidence absence and task wage delegation.

## Near-to-landmark table

Names were checked against js/landmarks.js. Common locality suffixes are omitted in authored names (e.g. Nhà hát lớn vs Nhà hát lớn Hải Phòng). A street/river/port work area is not aliased to another landmark. Cảng Hoàng Diệu is distinct from the live Cảng Hải Phòng label and remains unresolved.

| Authored near | Landmark |
|---|---|
| Bưu điện | `postoffice` |
| Bảo tàng | `museum` |
| Chùa Dư Hàng | `chuahang` |
| Chợ Sắt | `market` |
| Cảng Hoàng Diệu | null |
| Ga Hải Phòng | `station` |
| Hoàng Văn Thụ | null |
| Nhà Kèn | null |
| Nhà hát lớn | `opera` |
| Nhà thờ chính tòa | `cathedral` |
| Quán hoa | `quanhoa` |
| bến Bính | null |
| bến đò | null |
| cầu Hoàng Văn Thụ | `bridge` |
| cầu cảng | null |
| cổng cảng | null |
| hồ Tam Bạc | `lake` |
| kho bãi | null |
| khu dân cư quanh bệnh viện Việt Tiệp | null |
| phố Hoàng Văn Thụ | null |
| phố Lương Khánh Thiện | null |
| phố Điện Biên | null |
| sông Cấm | null |
| sông Tam Bạc | null |
| Đình Hàng Kênh | `dinhhk` |

## NPCs without a legacy world point

Every NPC below resolves to npc.<interim id>, not an invented legacy point; G12 supplies its world anchor. All 80 profiles were checked. Cô Ba/coba, Bác Tư/xichlo and Ông Khải/captain exist in other legacy systems but are not in quest3 NPC_IDS; occupation 20/39 are voice roles. Linh's two valid legacy IDs become two talk branches.

| Interim NPC | Name | Why no legacy point |
|---|---|---|
| `n05_co_ba` | Cô Ba | coba (npc) |
| `n10_bac_tu` | Bác Tư | xichlo (npc) |
| `n13_anh_quang` | Anh Quang | No legacy reference |
| `n14_co_dieu` | Cô Diệu | No legacy reference |
| `n15_ong_son` | Ông Sơn | No legacy reference |
| `n16_hieu` | Hiếu | No legacy reference |
| `n17_chi_lan` | Chị Lan | No legacy reference |
| `n18_chu_tam` | Chú Tâm | No legacy reference |
| `n19_vy` | Vy | No legacy reference |
| `n20_ba_quynh` | Bà Quỳnh | No legacy reference |
| `n24_co_ngan` | Cô Ngân | No legacy reference |
| `n25_bao` | Bảo | No legacy reference |
| `n26_di_hanh` | Dì Hạnh | No legacy reference |
| `n27_chu_dung` | Chú Dũng | No legacy reference |
| `n28_chi_nga` | Chị Nga | No legacy reference |
| `n29_ong_mui` | Ông Mùi | No legacy reference |
| `n30_thu` | Thu | No legacy reference |
| `n31_bac_hai` | Bác Hải | No legacy reference |
| `n32_anh_cuong` | Anh Cường | No legacy reference |
| `n33_co_hoa` | Cô Hoà | No legacy reference |
| `n34_tien` | Tiến | No legacy reference |
| `n35_ba_lieu` | Bà Liễu | No legacy reference |
| `n36_chu_phong` | Chú Phong | No legacy reference |
| `n37_ong_khai` | Ông Khải | captain (npc), 20 (voice_role) |
| `n38_ngoc` | Ngọc | No legacy reference |
| `n39_chu_tho` | Chú Thọ | No legacy reference |
| `n40_ba_nam` | Bà Năm | 39 (voice_role) |
| `n45_anh_dat` | Anh Đạt | No legacy reference |
| `n46_chi_hue` | Chị Huệ | No legacy reference |
| `n47_kien` | Kiên | No legacy reference |
| `n48_co_oanh` | Cô Oanh | No legacy reference |
| `n49_ong_luan` | Ông Luận | No legacy reference |
| `n50_xuan` | Xuân | No legacy reference |
| `n53_anh_manh` | Anh Mạnh | No legacy reference |
| `n54_chi_trang` | Chị Trang | No legacy reference |
| `n55_anh_vinh` | Anh Vinh | No legacy reference |
| `n56_chi_duyen` | Chị Duyên | No legacy reference |
| `n57_tung` | Tùng | No legacy reference |
| `n58_co_bich` | Cô Bích | No legacy reference |
| `n59_ong_long` | Ông Long | No legacy reference |
| `n60_sang` | Sang | No legacy reference |
| `n61_co_kim` | Cô Kim | No legacy reference |
| `n62_ong_nam_dinh` | Ông Năm Đình | No legacy reference |
| `n63_ha` | Hà | No legacy reference |
| `n64_bac_bang` | Bác Bằng | No legacy reference |
| `n65_my` | Mỹ | No legacy reference |
| `n66_anh_quoc` | Anh Quốc | No legacy reference |
| `n67_chi_tra` | Chị Trà | No legacy reference |
| `n68_hung` | Hùng | No legacy reference |
| `n69_ba_sen` | Bà Sen | No legacy reference |
| `n70_cu_thinh` | Cụ Thịnh | No legacy reference |
| `n71_chi_phuong` | Chị Phương | No legacy reference |
| `n72_hoang` | Hoàng | No legacy reference |
| `n73_ong_trung` | Ông Trung | No legacy reference |
| `n74_hau` | Hậu | No legacy reference |
| `n75_co_dao` | Cô Đào | No legacy reference |
| `n76_khang` | Khang | No legacy reference |
| `n77_chi_loan` | Chị Loan | No legacy reference |
| `n78_tri` | Trí | No legacy reference |
| `n79_ong_bon` | Ông Bổn | No legacy reference |
| `n80_khoa` | Khoa | No legacy reference |

## knownNpcs resolution

Exact Vietnamese profile names resolve all 18 requested names uniquely; no null/ambiguous entry. No name or ID was invented. Metadata hook Vietnamese is verbatim D1 copy; the six English hooks are newly written. All groups/start money/XP/window values stay in economy.json. Starter item quantities follow the explicit owner list.

| Origin | GDD names resolved in order |
|---|---|
| sinh_vien | Khoa → `n80_khoa`; Anh Phúc → `n06_anh_phuc`; Bác Trực → `n03_bac_truc` |
| dan_chai | Cô Hoà → `n33_co_hoa`; Bác Hải → `n31_bac_hai`; Bảo → `n25_bao` |
| van_phong | Anh Quang → `n13_anh_quang`; Bà Quỳnh → `n20_ba_quynh`; Chị Lan → `n17_chi_lan` |
| tho_cang | Anh Mạnh → `n53_anh_manh`; Chị Duyên → `n56_chi_duyen`; Bác Bảy → `n52_bac_bay` |
| bep_que | Cô Ba → `n05_co_ba`; Chị Nga → `n28_chi_nga`; Cô Kim → `n61_co_kim` |
| tai_xe | Chị Bình → `n43_chi_binh`; Anh Hiền → `n42_anh_hien`; Anh Đạt → `n45_anh_dat` |

## Per-chapter fail-closed steps and I1 dependencies

A step is counted once even with several blockers. Generated choice/narration steps use the quest giver, so an unresolved giver is also a real blocker. Named-place blockers require a canonical spatial contract from G12/D7 plus the owning world package; they are not solved by choosing a nearby landmark. Source scripts and all side/task blockers are retained in content_audit.json; converted.json.gz is an inspection artifact outside Git.

| Chapter | Closed steps | Required packages |
|---|---:|---|
| ch0_sinh_vien | 2 | G12: NPC point; G7: room |
| ch0_dan_chai | 4 | G12/D7: named place; G12: NPC point; G12: giver point; G7: room |
| ch0_van_phong | 7 | G12/D7: named place; G12: NPC point; G12: giver point; G7: room |
| ch0_tho_cang | 5 | G12/D7: named place; G12: NPC point; G12: giver point; G7: room |
| ch0_bep_que | 3 | G12: NPC point; G12: giver point; G7: room |
| ch0_tai_xe | 1 | G7: room |
| ch1 | 3 | G12: NPC point; G15: street help; G16: Sổ confirmation |
| ch2 | 1 | G12/D7: named place |
| ch3 | 15 | G12/D7: named place; G12: NPC point; G12: giver point; G15: street help; G16: photo mission evidence |
| ch4 | 15 | G12/D7: named place; G12: NPC point; G12: giver point; G15: street help; G2/G3: group participation evidence; G5/G15: ride |
| ch5 | 5 | G12: NPC point; G12: giver point |
| ch6 | 5 | G12: NPC point; G12: giver point; G15: street help |

### ch0_sinh_vien

| Step (scene prefix identifies its quest) | Kind | Unblocks after |
|---|---|---|
| `ch0_sinh_vien.s01.step3` | talk | G12: NPC point |
| `ch0_sinh_vien.s03.step1` | own | G7: room |

### ch0_dan_chai

| Step (scene prefix identifies its quest) | Kind | Unblocks after |
|---|---|---|
| `ch0_dan_chai.s01.step1` | goto | G12/D7: named place |
| `ch0_dan_chai.s01.step3` | talk | G12: NPC point |
| `ch0_dan_chai.s02.read2` | choice | G12: giver point |
| `ch0_dan_chai.s03.step1` | own | G7: room |

### ch0_van_phong

| Step (scene prefix identifies its quest) | Kind | Unblocks after |
|---|---|---|
| `ch0_van_phong.s01.step3` | talk | G12: NPC point |
| `ch0_van_phong.s02.step1` | talk | G12: NPC point |
| `ch0_van_phong.s02.read2` | choice | G12: giver point |
| `ch0_van_phong.s02.step3` | goto | G12/D7: named place |
| `ch0_van_phong.s03.read1` | choice | G12: giver point |
| `ch0_van_phong.s03.step1` | own | G7: room |
| `ch0_van_phong.s03.read3` | choice | G12: giver point |

### ch0_tho_cang

| Step (scene prefix identifies its quest) | Kind | Unblocks after |
|---|---|---|
| `ch0_tho_cang.s01.step1` | goto | G12/D7: named place |
| `ch0_tho_cang.s02.step1` | talk | G12: NPC point |
| `ch0_tho_cang.s02.read2` | choice | G12: giver point |
| `ch0_tho_cang.s02.step3` | goto | G12/D7: named place |
| `ch0_tho_cang.s03.step1` | own | G7: room |

### ch0_bep_que

| Step (scene prefix identifies its quest) | Kind | Unblocks after |
|---|---|---|
| `ch0_bep_que.s01.step3` | talk | G12: NPC point |
| `ch0_bep_que.s02.read2` | choice | G12: giver point |
| `ch0_bep_que.s03.step1` | own | G7: room |

### ch0_tai_xe

| Step (scene prefix identifies its quest) | Kind | Unblocks after |
|---|---|---|
| `ch0_tai_xe.s03.step1` | own | G7: room |

### ch1

| Step (scene prefix identifies its quest) | Kind | Unblocks after |
|---|---|---|
| `ch1.s02.step1` | v2_bus | G16: Sổ confirmation |
| `ch1.s02.step3` | talk | G12: NPC point |
| `ch1.s03.step2` | v2_bus | G15: street help |

### ch2

| Step (scene prefix identifies its quest) | Kind | Unblocks after |
|---|---|---|
| `ch2.s04.step2` | goto | G12/D7: named place |

### ch3

| Step (scene prefix identifies its quest) | Kind | Unblocks after |
|---|---|---|
| `ch3.s01.step1` | talk | G12: NPC point |
| `ch3.s01.read2` | choice | G12: giver point |
| `ch3.s01.step2` | photo | G16: photo mission evidence |
| `ch3.s01.step3` | goto | G12/D7: named place |
| `ch3.s02.read1` | choice | G12: giver point |
| `ch3.s02.step1` | v2_bus | G15: street help |
| `ch3.s02.step2` | talk | G12: NPC point |
| `ch3.s02.step3` | goto | G12/D7: named place |
| `ch3.s03.step1` | talk | G12: NPC point |
| `ch3.s03.read2` | choice | G12: giver point |
| `ch3.s03.step2` | goto | G12/D7: named place |
| `ch3.s04.step1` | talk | G12: NPC point |
| `ch3.s04.read2` | choice | G12: giver point |
| `ch3.s05.step1` | talk | G12: NPC point |
| `ch3.s05.read2` | choice | G12: giver point |

### ch4

| Step (scene prefix identifies its quest) | Kind | Unblocks after |
|---|---|---|
| `ch4.s01.step1` | talk | G12: NPC point |
| `ch4.s01.read2` | choice | G12: giver point |
| `ch4.s01.step2` | goto | G12/D7: named place |
| `ch4.s02.step1` | v2_bus | G15: street help |
| `ch4.s02.step3` | goto | G12/D7: named place |
| `ch4.s03.step1` | job | G2/G3: group participation evidence |
| `ch4.s03.step2` | talk | G12: NPC point |
| `ch4.s03.step3` | goto | G12/D7: named place |
| `ch4.s04.read1` | choice | G12: giver point |
| `ch4.s04.step1` | v2_bus | G5/G15: ride |
| `ch4.s04.step2` | talk | G12: NPC point |
| `ch4.s04.step3` | goto | G12/D7: named place |
| `ch4.s05.read2` | choice | G12: giver point |
| `ch4.s05.step2` | consume | G12/D7: named place |
| `ch4.s05.step3` | goto | G12/D7: named place |

### ch5

| Step (scene prefix identifies its quest) | Kind | Unblocks after |
|---|---|---|
| `ch5.s01.step1` | talk | G12: NPC point |
| `ch5.s01.read2` | choice | G12: giver point |
| `ch5.s02.step1` | talk | G12: NPC point |
| `ch5.s02.read2` | choice | G12: giver point |
| `ch5.s04.step1` | talk | G12: NPC point |

### ch6

| Step (scene prefix identifies its quest) | Kind | Unblocks after |
|---|---|---|
| `ch6.s02.step1` | talk | G12: NPC point |
| `ch6.s02.read2` | choice | G12: giver point |
| `ch6.s03.step1` | talk | G12: NPC point |
| `ch6.s03.read2` | choice | G12: giver point |
| `ch6.s05.step1` | v2_bus | G15: street help |

In addition to step blockers, ch3 waits for G12 relationship facts and the G2 valid-quality shift counter; ch5 needs G8 cart/stall ownership, ch6 needs G17 reputation and G8 shop level. G7 handles rent/room state. Sổ/photo confirmations are G16, street help/transit G15, fishing G6, ride careers G5. Nothing here marks these features complete.

## Chapter-to-talent claim table (G19)

| Chapter | Last quest / new claim | Talent branches (authored labels) | Legacy alternative |
|---|---|---|---|
| ch0_sinh_vien | `v2story.ch0_sinh_vien.s03` / `v2story.ch0_sinh_vien.s03.claimed` | chọn nhánh thử | — |
| ch0_dan_chai | `v2story.ch0_dan_chai.s03` / `v2story.ch0_dan_chai.s03.claimed` | chọn nhánh thử | — |
| ch0_van_phong | `v2story.ch0_van_phong.s03` / `v2story.ch0_van_phong.s03.claimed` | chọn nhánh thử | — |
| ch0_tho_cang | `v2story.ch0_tho_cang.s03` / `v2story.ch0_tho_cang.s03.claimed` | chọn nhánh thử | — |
| ch0_bep_que | `v2story.ch0_bep_que.s03` / `v2story.ch0_bep_que.s03.claimed` | chọn nhánh thử | — |
| ch0_tai_xe | `v2story.ch0_tai_xe.s03` / `v2story.ch0_tai_xe.s03.claimed` | chọn nhánh thử | — |
| ch1 | `v2story.ch1.s04` / `v2story.ch1.s04.claimed` | Buôn bán, Giao tế | `story.1.3.claimed` |
| ch2 | `v2story.ch2.s05` / `v2story.ch2.s05.claimed` | Nghệ sĩ đường phố | `story.2.3.claimed` |
| ch3 | `v2story.ch3.s05` / `v2story.ch3.s05.claimed` | Dân phố cổ | `story.3.3.claimed` |
| ch4 | `v2story.ch4.s05` / `v2story.ch4.s05.claimed` | Tay lái, Sông nước | `story.4.3.claimed` |
| ch5 | `v2story.ch5.s05` / `v2story.ch5.s05.claimed` | Bếp & khéo tay | `story.5.3.claimed` |
| ch6 | `v2story.ch6.s05` / `v2story.ch6.s05.claimed` | Thể thao & trí tuệ | `story.6.3.claimed` |

The new claim OR the listed old story.N.3.claimed milestone counts. Chapter zero selects a trial branch and has no fabricated legacy milestone. LEGACY_SIDE_ARC contains all 18 unchanged original quest IDs and the owner Q11 title; it copies no old content. G19 retains catalog IDs and maps the authored branch labels.

## Spec differences and decisions followed

1. BUILD_PLAN G18 describes an entire feature package; this session's narrower allowlist takes precedence. No runtime file, migration or legacy daily catalog is edited. The static manifest is shared by G18c/G18b.
2. D1 describes a singular bonusGroup and suggests food for office workers unless both groups are chosen. G0 already owns service+food; imported both. No competing group or balance table was created.
3. BUILD_PLAN's quality_streak name means the GDD count of ten quality≥1.0 shifts, not ten consecutive shifts. Other quality thresholds are unknown/false with this aggregate contract.
4. G13 identifiers contain uppercase K in tasks/lines while quest3 requires lowercase. All generated identities lowercase losslessly; collision checks prevent merging distinct sources. G13 sources are untouched.
5. G13 ch4 has seven alternatives, above quest3 any's four-item cap. Shared gates evaluate it directly; quest3 sees one v2Gate condition. Chapters 2–6 have only their authored personal-progress gates, not invented previous-chapter or real-date locks.
6. Interleaved beats need more than one dialogue segment per scene. The first uses exactly v2d.<scene>; later segments add .partN. This preserves every line once and keeps jobs/actions between the appropriate lines, while still using existing dialogue pinning/storyIntent. There is still exactly one quest per source scene/template.
7. G13 side completion effects are retained on a final explicit acknowledgement in v2.effects. Hosts settle them once at final claim. Flags are also retained there for review/pinning; only setLocalFlag runs as a dialogue effect. No relationship-result bus is misused as a command.
8. Generic near values, missing NPC points and unsupported photo/group/fish/ride/gift/street proofs are not turned into tour facts or auto-completions. Cảng Hoàng Diệu has no exact legacy landmark-name contract and is null. This conservative mapping is disclosed rather than inventing coordinates.
9. Daily quests store pay metadata and no static money; taskPay delegates to the G0 wage/cap contract. G18c/G18b choose the same verified rank/counter policy for templates without jobId and perform the actual once-per-cycle payment. Scene hours and template weather/needsVehicle remain source metadata; only the requested hourRange is encoded as the task quest gate.
10. The job explicitly forbids Chromium. Both full suites and their base comparisons set CHROME_PATH/PW_PATH to absent evidence paths; optional raster tests skip and mandatory browser tests can fail for the same reason on both trees. No browser is started and no performance claim is made. No client runtime change: tools/diag.mjs and tools/waterbfs.mjs are not applicable.

## Suite results (new / inherited)

No new failures were found. All 91 client failure entries and the sole server failure reproduce on the untouched base. The critical server subset (`quest3_*`, `story*_migration`, `talent*`) passes the same 76/76 named tests on both trees.

| Run | Tests / result entries | Pass | Fail | Skip | TODO |
|---|---:|---:|---:|---:|---:|
| Final v2 | 97 | 96 | 1 documented G0 directory-scan EISDIR | 0 | 0 |
| New G18 tests, included above | 21 | 21 | 0 | 0 | 0 |
| Full client | 2,453 | 2,326 | 91 inherited | 29 | 7 |
| Server original completed prefix, 129 files | 629 | 620 | 1 inherited | 8 | 0 |
| Server continuation, 67 files | 815 | 807 | 0 | 8 | 0 |
| Server combined, 196 files | 1,444 | 1,427 | 1 inherited | 16 | 0 |
| Critical server subset on base | 76 | 76 | 0 | 0 | 0 |

Client evidence: tests_final.txt, client_summary.json, client_comparison.json and its per-row base log references. The two inherited PGlite substring failures leave their children alive; the final run terminated only those children after a recorded idle period, and their base reruns timed out at 90 seconds after reproducing the same error. See watchdog.txt. This is not an uninterrupted clean client run.

Both full suites started once immediately after the quest3 extension/GUARD commit, using the requested test file globs and concurrency. A single timeout-1800 blocking loop waited for both completion files and reached its 30-minute limit. The original server process subsequently disappeared after the wrapper session closed, without writing a server exit marker. Its original server_final.txt is preserved. The suffix-only continuation repeated the incomplete quest3_cache file and ran the remaining sorted files under the same Node options; it exited 0. This is split execution, not a completed uninterrupted npm-test command. No second full-suite launch or blocking shell loop was used.

server_file_coverage.json proves the 129+67 partition; server_prefix.txt excludes the partial cache output so it is not counted twice. server_comparison.json, generated by summarize_server.py, verifies all 196 files are covered and all 76 critical baseline passes appear in the completed final logs. The only server failure is `server/test/ops_netprobe.test.js:62`, `/probe answers PING, closes on anything else, enforces the per-socket limits` (`1 !== 0`); it reproduces in server_base_failures.txt. The base uses the supplied server/node_modules through an ignored link, read-only in use; no package install or lockfile change. Evidence is approximately 1.4 MB, below the 20 MB limit.

| Client file | Inherited failure entries | Base cause |
|---|---:|---|
| tests/a12_n2_split.test.mjs | 15 | Missing A12 GLB attachments; derived actor failures |
| tests/a13_2d.test.mjs | 59 | Missing pinned historical art blobs / source evidence; includes failed parent |
| tests/a3_n1_shoes.test.mjs | 4 | Missing A3 model/design input |
| tests/act1_chess_look.test.mjs | 1 | Missing historical git object b5304f07 |
| tests/club_form.test.mjs | 1 | Browser disabled by this job |
| tests/d9_identity.test.mjs | 1 | Existing DOM stub lacks flexShrink target |
| tests/j5_fidelity.test.mjs | 1 | Missing committed facade audit fixture |
| tests/ld_invite.test.mjs | 1 | Missing historical index.html object |
| tests/ld_queue_frontage.test.mjs | 1 | PGlite substring loader failure; child watchdog |
| tests/ld_queue_server.test.mjs | 1 | PGlite substring loader failure; child watchdog |
| tests/net/economy_review.test.mjs | 1 | Absent N2 GLB assets |
| tests/net/helmet_relb_regression.test.mjs | 2 | Absent N1 GLB assets |
| tests/net/helmet_remote_relb.test.mjs | 1 | Existing passenger-root assertion (root 0) |
| tests/preship_fixset.test.mjs | 1 | PGlite substring loader failure |
| tests/tour_overlay_policy.test.mjs | 1 | Browser disabled by this job |


## Diff and scope

Allowlist passes: exactly 17 added paths and 3 modified paths. KNOWLEDGE preserves the complete base byte prefix and appends exactly one G18a section. Both quest3 import lists match base exactly. scope_audit.json records the assertions. `git diff --name-status dd56e40b90bf5aeb4c22fd50bd35ae624bcf3dd9`:

```text
M	KNOWLEDGE.md
A	content/v2/origin/origins.json
A	content/v2/origin/story_files.json
A	docs/G18a_REPORT.md
A	docs/v2/STORY.md
M	js/shared/quest3.js
M	js/shared/quest3_catalog.js
A	js/shared/v2/story/convert.js
A	js/shared/v2/story/flags.js
A	js/shared/v2/story/gates.js
A	js/shared/v2/story/ids.js
A	js/shared/v2/story/origins.js
A	js/shared/v2/story/places.js
A	js/shared/v2/story/side_arcs.js
A	tests/v2/g18/quest3_base.json
A	tests/v2/g18/story512_base.json
A	tests/v2/g18_convert.test.mjs
A	tests/v2/g18_gates.test.mjs
A	tests/v2/g18_quest3_invariance.test.mjs
A	tests/v2/g18_story512.test.mjs
```

Only the listed G18 new paths, quest3.js, quest3_catalog.js and one appended KNOWLEDGE section differ. The base worktree's tracked sources remain untouched. No external network request, new asset, secret, sub-agent, push or deployment is used.

## Left for G18c

- Read the static manifest, load tables, register the converted catalog behind V2_ENABLED; retain every old quest/claim. Persist a one-time origin choice and playedSinceChoiceS without resetting money, inventory or XP (migration 231 belongs there).
- Subscribe to the actual G0 bus catalog, filter account/receipt ownership, build canonical facts and deduplicated valid-quality counters; use the shared gates and event normalizers. Add stable event IDs/server times and persist progress/choices atomically. Emit v2.story.progress only after commit.
- Pin dialogue definitions and use the exclusive-flag helper; claim side effects and task pay once. Call relationship/item/ownership owners through their APIs, not result events. Replace old daily offers only in v2 and retain historical rewards. Honor missing evidence/points rather than bypassing it.
- Supply G2 with the shared originBonusActive boolean and split XP intervals at expiry. Preserve old talent claim alternatives for G19; handle catalog-version pinning across content revisions.

## Left for G18b

- Fetch manifest/tables lazily behind the v2 flag, build the origin picker using D1 metadata and G0 balance values, retain existing-account inventory/progress, and render locked/missing-evidence steps honestly.
- Import the same converter/gates/flags/quote functions into the solo adapter; pin dialogue segments, resolve conditional nodes and record choice exclusions. Observe actual actions and apply no automatic completion for unsupported kinds.
- Connect verified solo state/bus facts and a persistent choice-relative played-time counter; claim through the G20 unified wallet once. Present the existing 18 quests as Tuần đầu với Linh and keep old claim IDs.
- Integrate the deferred world/package contracts before I1 enables those steps. No browser/UI behavior is claimed by this pure session.

STATUS: GO
