# GBOLED report — 2026-11-11

The prescribed patch passed C1-C4, but the selected validation failed. Both host files have been restored byte-exactly to their accepted pre-images. The patched-script checks and diff below describe the tested candidate; the OLED fix is not left applied.

Job base (noibo at worktree creation): `86e74a258e4a892d9d9659740310d4393d950f3c`; branch `fix/GBOLED`. The moving integration branch is not used as the test base. Evidence directory: `C:/Users/Admin/hp-world-work/jobs-out/GBOLED` (`$E` below).

## Scope and guards

Only Diff 1 and Diff 3 from the supplied patch were applied to, tested on, and reverted from the existing host files at `C:/Users/Admin/hp-world-work/phaseD/jobs`. The script remains outside the repository. Initial and immediately-before-apply guards found no matching running markers or capture process. Both pre-images and their byte-exact backups matched the accepted hashes (`guards.json`, `guards-before-apply.json`, `hashes-before-apply.json`). This was a new application, not the already-applied path.

The repository contracts in `perf_gate.mjs` and `xb10_perf_golden.mjs` already accept the default `unknown`; `repo-contracts.json` records all three matches.

## SHA256

| Host file | Backed-up pre-image | Accepted post-image | Live at report generation |
|---|---|---|---|
| XB10_HOST.ps1 | `cde7eee5a3f6b85dcb25cba021f34904bf9c22ecac0f0ae86538866598b54f96` | `a32dced6fa64c0ed3d76fb68897c68543a1d3a48ce937ff1c1637035f2923286` | `cde7eee5a3f6b85dcb25cba021f34904bf9c22ecac0f0ae86538866598b54f96` |
| XB10_HOST.md | `3e2a0656ab168fce2e57b609fa99daabc68359f8e9ad66a2341d647c51dbd369` | `6108f85c3db189707c5c069ceb48b3871a5c78ee67077b93f75a71bc2322028a` | `3e2a0656ab168fce2e57b609fa99daabc68359f8e9ad66a2341d647c51dbd369` |

## Verification

The exact supplied shim-function harness runs in a fresh child process for each case. Its sentinels exist only in those children. The dirty-tree shim stops the script before any node/python command. Both dry-run directories stay empty, and no owner OLED JSON is present under the evidence directory.

| Case | OLED input | Thrown message | git | node | python | heldPrev | afterPrev |
|---|---|---|---:|---:|---:|---:|---:|
| base | (default) | Owner must confirm OLED Care off. | 0 | 0 | 0 | null | null |
| default | (default) | Tracked candidate must be clean. | 1 | 0 | 0 | 2147483651 | 2147483648 |
| off | off | Tracked candidate must be clean. | 1 | 0 | 0 | 2147483651 | 2147483648 |

| Check | Result | Evidence |
|---|---|---|
| Failing-first | Exact old OLED error before git; new fixed-behavior test fails on the backed-up base | `dry-base.json`, `regression-base.tap` |
| C1 parse | PASS; parser errors = 0 | `parse.json` |
| C2 default/off | PASS/PASS; both fixed-behavior regressions pass; held/released values shown above | `dry-default.json`, `dry-off.json`, `regression-default.tap`, `regression-off.tap` |
| C3 PlanOnly | PASS; three lines contain `"--oled-care","unknown"`; same-process native type is False | `plan.txt`, `plan_type.txt` |
| C4 literals and diff | PASS; ps1 old-error/owner_oled counts 0/0; md off/unknown/switch-off counts 0/2/0; ps1 +6/-3, md +3/-3 at lines 13,20,21 | `checks.json`, `applied.diff`, `applied.numstat.txt` |
| A1 | PASS; base failure reproduced and patched default/off cases pass | Dry-run evidence above |
| A2 | FAIL; the validated candidate was restored to the accepted pre-images under the stop rule | `post-hashes.json`, `final-rollback-hashes.json`, final hash audit |
| A3 | PASS; C1/C3/C4 pass on the tested candidate | Checks above |
| A4 | PASS; repository changes are this report and the EOF knowledge block only; additional artifacts stay under $E | `scope.json`, `repo-stat.txt`, `repo-status.txt`, `evidence-list.txt`, `self_review.md` |

PlanOnly final line: `OLED Care left on; display held awake during the run; Pixel Shift does not affect canvas captures.`

The first diff invocation used the repo worktree's local `core.autocrlf=false`, so the expected LF-to-CRLF script image appeared as +125/-122. Both files were restored and the original hashes verified immediately. The comparison-tool context was corrected to `C:/Users/Admin/hp-world-work`, the nonrepository directory required for applying the host patch. Its existing Git conversion settings compare the unchanged accepted images as +6/-3. The exact patch was reapplied after repeating the guards. First-attempt evidence and rollback hashes are preserved in `first-attempt/`; diagnostics record the comparison context. No whitespace-ignore option or alternate image was used for acceptance.

## Selected tests and final audit

Command: `node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base 86e74a258e4a892d9d9659740310d4393d950f3c --run --no-cache --test-timeout 300000`. Its JSON preview must remain `full=false`; the complete suite is not run. Temporary output is redirected under $E, and optional browser checks use absent executable/module paths.

`TEST_SELECT pass=175 fail=65 files=19 ms=1125659 skip=18`

Validation blocker: selected tests failed (65 failures, I1e timeout); host files restored. The I1e timeout cleanup fixture left its Node worker and two fixture descendants alive for about 660 seconds. That case declares a 20-second timeout and its child helper requests 1.5 seconds; the selector was also invoked with a 300-second default test timeout. The worker was marked failed by terminating that worker first, then cleaning only the two verified descendants; this intervention is recorded in `test-select-intervention.json` and does not count as a passing test. The failing test/source paths are outside the write set, so they were not changed. Final host restoration was guarded against active use and intervening changes (`guards-before-final-rollback.json`, `final-rollback-hashes.json`).

Failed selector files:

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

Other failures include a missing local build dependency (`esbuild`) in release-planning tests. The complete diagnostics are preserved in `$E/test-select.log` and its stderr companion.

The new regression is `$E/gboled_regression.test.mjs`: expected failure against `$E/pre/XB10_HOST.ps1`, then one passing case each for the tested patched default and explicit off inputs. Exact child commands, timeouts, PIDs and exits are in `commands.jsonl`.

The final audit records the required brand scan, noibo contract precheck, fixed-base diff and untracked scope, EOF-only append, both live host hashes, empty dry-run directories, and absence of surviving PowerShell children in `self_review.md` with per-check evidence. No capture, GPU job, browser, lock acquisition, OS setting write, remote operation or push is performed.

## Full applied diff

`git diff --no-index` is run from `C:/Users/Admin/hp-world-work` against each backup/live pair. The complete combined `$E/applied.diff` is included verbatim:

```diff
diff --git "a/C:\\Users\\Admin\\hp-world-work\\jobs-out\\GBOLED\\pre\\XB10_HOST.ps1" "b/C:\\Users\\Admin\\hp-world-work\\phaseD\\jobs\\XB10_HOST.ps1"
index 7970152..bff2fb2 100644
--- "a/C:\\Users\\Admin\\hp-world-work\\jobs-out\\GBOLED\\pre\\XB10_HOST.ps1"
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
diff --git "a/C:\\Users\\Admin\\hp-world-work\\jobs-out\\GBOLED\\pre\\XB10_HOST.md" "b/C:\\Users\\Admin\\hp-world-work\\phaseD\\jobs\\XB10_HOST.md"
index 8068ae9..983df26 100644
--- "a/C:\\Users\\Admin\\hp-world-work\\jobs-out\\GBOLED\\pre\\XB10_HOST.md"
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
```

## Rollback

Before rollback, repeat the Work 0a in-use guard and compare both live hashes with this report. Stop if a capture is active or either file has changed since this run. Then run in PowerShell and verify the pre-image hashes in the table:

```powershell
Copy-Item -LiteralPath 'C:/Users/Admin/hp-world-work/jobs-out/GBOLED/pre/XB10_HOST.ps1' -Destination 'C:/Users/Admin/hp-world-work/phaseD/jobs/XB10_HOST.ps1' -Force
Copy-Item -LiteralPath 'C:/Users/Admin/hp-world-work/jobs-out/GBOLED/pre/XB10_HOST.md' -Destination 'C:/Users/Admin/hp-world-work/phaseD/jobs/XB10_HOST.md' -Force
Get-FileHash -Algorithm SHA256 -LiteralPath @('C:/Users/Admin/hp-world-work/phaseD/jobs/XB10_HOST.ps1','C:/Users/Admin/hp-world-work/phaseD/jobs/XB10_HOST.md')
```

## Orchestrator follow-up (not done here)

- Replace only the OLED sentences in `XB10h1.md:25` using Diff 2.
- Add GBOLED to the dependencies of `"XB10h1"` in `deps.json`.
- Correct the stale note in `APPROACH_XB10.md:80`.

STATUS: NO-GO: selected tests failed (65 failures, I1e timeout); host files restored
