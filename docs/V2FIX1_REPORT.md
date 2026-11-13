# V2FIX1 — one v2 network binding

BASE: `bf2da305631605b4e6e8d0a0a6f0f0b15cde3e99`.
Branch: `mac/V2FIX1`. Implementation commit will be recorded after commit.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/V2FIX1`.

The client resolves one frozen `{kind, account}` binding. Enabled sessions use
the device store unless an online account is known and `net.cfg.v2 === true`,
or the existing QA gate permits `qa=1&v2server=1`. No HTTP capability probe is
sent. Disabled helpers retain legacy network selection. V2_DEFAULT stays false.

| Enabled | Net/account | Declaration | Binding |
|---|---|---|---|
| yes | null, idle, solo, or online without account | any | device / solo |
| yes | online with account | absent | device / solo |
| yes | online with account | resolved config v2:true | server / account |
| yes | online with account | qa=1, v2server=1, qaAllowed | server / account |
| no | any | any | helper behavior follows the legacy net identity |

Generations rebind once per changed binding. Device idle/Online/guest/sign-out
transitions retain producers. Social enabled, lazy readiness/current checks and
the existing frame hook detect changes; the frame observer stops after the
first settled net mode. Readiness follows the current generation, including a
superseded preflight and a manual retry after transient startup failure.
NPC80 keeps the first-render pool and rebinds its backend. Page teardown owns
permanent disposal. Phone callbacks capture their generation, HTTP client and
abort signal; managed views re-initialize when their generation changes.

The local NPC receipt namespace is preserved from the existing device
character. A local character change can retire a local receipt lease before
networking joins; guest HUD changes after joining cannot change that namespace.
This prevents losing existing local NPC gifts/help progress while transport is
bound to device / solo.

Census: 136 hits — 76 transport/identity, 2 clock, 58 legacy. Every transport
read is converted or scoped to the Shop4 path. The unchanged world `ctx.solo`
is produced by the binding, independent of the legacy phone context. ClockSync
reads and legacy interiors/apps remain on their existing authorities.

Device origin uses dot3q's existing createSoloOrigin authority through the I1
solo facade. If that authority is not ready, origin settles unavailable with
`reason: device_origin_not_ready` and first-hour step none. Server binding uses
onlineOrigin. A stale server origin is not reused by a device generation.
Missing adapters and unavailable routes render a bilingual kit EmptyState,
without an ErrorChip retry loop. CAPS.V2 is advertised only for server binding.

Verification in progress:

- Source precondition: 16 checks passed (`requires.json`); attachment patch applies.
- Base-red first regression: current() becomes false after title-screen Online.
- New regression: 12 tests, including real NPC80 visibility, persistent store
  re-use, phone rebind, preflight race, transient retry and missing adapter.
- Named required static group: 222 passed, zero failed/skipped before commit.
- Additional lifecycle/fixture group: 610 passed, zero failed/skipped.
- Selector requested FULL because of a shared test fixture. Full suite is
  forbidden; SELECTOR_FULL_SKIPPED uses each file's dependency/name selection
  before FULL expansion plus the named regression list. Final footers pending.
- Pinned-base full v2 comparison and flipped-tree static/browser checks pending.
- Two CPU browser pilot attempts did not settle before Start; retained logs
  show missing local actor/horizon assets. No browser or GPU PASS is claimed.

V2FIX1_MODES: solo UNMEASURED online_v2off UNMEASURED unreachable UNMEASURED online_v2on_device UNMEASURED online_v2on_server UNMEASURED

Incidental edits are existing test transport fixtures declaring their server
binding, source pins for replaced behavior, and one import census count. Each
file changes at most ten lines; the final report will list the full inventory.
The supplied harness copies only rewrite the old wt_flip root:
`/Users/macstudio/hp-world-work/jobs-out/V2DEFb/wt_flip` →
`/Users/macstudio/hp-world-work/jobs-out/V2FIX1/wt_flip`.
The separate acceptance runner and isolated server harness are evidence files;
their diffs are retained. No server source is changed.

## V2FIX1 (2026-11-14)

A network Online bit is not a feature transport declaration. Bind the feature
once to its actual authority; version readiness by that binding, retain shared
render producers across changes, and prevent late UI callbacks from using the
next account. Preserve local receipt identities independently of online HUD
identity. Treat unavailable adapters as settled state, and reserve retry UI for
recoverable failures. Missing browser assets are missing evidence, not a pass.

STATUS: NO-GO: verification pending
