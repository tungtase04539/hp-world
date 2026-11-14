---
title: 'OPS_PUBNQOC: publish the accepted NQOC asset bundle'
type: chore
created: '2026-11-14'
status: in-review
baseline_commit: '7b0a9ffce026c19d9e98711dca8bd7bd0aedf922'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="User explicitly authorized the full publish procedure and supplied its constraints">

## Intent

**Problem:** The accepted NQOCFU bundle has not been added to assets-storage. Its old dry commit has the wrong parent, so publishing it directly would discard newer assets.

**Approach:** Generalize the proven NPCQB host publish procedure into a reusable Bash script. Validate the supplied archive and manifest, add its blobs through a temporary Git index onto the latest published tip, synchronize Mac storage, run the Mac asset checker at the proposed pin, observe VPS synchronization, and record exactly one successful publication.

## Boundaries & Constraints

**Always:** Use `set -euo pipefail`; use bounded commands; require local and Mac asset refs to equal the most recent ASSETS_PUBLISHED commit; for NQOC require parent `23545943032b3dbdb0c66c1fcd4019b8ca086d08`. Accept the existing `DECISION NQOCFU` as authority despite the report's four signed-Y Walk failures. Preserve body-only drape handling. Verify tar SHA-256, manifest bytes/hashes, GLB version/magic and declared size, each file below 100 MB, exact file count, new paths, and full/lite pairing. Preserve existing trees unchanged.

**Ask First:** Any change to the accepted asset content or parent policy requires a new owner decision; routine implementation and the prescribed publish are already authorized.

**Never:** Switch or check out the laptop primary repository; write noibo, dot3, or production JS; push GitHub origin; deploy; print secret material; run the full suite. Only modify the pin inside an owned temporary Mac checker worktree without committing.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|
| Dry run | Valid new bundle and matching published tips | Verified proposed NEW, pure additions diff, no changed refs or log | Remove temporary extraction/index safely |
| Publish | Valid bundle, clean asset ref availability | Both asset refs become NEW; Mac checker baseline and proposed pin pass; one publication line | Any mandatory failure rolls changed refs back with compare-and-swap |
| Duplicate | Existing publication for TAG | Refuse before writing refs | Preserve log and refs |
| Invalid bundle | Wrong hash, malformed/duplicate/traversal archive entry, unexpected file, invalid GLB, collision | Refuse before refs change | Report exact validation reason |
| Drift | Published tip differs from local or Mac asset ref | Stop | Never overwrite another publisher |
| VPS lag | VPS does not reach NEW within bounded observations | Publish with observed pending/unreachable state | VPS is nonblocking; retain actual ls-remote output |

</frozen-after-approval>

## Code Map

- `phaseD/publish_bundle.sh` — reusable tracked script, installed at the same path under the host work root.
- `tests/tools/publish_bundle.test.mjs` — isolated Git/archive and failure regression tests; no real host network or refs.
- `C:/Users/Admin/hp-world-work/jobs-out/NPCQB/PUBLISH_PLAN.md` — authoritative §0–§9 procedure.
- `C:/Users/Admin/hp-world-work/phaseD/final_gate.log` — publication and acceptance authority.
- `tools/check_assets.mjs` — run only on Mac in an owned temporary worktree.
- `phaseD/box/vpssync.sh`, `phaseD/box/vpssync2.sh` — SSH and repo URL conventions; observe rather than invoke the daemons.

## Tasks & Acceptance

**Execution:**
- [x] `phaseD/publish_bundle.sh` — implement validation, plumbing, dry mode, Mac synchronization/checking, rollback, bounded VPS observation, attachments, and unique success log.
- [x] `tests/tools/publish_bundle.test.mjs` — exercise public script behavior using small synthetic GLBs and disposable repos, including no-mutation refusals and rollback. Selector recorded; final acknowledgment-loss rerun passes.
- [x] `C:/Users/Admin/hp-world-work/phaseD/publish_bundle.sh` — installed the reviewed script, attempted NQOC dry then real, and retained evidence under `jobs-out/NQOC/publish`. Both attempts STOP at the required stale-Mac-source preflight before ref updates.
- [ ] `C:/Users/Admin/hp-world-work/phaseD/final_gate.log` — verify exactly one prescribed NQOC publication line and both asset refs at NEW.

**Acceptance Criteria:**
- Given the accepted 12-file NQOC archive, when published, then NEW has exactly OLD as parent and its diff is exactly twelve A records matching the manifest.
- Given successful publication, when checking evidence, then baseline and proposed-pin check_assets logs both succeed on Mac and the VPS observations are reported accurately.
- Given any mandatory failure after a ref update, when exiting, then every ref changed by this invocation is restored to OLD without clobbering unrelated updates and no publication line remains.
- Given the reusable command, when supplied a later four-file bundle, then it derives the current published parent and manifest paths without hardcoding NQOC's twelve filenames for other tags.

## Spec Change Log

- Review patches preserve the supplied intent: added exact publication-receipt recovery, Mac cancellation fencing, immutable origin-SHA fetching, strict raw GLB headers/chunk checks, and cleanup of uncommitted success metadata. The Mac source/dependency preconditions remain enforced; publication and the required final log line are still incomplete.

## Execution Result

The real bundle validates and has twelve new paths under OLD. Mac noibo is still the November 10 migration tip and lacks the laptop source; root Mac dependencies are absent. Both final invocations stop before refs change. All four assets-storage endpoints remain OLD, the laptop stays on dot3, and no NQOC publication line exists. See the host report at `C:/Users/Admin/hp-world-work/jobs-out/OPS_PUBNQOC/REPORT.md`.

`TEST_SELECT pass=695 fail=111 files=62 ms=1014427 skip=33`. The selector failed; the corrected acknowledgment-loss regression passes separately. No full suite ran. Status remains in-review because the real publication is blocked, not completed.

## Design Notes

The user supplied concrete authorization for implementation, dry run, real publication, and logging, so no extra approval checkpoint is needed. Script settings must allow disposable test repos and an SSH stub while defaults target the host paths. Remote changes use CAS update-ref after transferring objects; origin is read-only. Preserve evidence instead of deleting logs. Remove node_modules symlinks with plain unlink only before worktree cleanup.

## Verification

- `timeout -k 10s 900s node --test tests/tools/publish_bundle.test.mjs` — new focused regression passes; run it against a base snapshot to show failure before implementation.
- `timeout -k 10s 1500s node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base 7b0a9ffce026c19d9e98711dca8bd7bd0aedf922 --run --test-timeout 900000` — selected tests only; record the TEST_SELECT line. Pin the actual worktree base because the moving noibo tip introduces unrelated changes that force the forbidden full suite.
- `timeout 1200s bash C:/Users/Admin/hp-world-work/phaseD/publish_bundle.sh --dry NQOC TAR MANIFEST 12` — no changed published refs.
- `timeout 1800s bash C:/Users/Admin/hp-world-work/phaseD/publish_bundle.sh NQOC TAR MANIFEST 12` — published and logged once, or rolled back.

## Suggested Review Order

- Start with the reusable command and required publication authority.
  [publish_bundle.sh:1](../../phaseD/publish_bundle.sh#L1)
- Inspect exact bundle validation before any refs change.
  [publish_bundle.sh:389](../../phaseD/publish_bundle.sh#L389)
- Check the enforced Mac source gate responsible for this NO-GO.
  [publish_bundle.sh:493](../../phaseD/publish_bundle.sh#L493)
- Review receipt recovery and serialized Mac ref operations.
  [publish_bundle.sh:149](../../phaseD/publish_bundle.sh#L149)
- Follow executable dry-run and lost-acknowledgment regression coverage.
  [publish_bundle.test.mjs:191](../../tests/tools/publish_bundle.test.mjs#L191)
