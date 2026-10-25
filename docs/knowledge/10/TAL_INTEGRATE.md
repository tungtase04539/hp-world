# TAL-INTEGRATE — 26 October 2026

- Merge order: d-tal-a, d-tal-b, d-tal-bal, d-tal-core, d-tal-group, d-tal-roles, d-tal-story (already ancestor), d-tal-ui. No textual conflicts. tonghop has no S30 commit at integration time.
- Unapplied migrations 190/191 now use uncapped XP/new level thresholds and an applied respec journal. Respec validates, debits D1, replaces nodes, writes journal and receipt in one transaction; retry reads the receipt before revision checks. Do not restore the old delayed-respec schema.
- Shared threshold is 100L+40L(L-1); level/points stop at 20 while XP continues. Every 3000 XP above 17200 earns cosmetic bound mastery. Daily XP is statistics, not a cap. Exact interval accounting and late bonus upgrades retain source-day attribution.
- Group bonus uses distinct verified human account IDs, prior guild membership and four distinct mission roles. Percentages add up to 100%. A later stronger proof credits only the missing difference for overlapping intervals. D10 monetary/merit rules remain separate.
- TAL-STORY was withdrawn. Do not import its absent overlay/strings. Canonical claimed chapter milestones unlock branches; chapter one allows a free first branch choice. Historical claims reconcile idempotently without retroactive XP. No story scenes were inserted.
- Reviewed node text lives in A/B catalogs; shared branch and role titles are in js/shared/talent/text.js. Keep IDs/effects unchanged when changing copy.
- Full acceptance remains open: production adapters for all exclusive roles/group gameplay, ordinary party/guild activity evidence, and S30 source integration are not completed by this commit. See phaseD/talent/TAL_INTEGRATE_REPORT.md. Missing authorities fail closed; module fixture tests are not real gameplay certification.
- Pages builder reads committed Git objects, not working files. Commit/amend before validating its import closure; otherwise it reports already-fixed imports from the prior commit.
