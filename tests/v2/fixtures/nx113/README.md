# NX113 synthetic capture generator

`generate.mjs` builds JSONL v1 through the actual exported `parseV2BotLine`.
Positive rows are never handwritten JSONL. Negative tests deliberately corrupt a
previously validated capture. Generated files belong in disposable test directories
or external evidence, never in Git.

The public deterministic fixture key is synthetic test data. Actor and receipt
tokens have the producer's HMAC shapes and are scoped by runId. Component hashes
form the same ordered source projection as the producer. The base SHA is synthetic,
not a claim about a measured server. Run metadata explicitly says synthetic.

Defaults cover it/vua/cham/u18 with one actor per cohort, sequential timestamps,
nonzero committed wallet entries, independent actor reconciliations and a terminal
stop. Opening balances, seed grants, active credits, applied passive receipts, till
transfers, living debits, refunds and purchases remain separate. Requested passive
amounts intentionally exceed applied amounts. Retry/refusal actions carry no money.

The default active credit of 100000, living debit of 20000 and Cham passive credit
of 30000 are arithmetic controls, not live measurements, wage formulas, prices or
tuning proposals. `life_drink` is a sourced living debit; combined `v2_daily_cost`
cannot supply a living-only split because the producer omits home/place/staff kind.
The extra opening balance funds the existing 30M front-buy/refund control.

Every fixture passes only its declared financial input scope. Missing independent
milestone, ownership state, U18 policy, day-120 and queue observations remain
UNMEASURED. No fixture provides empirical B1 approval.
