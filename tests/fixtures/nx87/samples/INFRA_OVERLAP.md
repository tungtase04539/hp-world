# INFRA_OVERLAP — keep two box jobs from editing the same files at the same time

You work on the HOST (trusted lane) in a throw-away worktree; the code you write lives OUTSIDE git under C:/Users/Admin/hp-world-work/phaseD/
(orchestration scripts). Never push/deploy; never touch C:/Users/Admin/hp-world, other worktrees or containers. Read
C:/Users/Admin/hp-world-work/phaseD/box/overflow.mjs, C:/Users/Admin/hp-world-work/phaseD/stallwatch.mjs and depsd.mjs first (style, paths, SSH
to the two VPS, queue folders queue-vps/, queue-vps2/, queue2/, jobs/queue/, the .job/.sent/.running/.done states and WAIT_LOG gating).

## Goal
Merge conflicts and rework happen when two jobs that run in parallel edit the same files. Specs list the files each job may change (an allowlist /
"Writes" / "Files you may edit" section; formats vary — look at 10+ specs in C:/Users/Admin/hp-world-work/phaseD/jobs/*.md to learn them).

## Build `C:/Users/Admin/hp-world-work/phaseD/overlap.mjs` (background daemon, every 5 min)
1. Parse the editable-file set of every job that is RUNNING or READY (gate satisfied, not started) on any lane (globs allowed; normalise paths).
   If a spec has no parseable allowlist, treat it as unknown and never block it (log once).
2. For a READY job whose set intersects a RUNNING job's set: hold it — on the lane where it waits, rewrite its queue file's WAIT_LOG to also require
   `^(BOXQ|HOSTQ)_DONE \S*-?<running tag> ` (VPS: over ssh with an atomic temp-file + mv; laptop: local). Log
   `OVERLAP_HOLD <ready> behind <running>: <up to 5 shared paths>` to final_gate.log. Never hold a job behind itself, its twin (…B), or a job it
   already depends on; never create cycles (if A waits on B, B must not wait on A); never touch a job that is .running.
3. Release is automatic (the WAIT_LOG condition becomes true when the other job finishes); log `OVERLAP_RELEASE`.
4. A dry-run flag `--dry` that only prints decisions. Unit tests (node --test) for the allowlist parser on real specs and for the cycle guard, in
   C:/Users/Admin/hp-world-work/phaseD/tests/overlap.test.mjs.
Do not start the daemon yourself. When done write C:/Users/Admin/hp-world-work/jobs-out/INFRA_OVERLAP/INFRA_OVERLAP_REPORT.md (design, parser
coverage on the current specs: how many parsed / unknown, dry-run output against the current queues, test results) ending with `STATUS: GO` or
`STATUS: NO-GO: <why>`.

## CONTINUATION (05/11 23:55 — moved from 9Router to x20, 9Router out of weekly quota)
An earlier run stopped part-way. Inspect what already exists (the files this task names under C:/Users/Admin/hp-world-work/phaseD/ and any report draft), verify it, finish what is missing, run the tests, then write the report.

