# G5aF self-review

Evidence root: `/work/evidence/g5a/`. Baseline: `6372abe03d598b81c4f7ce72d270196289051d31`.
Original `G5a.md` was not supplied; the A1–A4 labels below map the supplied G5aF requirements and APPROACH §7.1, not an invented quotation from that missing file. Details and limits: `docs/G5a_REPORT.md`.

| Acceptance | Result | Command / evidence |
|---|---|---|
| A1 — generated owner G5 data: 23 patched stops, 120 fronts, 4 pickups, zones, source refs | PASS | `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g5a_data.test.mjs`; `focused_final.txt`, `anchor_selection.json` |
| A1 — all source roads, ≤1 m simplification, shared junctions, one-way directions and strongly connected selected rows | PASS | Same data suite; 1,427 source rows, 301 selectable; roads 241,563 bytes ≤400 KiB |
| A1 — reproducible generation and two checks with no writes | PASS | Generator `--check` twice; `generator_final.json` includes same SHA256 and nanosecond mtime; tests regenerate to a separate directory and reject stale bytes |
| A1 — verified source hashes / provenance / defaults | PASS | `sha256sum -c SHA256SUMS`; `attachment_hashes.txt`, table provenance, 56-row `defaults.json` |
| A2 — five Provides, frozen exports/results, immutable caller input, no ambient clock/random/I/O | PASS | `g5a_common` + `g5a_boundary`; `focused_final.txt`, `provides.txt` |
| A2 — exact reference braking/lean/swept pothole, rain thresholds, wrong-way/speed/parking, signed/wrapped heading | PASS | Same focused command; fixed numerical assertions, no client grade accepted |
| A2 — size limits, malformed data, ordering, reactions, duplicate transitions, teleport, trusted finish | PASS | Exact 2,000-event /256-byte /256-KiB boundary tests; 30 m boundary; sustained 1.15× accepted /1.5× rejected |
| A2 — trailer seam fails closed; no duplicated G5b solver | PASS | Replay missing/throw/async/mismatch cases, frozen arguments, solver parking pose; `g5a_boundary` |
| A2 — honest G0 scoreLog fixture and deterministic client/server replay | PASS | `g5a_common` uses real definePlugin/scoreLog/runTask/replayLog; uniform synthetic intervals separately rejected |
| A3 — injected G14 Element shape, one component each, explicit mount/update/resize/dispose | PASS | Original frame tests + new port tests; total focused 28/28, 0 skip/TODO, exit 0; `focused_final.txt`, `focused_final_exit.json` |
| A3 — drive bounds, safe area, left hand, portrait/landscape/PC, C1/C2 sizes/gaps | PASS | Original frame layout assertions and five browser layouts; `shots.json`, `image_review.md`; original D5 220×200 control bounds covered |
| A3 — camera lease/fit/reverse/reduced motion, key gating, cleanup and shared Elements | PASS | `g5a_frame`, `g5a_ports`, browser lifecycle; camera/controls/bounds ownership 1→0, no remaining host children |
| A3 — actual pointer controls and three required PNG sizes | PASS | `node tools/qa/g5a_shots.mjs --root /work/repo --base-root /work/base --out /work/evidence/g5a`; exit 0, five layouts, zero page/console/request errors; `shots/pc.png` 1280×720, `portrait.png` 390×844, `landscape.png` 844×390; all inspected. Both failed attempts retained |
| A4 — new tests fail on base for real missing product code | PASS | `base_fail_final.txt` / `focused_final_exit.json`: same focused command, 28 fail, 0 pass/skip/TODO, exit 1; only two new test files copied |
| A4 — full client comparison by test name | PASS comparison; FAIL inherited suite | Base 2,728 pass /23 fail /119 skip /8 TODO → final 2,760 pass /3 fail /116 skip /8 TODO; both exit 1. No new failures or missing tests; three inherited diagnostics identical. `client_compare.json`, `client_base.txt`, `client_final.txt`; asset-gated skip changes and allocation variability documented in report |
| A4 — full server comparison by test name | PASS comparison; FAIL inherited suite | Base and final both 1,452 pass /1 fail /16 skip, exit 1, 1,469 total. No new failures, missing tests, status transitions or changed failure diagnostics. `suite_compare.json`, `server_base.txt`, `server_final.txt`, `suites_final.json` |
| A4 — water connectivity | PASS | `node tools/waterbfs.mjs` in base/branch; both exit 0; `world_static_checks.json` |
| A4 — full stock diagnostic assertions on reused live page | FAIL (inherited missing input) | `diag_base.txt`, `diag_branch.txt`: both exit 1 only for missing `audit/herokit_keep_v1.json`. Same stock assertion SHA256 and same live page; launcher-only CDP adapter follows existing g0b QA precedent. `diag_live.json` has zero live invariant problems; this is not a full stock PASS |
| REQUIRES | PASS | `node /work/attach/G5a-in/check_contracts.mjs requires /work/repo`; `requires.txt` |
| Provides | PASS | Same tool `provides`; `provides.txt`; every export also imported by focused tests |
| Every default / owner question | PASS inventory; proposals remain proposals | Report section “Inventory đầy đủ (56 dòng)” lists exact path/value/source/status from generated provenance; evidence defaults.json; G9 still owns running costs |
| Brands / localization / source art | PASS | Brand CLI base/branch exits 0; `brand_changed.json` has 0 hits; `bilingual.json` has no incomplete values; no shipped reference artwork, emoji or SVG text |
| Allowlist / no existing runtime edits | PASS | `final_audit.json`, `git diff --name-status 6372abe HEAD`: 11 additions in the explicit G5a paths and only an appended KNOWLEDGE section; all regular files, no assets/dependencies/symlinks/protected edits |
| Flag off | PASS | Existing runtime bytes and imported vehicle/ride behavior equal base in original `g5a_frame` test; no boot/runner registration |
| Preserve round-1 files | PASS | `round1_preserved.json`: original three tests and G5_TRANSPORT.md remain byte-identical |
| Small commits after items 1/2/3 | PASS | `f14f1f8`, `d1c5541`, review `240060b`, item 3 `df67087`; browser validation preceded item-3 commit |
| Clean committed final tree / no push | PASS | Empty `git status --porcelain`; final SHA and every commit in `final_audit.json`; product SHA256 manifest unchanged from tested `df67087`; no push |

Real G14 integration, G2 trusted finish binding, G5b solver adapter, G9 running-cost actions and GPU performance remain with their named downstream owners. The QA stage is explicitly a kit double, not a claim of those integrations passing. No approval pause, sub-agent, dependency installation, remote push or forbidden-file edit was used.

STATUS: PARTIAL: all requested G5aF product code, reports and QA are committed; 28/28 G5a tests and browser checks pass, no new full-suite failures. Three client failures and one server failure are inherited; stock diag lacks hero keep and the original G5a.md was not supplied. No product draft or later merge remains.
