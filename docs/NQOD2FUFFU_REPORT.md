# NQOD2FUFFU — graduation stole and fallback cap look check

Pinned base: `02a93d0a0d53bb911fc4a6b4700e567a6bc37d9e`. Branch: `mac/NQOD2FUFFU`.
Code commit: `ce398093d`. Evidence directory E: `/Users/macstudio/hp-world-work/jobs-out/NQOD2FUFFU`.

## Result

The old shader compiled and retained the cap, but its burgundy panel extended broadly across the upper chest and sleeves. Only the permitted shoulder Vector4 and feather were tuned: half-width `.14h → .13h`, lower edge `.77h → .79h`, height `.07h → .055h`, feather factor `.15 → .30`. The final band sits nearer the shoulders and back below the neck, with a broader soft transition into the navy cloth. Colour remains `#7a1e2a`; smoothstep and the cloth mask remain in place.

## Native GPU evidence

Both primary captures ran on darwin/arm64 with `GPU=1` through `node tools/qa/gpulock.mjs run --`, headless Chrome and native `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. No software renderer, D3D11, install or external network fetch was used.

The viewer runs the shipped `makeN1Player` offline-failure path, `createNqUniform().setLook('cn')` and the real registered regalia factory. Eight cases per capture cover T1/Lambert and T3/Standard, male/female, with `n1Fallback` and with the optional override API removed. All cases use the procedural fallback body. This is an isolated lit appearance check, not a complete Meshy gown, whole-world or performance certification.

- `base/` and `final/`: 32 PNGs each; front/back full-body and shoulder close-ups for every case. Every PNG is exactly 1170×2532 from a 390×844 CSS viewport at DPR3.
- `base/summary.json` and `final/summary.json`: eight successful cases each, 24 linked programs each with all attached shaders compiled; zero console/page errors, HTTP errors or external requests. Every case reports shader mode and a visible real mortarboard/cap socket.
- `frames.html`: before/after review gallery. Representative final frames: `final/T1-male-n1Fallback-front.png`, `final/T1-male-n1Fallback-back-detail.png`, `final/T3-female-no-api-front-detail.png`.
- `evidence.json`: source and frame SHA-256 values, renderer identity, capture counts and visual review. Reproducer: `look_check.mjs` with `look_view.html`; command logs: `gpu-base.log`, `gpu-final.log`.
- `final-verified/`: an additional eight-case GPU pass asserts the live uniform colour is `0x7a1e2a`; all 32 PNG hashes equal the reviewed `final/` images. Zero console/page errors and all programs linked. Log: `gpu-final-verified.log`.

## Tests

`tests/nq/nqod2fuffu_stole.test.mjs` self-loads `tests/net/register.mjs` as its first statement and dynamically imports repository modules. It evaluates the actual scalar coverage emitted by both shader hooks at chest, shoulder, neck and sleeve points, including progressive edge blending, front/back coordinates, cloth weights, graduation gating and burgundy colour.

- Required existing files plus the new regression: **18 pass, 0 fail, 0 skip** in plain mode and again with `--import ./tests/net/register.mjs`. Logs: `final-plain.log`, `final-preload.log`.
- Fails-on-base: the identical new regression fails **2/2** on the unmodified pinned-base shader, at `upper chest below the shoulder band remains navy`; both plain and preload modes. The isolated module fixture retains exact base bytes and unchanged dependencies. Logs: `fails-on-base-plain.log`, `fails-on-base-preload.log`; provenance: `base-check-provenance.json`.
- The required selector completed with **4460 pass, 25 fail, 435 files, 21 skip/todo**. All 25 failures reproduce on the pinned base; none is introduced by this deliverable. The full suite is prohibited and was not run. Raw selector exit: 1 (the base/env failures below).

```text
TEST_SELECT pass=4460 fail=25 files=435 ms=2930269 skip=21
```

The exact required selector command completed under a 150-minute outer timeout:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 02a93d0a0d53bb911fc4a6b4700e567a6bc37d9e --run
```

It selected 436/1797 files with `full=no`; the Mac quarantine emits `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` for its Linux `/proc` cleanup fixture (base/env; Linux CI reruns it). No manual selector exclusions were added. Adding this report retains exactly the same selection in `select-final-plan.json`.

Pinned-base comparisons are recorded in `base-selected-comparison.json` and the `base-*.log` files. All 25 failure cases have matching pinned-base failure points, error messages and assertion values: 7 root/net, 7 v2, 4 Pages, 3 school-pack and 4 server. There are zero unclassified failures. These cover Linux prctl and `/proc` requirements, existing mapdata/transport pins, source-text refusals, the deferred texture assertion and the school-pack literal-storage oracle. Baseline source lives at the exact pinned commit in E's detached `pinned-base/` checkout. No unrelated oracle was changed.

Server comparisons also reproduce the I1a `/work` restart fixture and I1e `/proc/self/task/<pid>/children` check (`base-server-i1a.log`, `base-server-i1.log`). Both NX140 negative-control failures reproduce at `minimizedReplay.verified` assertions on the base. Their verification is intermittent: first base run 1 pass/1 fail, base repeat 0/2, candidate repeat 1/1; all original failures and successful repeats are retained in `base-server-nx140*.log`, `candidate-server-nx140-repeat.log` and `nx140-base-candidate-evidence.json`. No gateway test or implementation was changed.

The existing I1e `/proc` failure left two interval fixture children alive. Only candidate PIDs 28740/28726 and base-comparison PIDs 55944/55943 were signalled, after verifying each live parent chain to this session's command owner and its cwd inside this worktree or E. Evidence: `process-audit.json`, `owned-fixture-cleanup.json`, `base-i1e-lifecycle.json`. No unrelated process was signalled.

## Scope and incidental edits

Runtime edits are confined to the two permitted lines in `js/nq/role/uniform.js`. Added the regression, this report and the required knowledge note. `scope-check.json` proves the exact two replacements and unchanged required test/css bytes. `css/nq.css`, Activities tabs and the chess Board host API are unchanged. Incidental: none.

## Test oracles updated

None. Both required existing test files are unchanged.

No push, deployment, release, server restart, child agent or credential access. Only this job's branch was committed.

STATUS: GO
