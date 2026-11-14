# OPS_PUBNQOC

NQOC is **not published**. The reusable script is installed at `C:/Users/Admin/hp-world-work/phaseD/publish_bundle.sh`, with its source and regression test in the `fix/OPS_PUBNQOC` worktree.

Both the dry and real invocations validated the approved bundle, then stopped before any ref update:

```text
BUNDLE_OK 12 files 101238848 bytes tar_sha256=0213e176279e8496dfc111c103749e6af429d13632baf0a81f17355c34171b2d
Mac noibo lacks laptop noibo: STOP (wait for mig_repo_sync)
ERROR: Mac preflight failed before ref updates
```

The Mac's configured repository is `/Users/macstudio/hp-world`. Its `noibo` is `3f9b2c2db091716b68e27d3ff288ad00defce11a`, a November 10 migration commit, and does not contain the laptop baseline. The canonical Mac root `node_modules` directory is also absent; server dependencies and Homebrew Node are present. These checks were read-only. No Mac checker worktree or production pin was changed.

| Endpoint | Final assets-storage |
|---|---|
| Laptop | `23545943032b3dbdb0c66c1fcd4019b8ca086d08` |
| Mac | `23545943032b3dbdb0c66c1fcd4019b8ca086d08` |
| VPS1, `git ls-remote` | `23545943032b3dbdb0c66c1fcd4019b8ca086d08 refs/heads/assets-storage` |
| VPS2, `git ls-remote` | `23545943032b3dbdb0c66c1fcd4019b8ca086d08 refs/heads/assets-storage` |

OLD is `23545943032b3dbdb0c66c1fcd4019b8ca086d08`. NEW was not created: the preflight stops before tree construction. There are **zero** `ASSETS_PUBLISHED NQOC ` lines. The publication lock was released. No rollback was necessary because no real ref changed. The laptop checkout remains `dot3`; no origin push or deployment occurred.

The exact twelve manifest paths are new in OLD. All GLB hashes, byte counts, raw glTF magic, version, declared lengths, and per-file size limits pass. Tar and manifest bytes also match the Mac copy. Acceptance uses the existing `DECISION NQOCFU` line, with the tar hash bound to `NQOCFU_BUNDLE`; the four signed-Y Walk gates are accepted as instructed and drape remains body-only.

`check_assets` did **not** run on the real Mac because its required preflight failed. Disposable-repository regression tests exercise baseline/proposed checker execution and rollback independently; these are not presented as a real Mac check.

Commands executed from Git Bash:

```bash
W=C:/Users/Admin/hp-world-work
EV=$W/jobs-out/NQOCFU/mac/evidence
timeout -k 10s 1200s bash "$W/phaseD/publish_bundle.sh" --dry NQOC "$EV/nqoc_assets.tar" "$EV/NQOC_MANIFEST.json" 12
timeout -k 10s 1800s bash "$W/phaseD/publish_bundle.sh" NQOC "$EV/nqoc_assets.tar" "$EV/NQOC_MANIFEST.json" 12
timeout -k 10s 1500s node "$W/box-attach/primer/test_select.mjs" --base 7b0a9ffce026c19d9e98711dca8bd7bd0aedf922 --run --test-timeout 900000
```

Read-only SSH checks verified Mac refs/source/dependency paths and compared tar/manifest hashes. Both VPS queries used their existing `vpssync*.sh` SSH/URL conventions. Syntax checks used `bash -n`, `node --check`, and `git diff --check`. Individual fixture runs verified successful publication, parent/addition integrity, and retry refusal. The new dry regression fails against the actual base because that base has no publish script (`new-test-on-base.log`, exit 1).

The moving `noibo` advanced during this job. Its new changes would force the selector into the prohibited full suite, so the run pins the worktree's original base `7b0a9ffce026c19d9e98711dca8bd7bd0aedf922`. This selected 62 of 1778 files with `full=no`. The full suite was never run.

Selector result (exit 1):

```text
TEST_SELECT pass=695 fail=111 files=62 ms=1014427 skip=33
```

The selector did not pass. Its existing-test failures are recorded in [test-select.log](evidence/test-select.log); no claim is made that the full test environment is healthy. The publish regressions passed except the acknowledgment-loss case, whose process had loaded an earlier fixture that injected permanent fsync errors. The corrected one-shot acknowledgment-loss regression passed separately: **1 pass, 0 fail** in [focused-ack-final.log](evidence/focused-ack-final.log). It verifies both refs remain NEW and the success record appears exactly once after re-syncing the log. The other covered publish scenarios include dry/no-ref behavior, unsafe archives, hashes/GLB headers, parent drift, proposed checker rejection with both refs restored, successful pure additions, and retry refusal.

Evidence: [dry invocation](evidence/host-dry.log), [real invocation](evidence/host-real.log), [final refs/log count](evidence/host-final-state.log), [VPS1](evidence/VPS1-final-ls-remote.log), [VPS2](evidence/VPS2-final-ls-remote.log), [bundle validation](evidence/bundle-validation.json), [Mac hashes](evidence/mac-bundle-sha256.log).

Usage for the next four-file bundle, after the required Mac source/dependency synchronization and its own acceptance report are ready:

```bash
timeout -k 10s 1200s bash C:/Users/Admin/hp-world-work/phaseD/publish_bundle.sh --dry NQOCW "$NQOCW_TAR" "$NQOCW_MANIFEST" 4
timeout -k 10s 1800s bash C:/Users/Admin/hp-world-work/phaseD/publish_bundle.sh NQOCW "$NQOCW_TAR" "$NQOCW_MANIFEST" 4
```

Set the two variables to the actual next-bundle paths and supply the matching tar `.sha256` sidecar. The script derives OLD from the latest published log line, verifies both machine refs, adds only new paired full/lite paths, and appends/prints its own single success line. A previously published TAG is refused. Do not append a second line manually.

STATUS: NO-GO: Mac noibo lacks the laptop baseline; no assets refs or publication log changed.
