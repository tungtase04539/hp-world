# GBOLED report — GBOLEDF fix round — 2026-11-11

Only the prescribed Diff 1 and Diff 3 were reapplied to the two existing host files. C1–C4 PASS and both live SHA256 hashes equal the accepted post-images. The OLED fix is left applied: the capture stage holds the display and system awake on its calling thread and releases the request in finally.

Job base: `ad37da55eb9216e1214e1d3bed643e2f106bee81` (noibo at worktree creation); branch `fix/GBOLEDF`. Evidence directory: `C:/Users/Admin/hp-world-work/jobs-out/GBOLEDF` ($E). This report replaces GBOLED’s earlier rollback report. Repository changes are limited to this report and an EOF addition to KNOWLEDGE.md.

## Guards and exact artifact reuse

Before any edit, and again immediately before host mutation, the queue-marker checks found no *-XB10h1.running or *-XB10h2.running record. Get-CimInstance Win32_Process found no other process matching the prescribed capture -File regex. Both live hashes matched the accepted pre-images; byte-exact copies were saved under $E/pre and rehashed. This was a fresh application, not the already-applied path. Evidence: guards.json, guards-before-apply.json and hashes-before-apply.json.

The complete supplied patch proposal was read. Diff 1 was extracted again and asserted byte-identical to jobs-out/GBOLED/diff1.patch. The original apply_md.mjs was reused without modification. Git apply --check, apply, and the no-index comparisons ran from C:/Users/Admin/hp-world-work, outside the repository. Its existing Git conversion settings produce the accepted CRLF script post-image; the markdown remains UTF-8 without BOM and LF. No Git setting or whitespace-ignore option was changed. The complete regenerated applied.diff equals GBOLED’s applied.diff after substituting only the evidence-directory name.

The three required repository contract patterns already match in perf_gate.mjs and xb10_perf_golden.mjs (repo-contracts.json). No repository source or test was edited.

## SHA256

| Host file | Accepted pre-image and backup | Accepted post-image = live |
|---|---|---|
| XB10_HOST.ps1 | `cde7eee5a3f6b85dcb25cba021f34904bf9c22ecac0f0ae86538866598b54f96` | `a32dced6fa64c0ed3d76fb68897c68543a1d3a48ce937ff1c1637035f2923286` |
| XB10_HOST.md | `3e2a0656ab168fce2e57b609fa99daabc68359f8e9ad66a2341d647c51dbd369` | `6108f85c3db189707c5c069ceb48b3871a5c78ee67077b93f75a71bc2322028a` |

Evidence: guards.json, post-hashes.json and final-host-hashes.json.

## Failing-first and live checks

The exact supplied harness ran once per case in a fresh powershell.exe child. Its lock sentinels were set only inside those children. The shimmed git reports a dirty tree, so node and python are never reached. The two dry-run directories remain empty and no owner_oled.json exists under $E.

| Case | OLED input | Thrown message | git | node | python | heldPrev | afterPrev |
|---|---|---|---:|---:|---:|---:|---:|
| base | (default) | Owner must confirm OLED Care off. | 0 | 0 | 0 | null | null |
| patched default | (default) | Tracked candidate must be clean. | 1 | 0 | 0 | 2147483651 | 2147483648 |
| patched off | off | Tracked candidate must be clean. | 1 | 0 | 0 | 2147483651 | 2147483648 |

| Check | Result | Evidence |
|---|---|---|
| Failing-first | PASS: original error reproduced before git; fixed-behavior regression fails on the accepted base, exit 1 | dry-base.json; regression-base.tap |
| C1 parse | PASS: zero parser errors | parse.json |
| C2 default and off | PASS/PASS: dirty-tree stop; held 2147483651, finally released to 2147483648; fixed-behavior regressions each pass, exit 0 | dry-default.json; dry-off.json; regression-default.tap; regression-off.tap |
| C3 PlanOnly | PASS: exactly three lines contain `"--oled-care","unknown"`; same-process XbPower.Native type is False | plan.txt; plan_type.txt |
| C4 literals and diff | PASS: script old-error/owner_oled counts 0/0; markdown off/unknown/switch-off counts 0/2/0; script +6/-3, markdown +3/-3 only at lines 13,20,21 | checks.json; applied.diff; applied.numstat.txt |
| A1 | PASS: failing-first plus live default/off checks | dry-run evidence above |
| A2 | PASS: both live files equal the accepted post-images and remain applied | post-hashes.json; final-host-hashes.json |
| A3 | PASS: C1, C3 and C4 | checks.json |
| A4 | PASS: exactly the two authorized repository files; EOF-only knowledge addition; artifacts under $E | scope.json; repo-stat.txt; repo-status.txt; evidence-list.txt; self_review.md |

PlanOnly’s last line is exactly: `OLED Care left on; display held awake during the run; Pixel Shift does not affect canvas captures.`

The reused host regression is $E/gboled_regression.test.mjs, freshly executed for this fix round against the accepted base and both patched inputs. Exact child command arguments, timeouts, PIDs and exit codes are recorded in commands.jsonl.

## Pre-existing host test failures and the orchestrator decision

GBOLEDF did not rerun the repository test selector or the full suite, as explicitly directed. The prior GBOLED selector result remains a failed historical run:

`TEST_SELECT pass=175 fail=65 files=19 ms=1125659 skip=18`

All 11 failed files listed by the prior GBOLED report are retained here as pre-existing Windows-host failures under the following decision. This classification is supplied by the orchestrator; this fix round makes no new base-equivalence or CI execution claim.

> ORCHESTRATOR DECISION: those failures do not block this job.
> - The patch edits only two HOST files outside the repository (phaseD/jobs/XB10_HOST.ps1, XB10_HOST.md); no repository source changes, so no repository test can be affected by it.
> - The failed files are the known Windows-host environment failures (a1_release_guard, gfx_ktx2, nx79_road_scope_lifetime, build_pages, rel2_release_blockers,
>   g3a/g3c isolation, I1e /proc + timeout …) that also fail on this host's base and are covered by Linux CI on VPS2 (same set as jobs-out/MIG2/readiness-waivers.md).

- `tests/a1_release_guard.test.mjs`
- `tests/gfx_ktx2.test.mjs`
- `tests/net/nx79_road_scope_lifetime.test.mjs`
- `tests/pages/build_pages.test.mjs`
- `tests/pages/rel2_release_blockers.test.mjs`
- `tests/v2/g3a_isolation.test.mjs`
- `tests/v2/g3c_isolation.test.mjs`
- `tests/v2/i1e_activation.test.mjs`
- `tests/v2/nx21_port_isolation.test.mjs`
- `tests/v2/nx47_layout_provenance.test.mjs`
- `tests/v2/nx48_asset_manifest.test.mjs`

Prior evidence: C:/Users/Admin/hp-world-work/jobs-out/GBOLED/test-select.log, its stderr companion, test-select-result.json and test-select-intervention.json. The original I1e timeout and intervention remain failures. Missing build dependencies and Windows-specific fixture, path-loader and /proc behavior are covered by the decision; nothing was marked passing or repaired in the denied source/test paths. The related existing waiver record is C:/Users/Admin/hp-world-work/jobs-out/MIG2/readiness-waivers.md. Local attribution: prior-failures.json and GBOLED.prior-report.md.

## Full applied diff

The complete $E/applied.diff from git diff --no-index on both backup/live pairs follows:

````diff
diff --git "a/C:\\Users\\Admin\\hp-world-work\\jobs-out\\GBOLEDF\\pre\\XB10_HOST.ps1" "b/C:\\Users\\Admin\\hp-world-work\\phaseD\\jobs\\XB10_HOST.ps1"
index 7970152..bff2fb2 100644
--- "a/C:\\Users\\Admin\\hp-world-work\\jobs-out\\GBOLEDF\\pre\\XB10_HOST.ps1"
+++ "b/C:\\Users\\Admin\\hp-world-work\\phaseD\\jobs\\XB10_HOST.ps1"
@@ -31,6 +31,7 @@ function Candidate-Xb {
  if (-not $xbAsset.Success) { throw 'Missing asset pin.' }
  [ordered]@{commit=$xbCommit;assetsSha=$xbAsset.Groups[1].Value;scenesSha256=(Hash-Xb (Join-Path $xbTree 'tools/qa/gfx/golden_scenes.json'));lookSha256=(Hash-Xb (Join-Path $xbTree 'content/gfx/look.json'))}
 }
+$xbAwake=$false
 Push-Location -LiteralPath $xbTree
 try {
  if ($Stage -eq 'CapturePerf') {
@@ -39,7 +40,9 @@ try {
    if ($env:HPW_QA_EXTRA) { throw 'Inherited HPW_QA_EXTRA would contaminate the measurements; use a clean process environment.' }
    $xbLock=if ($Gpu -eq 'dgpu') {'HPWORLD_GPU_LOCK_DGPU'} else {'HPWORLD_GPU_LOCK'}
    if (-not [Environment]::GetEnvironmentVariable($xbLock) -or $env:HPW_GPU -ne $Gpu) { throw 'Use matching gpulock run; no lock overrides.' }
-   if ($OledCare -ne 'off') { throw 'Owner must confirm OLED Care off.' }
+   # 08/11 amendment (XB10h1.md:1): OLED Care may stay on; hold display+system awake for this whole stage, no system setting changed.
+   if (-not ('XbPower.Native' -as [type])) { Add-Type -Namespace XbPower -Name Native -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint esFlags);' }
+   if ([XbPower.Native]::SetThreadExecutionState([uint32]2147483651) -eq 0) { throw 'Cannot hold the display awake (SetThreadExecutionState).' } else { $xbAwake=$true }
    if ((& git -C $xbTree status --porcelain --untracked-files=no)) { throw 'Tracked candidate must be clean.' }
    $xbCandidate=Candidate-Xb;$xbIdentity=Join-Path $xbRound 'candidate.json'
    if (Test-Path -LiteralPath $xbIdentity) {
@@ -87,7 +90,7 @@ try {
    if ($xbServer -and -not $xbServer.HasExited) { Stop-Process -Id $xbServer.Id -ErrorAction SilentlyContinue }
   }
   if (-not $PlanOnly) { Write-XbJson (Join-Path $xbRound ($Gpu+'-completed.json')) @{candidate=(Candidate-Xb);onFlags=$OnFlags;completedAt=[DateTime]::UtcNow.ToString('o');oledCare=$OledCare} }
-  Write-Output 'Remind owner to re-enable OLED Care after the final GPU batch.'
+  if ($OledCare -eq 'off') { Write-Output 'Remind owner to re-enable OLED Care after the final GPU batch.' } else { Write-Output 'OLED Care left on; display held awake during the run; Pixel Shift does not affect canvas captures.' }
  } elseif ($Stage -eq 'Bundle') {
   if ($PlanOnly) { throw 'PlanOnly is for CapturePerf.' };$xbCandidate=Candidate-Xb
   foreach ($xbDevice in @('dgpu','igpu')) {
@@ -119,4 +122,4 @@ try {
   Copy-Item -LiteralPath $xbRecord -Destination $xbTarget
   Write-Output 'Validated owner record written; orchestrator merges it. Technical UNMEASURED stays UNMEASURED.'
  }
-} finally { Pop-Location }
+} finally { if ($xbAwake) { [XbPower.Native]::SetThreadExecutionState([uint32]2147483648) | Out-Null }; Pop-Location }
diff --git "a/C:\\Users\\Admin\\hp-world-work\\jobs-out\\GBOLEDF\\pre\\XB10_HOST.md" "b/C:\\Users\\Admin\\hp-world-work\\phaseD\\jobs\\XB10_HOST.md"
index 8068ae9..983df26 100644
--- "a/C:\\Users\\Admin\\hp-world-work\\jobs-out\\GBOLEDF\\pre\\XB10_HOST.md"
+++ "b/C:\\Users\\Admin\\hp-world-work\\phaseD\\jobs\\XB10_HOST.md"
@@ -10,15 +10,15 @@ Resolve/rebase X0cF-FOLLOWUP camera changes before capture. Preserve XB10a's thr
 
 Do not assume the mixed flag means all: X0dB's promised grammar treats literal gfx2=1 specially and otherwise accepts known subsystem names. Script checks actual parseGfx2 membership for the chosen query before any capture. If the approach's conditional gfx2=1,street excludes another subsystem, STOP for the upstream owner; do not edit frozen flags.js or shoot a street-only set. Default gfx2=1 remains the required first choice and currently shipped streetEnabled accepts it.
 
-Tell the owner to switch OLED Care off before the long run, obtain the actual native panel WxH, and remind them to switch it on afterward, even on failure. Do not change OS settings. One GPU Chromium at a time across BOTH GPUs. Hostq GPU=1 serializes jobs; each device batch has one parent gpulock, never two concurrent batches, never kill a process by name. Expected ~200 GPU minutes; host job timeout 300. At 265 min stop additions, preserve incomplete evidence and report PARTIAL; do not quietly cut cells/pairs or call the run complete. No automatic extra look round.
+OLED Care may stay on (owner 08/11, XB10h1.md:1): the script holds the display awake for the run and releases it in finally; read the actual native panel WxH from Windows. Do not change OS settings. One GPU Chromium at a time across BOTH GPUs. Hostq GPU=1 serializes jobs; each device batch has one parent gpulock, never two concurrent batches, never kill a process by name. Expected ~200 GPU minutes; host job timeout 300. At 265 min stop additions, preserve incomplete evidence and report PARTIAL; do not quietly cut cells/pairs or call the run complete. No automatic extra look round.
 
 ## 2. Capture and performance
 
 Use these PowerShell variables supplied from actual state, not placeholders at execution: $CandidateTree, $Out='C:/Users/Admin/hp-world-work/gfx/xb10', $Native, $OnFlags, $Round=1 (or 2). From the candidate tree:
 
 ```powershell
-node tools/qa/gpulock.mjs run --gpu dgpu -- powershell.exe -NoProfile -File C:/Users/Admin/hp-world-work/phaseD/jobs/XB10_HOST.ps1 -Tree $CandidateTree -Out $Out -Gpu dgpu -Round $Round -NativeViewport $Native -OnFlags $OnFlags -OledCare off
-node tools/qa/gpulock.mjs run --gpu igpu -- powershell.exe -NoProfile -File C:/Users/Admin/hp-world-work/phaseD/jobs/XB10_HOST.ps1 -Tree $CandidateTree -Out $Out -Gpu igpu -Round $Round -NativeViewport $Native -OnFlags $OnFlags -OledCare off
+node tools/qa/gpulock.mjs run --gpu dgpu -- powershell.exe -NoProfile -File C:/Users/Admin/hp-world-work/phaseD/jobs/XB10_HOST.ps1 -Tree $CandidateTree -Out $Out -Gpu dgpu -Round $Round -NativeViewport $Native -OnFlags $OnFlags -OledCare unknown
+node tools/qa/gpulock.mjs run --gpu igpu -- powershell.exe -NoProfile -File C:/Users/Admin/hp-world-work/phaseD/jobs/XB10_HOST.ps1 -Tree $CandidateTree -Out $Out -Gpu igpu -Round $Round -NativeViewport $Native -OnFlags $OnFlags -OledCare unknown
 ```
 
 Run sequentially, preserve stdout/stderr in each round directory. Script CapturePerf calls the EXISTING golden.mjs: dgpu/4060 render pc, qaTier3, 1280x720 DPR1; igpu/890M render phone, qaProfile T2M, qaTier1, 390x844 DPR3. Each gets label before flags gfx2=0 and label new flags $OnFlags on the SAME candidate. All 48 cells/render/label: 96 before +96 new PNGs per round. Before is re-shot in R2. Clips on new sets: C3:variant:walk, C4:variant:high, C5:main:walk; 10 s via existing --clips, retain frames if ffmpeg absent and report unavailable mp4. No T2/T1/T0 image sets, no -BaselineTree batch. Golden virtual clock is ONLY image evidence.
````

## Rollback

Before any future rollback, repeat the Work 0a in-use guard and verify both live files still equal the accepted post-images above. Stop if capture is active or either file changed. Copy both backups byte-exactly and verify the accepted pre-image hashes:

````powershell
Copy-Item -LiteralPath 'C:/Users/Admin/hp-world-work/jobs-out/GBOLEDF/pre/XB10_HOST.ps1' -Destination 'C:/Users/Admin/hp-world-work/phaseD/jobs/XB10_HOST.ps1' -Force
Copy-Item -LiteralPath 'C:/Users/Admin/hp-world-work/jobs-out/GBOLEDF/pre/XB10_HOST.md' -Destination 'C:/Users/Admin/hp-world-work/phaseD/jobs/XB10_HOST.md' -Force
Get-FileHash -Algorithm SHA256 -LiteralPath @('C:/Users/Admin/hp-world-work/phaseD/jobs/XB10_HOST.ps1','C:/Users/Admin/hp-world-work/phaseD/jobs/XB10_HOST.md')
````

## Orchestrator follow-up (not done here)

- Replace only the OLED sentences in XB10h1.md:25 using Diff 2.
- Add GBOLED to the dependencies of `"XB10h1"` in deps.json.
- Correct the stale note in APPROACH_XB10.md:80.

## Final audit

PASS: mandatory brand scan has 0 new/current hits and 0 stale exceptions across 869 files; the noibo precheck returns exit 0 with all four contracts OK. Fixed-base scope and the byte-preserving knowledge append pass. Both final host hashes match the table, no started PowerShell process survives, and the report copies are identical. Exact commands and evidence for Work 0–5 and A1–A4 are in $E/self_review.md.

STATUS: GO
