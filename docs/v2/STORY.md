# Shared story contracts — G18a

Version 1, 2026-11-05. This is the pure shared half of G18. G18c supplies server persistence/authority; G18b supplies the client and solo adapters. Both import these functions. No new quest system, live import, migration, coordinate or release-date gate is introduced.

## Inputs and loading

Load `content/v2/origin/story_files.json` for the exact 12 chapter paths, 40 sorted side paths and 8 sorted task paths. Read authored G13 files without rewriting them. Pass `{economy, jobs, ranks, origins, npc_index}` to the shared functions; `origins` is `content/v2/origin/origins.json`. The optional `npcs` array accepts original G13 profiles and uses G0 `fromInterimNpc`. All exports and successful structured results are frozen; inputs are not mutated. Content conversion throws on unsupported formats, malformed IDs, collisions and unmapped job IDs. Rule predicates return false for unknown facts; absent origin lookups return null/empty lists. Numeric quotes return zero on invalid inputs.

`originRow(tables,id)` joins narrative metadata with the authoritative economy row. `bonusGroups`, `starterItems`, `knownNpcs` return independent frozen values. `originBonusActive(tables,{origin,jobId,playedSinceChoiceS})` checks the actual v2 job group and the economy's played-hour boundary. Unknown/negative/nonfinite elapsed time earns no bonus. Every job remains open to every origin. The host must persist the one-time choice, split XP intervals at the expiry boundary and never reset old balances or progress. The choice supplies no permanent modifier.

## Conversion and IDs

`convertChapter(chapter,tables)`, `convertSide(side,tables)`, `convertTasks(taskFile,tables)` return `{quests,dialogues}`. One quest represents one authored scene or task template. Main/side/daily quests repeat once/once/daily respectively. All generated identities are lowercase and match `^[a-z0-9_.]{1,96}$`; collisions throw, including case-fold collisions. No truncation, lossy slugging or automatic renaming is permitted.

| Entity | Identity |
|---|---|
| Main scene quest | `v2story.<scene id>` |
| Side scene quest | `v2side.<scene id>` |
| Daily template quest | `v2vp.<template id lowercased>` |
| First dialogue segment | `v2d.<scene or template id>` |
| Subsequent dialogue segments | `v2d.<scene or template id>.part<N>` |
| Authored line / choice / option | Its original ID, lowercased |
| Action step / narrative step | `<scene or template id>.step<N>` / `.read<N>` |
| Multi-target talk branch | `<step id>.npc<N>` |
| Synthetic note / heading / continue | `.note.<beat path>`, `<dialogue id>.entry`, `<node id>.next` |

Narrative is segmented at actions, so a completed-shift line follows the shift rather than appearing before it. Explicit talk steps carry their segment's dialogueId, including both Linh branches. Prose without an authored talk action uses a quest3 `choice` step at the giver. These narration steps still need the giver's world point. Every segment starts with an unconditional heading to support quest3's existing conditional-node traversal. Choices link only to their own reply, then reconverge. `line` and `note` preserve both texts; `if` creates localFlag/not-localFlag guards; `by_origin` creates v2Origin guards. The converter preserves all 2,460 authored line/reply IDs exactly once. No procedural text replaces them.

Quest and dialogue versions use `1 + FNV-1a(UTF-8(JSON.stringify(body without version))) % 999999`. Property construction order is stable. Dialogue-only copy changes update the dialogue version, not an unrelated quest body; hosts must pin all referenced dialogue definitions with progress using `pinStoryDialogues`.

First scenes require `{v2Gate:<chapter or side>}`. Origin chapters additionally require their own `{v2Origin}` through `all`. Later scenes require the preceding scene quest. Daily templates retain their authored hourRange. Scene hours, task weather and needsVehicle remain authored source metadata for later host/UI presentation; they are not extra chapter progression gates. The current templates' hours fit quest3's integer 0–23 schema.

## Steps and evidence

| Interim kind | quest3 representation | Evidence / behavior |
|---|---|---|
| go | goto + landmark target | Real named landmark only |
| talk | talk + NPC target + dialogueId | G0 legacyRefs of kind npc in NPC_IDS; otherwise canonical npc.nNN_slug |
| eat | consume + destination target | Verified consumption at that destination |
| photo | photo + destination + `g18.evidence.photo` gate | Reserved closed gate until G16 supplies mission-specific evidence; board reading is insufficient |
| job / group | job + fact | Valid completed shift; optional rank and crew constraints |
| rent | own + fact.what | Trusted G7 state |
| buy | buy + fact.what | Exact matching item receipt; no guessed vehicle/category aliases |
| so | v2_bus + confirmed/category fact | G16 confirmed entry, never a seen-only mark |
| fish / ride / gift / event | v2_bus + `{bus:'none',from:<kind>}` | Never matches; no current bus contract proves these actions |
| wait | wait | Requires a verified host wait observation; no automatic completion |

An interim street `event` is never a tour `event`; the new step property `fact` is unrelated to tour kind `fact`. Unmapped destinations retain their action kind with a unique unresolved `serviceId: v2.unmapped.<step id>`. They do not become untargeted actions or nearest-landmark substitutions. Place mappings contain no positions; target radius retains the existing main story's 4 m. `Cảng Hoàng Diệu` stays null because the live landmark is named `Cảng Hải Phòng`, with no exact alias contract.

`validFact(kind,fact)` and `factMatchesEvent(stepFact,event)` live inside quest3.js with no new imports. Existing STEP_KINDS order is retained, then job_rank/own/buy/npc_level/quality_streak/v2_bus are appended. Only those six kinds and job may carry a fact. `advance` checks the parent fact and the matched anyOf branch fact when present.

| Fact kind | Exact step fact | Consumed evidence |
|---|---|---|
| job | Exactly one of jobIds:[ids] or anyJob:true; optional rank, players | `v2.legacy.jobs3.shift_paid`, `v2.shift.done` |
| job_rank | rank plus exactly one of jobIds, anyJob:true, groups:[economy groups] | Trusted state; event.fact must deep-equal the requested fact |
| own | what: room/cart/stall/front/vehicle | Trusted state, exact fact echo |
| buy | what: exact item ID | `v2.legacy.economy.purchase` |
| npc_level | level plus exactly one of npcId or count | Trusted relationship state, exact fact echo |
| quality_streak | min, count | Trusted aggregate count, exact fact echo; only min=1 is currently observable |
| v2_bus | bus:'v2.so.confirmed', category:interim Sổ page | `v2.so.confirmed`; normalized entry/category required |
| v2_bus (unavailable) | bus:'none', from:fish/ride/gift/event | None; even an identical echoed fact cannot match |

`busEventForStep(step,kind,payload,facts,tables)` validates the actual G0 BUS_EVENTS payload and returns null or a frozen `{kind,fact}` fragment. It maps legacy jobs through LEGACY_MAPS.jobs, ignores invalid v2 shifts, verifies canonical job membership and derives rank from trusted facts. Neither shift payload contains crew size, so group steps fail closed. Sổ category uses the imported SO_PAGE_IDS mapping and confirmed entry prefix. Purchase matches the exact item ID only. No invented bus kind is emitted.

`stateEventForStep(step,facts,tables)` returns a fragment only for job_rank/own/npc_level/quality_streak after `factMet`. A rank snapshot cannot finish a job. The host supplies stable eventId/serverAt, filters account ownership, validates all authority evidence, deduplicates receipts/confirmed entries and persists observation with progress. Never accept event.fact or state.v2Gates from an untrusted client. `v2.relationship.gain` is a RESULT of G12 and must not be used to request a relationship award. G18c emits `v2.story.progress` after durable progress.

## Gates and daily pay

Facts are `{origin,chaptersDone,ranks,relLevels,qualityShifts,owns,reputation,shopLevel}`. Any unknown field can be null. ranks uses v2 job IDs and rank slugs; relLevels uses canonical npc.nNN_slug IDs and G0 relationship levels. qualityShifts counts valid finished v2 shifts with quality at least 1.0, not consecutive shifts. owns contains room/cart/stall/front/vehicle booleans.

`evalRequirement(req,facts,tables)` implements chapter_done, rank, rel_count, side rel, quality_shifts, owns, reputation, shop_level and any. ch0 completion resolves only the chosen origin. Rank groups require one qualifying job in EACH group, using cang→port/am_thuc→food/van_tai→transport/dich_vu→service. Invalid job/rank/cap/relationship identifiers and unknown facts fail closed. `chapterGates(chapters,sides,facts,tables)` evaluates all authored requirements without dates or chapter-release schedules. Seven-way ch4 any is evaluated here, never squeezed into quest3's four-way condition limit. `requirementFact` maps rank/owns/rel_count/rel/quality_shifts to the corresponding state step. Reputation/shop-level remain chapter gates.

Converted rewards are empty. `v2.pay` retains payMinutes, rel, giver and optional v2 jobId. `taskPay(tables,pay,{rank,accountAgeMs,...shiftArgs})` uses G0 shiftPay and dailyCap with payMinutes converted to seconds. It does not grant money, apply relationship gains or choose a rank for the host. G18c/G18b must supply the same verified rank/quality/per-job counters/age policy, reserve once-per-cycle payment, and use the unified wallet. No 1,500-đ legacy daily reward is copied. Unknown pay/rank/age yields zero rather than an invented fallback wage.

## Choices, effects and legacy arc

The only new quest field is `v2:{source,chapter|side|task,effects?,pay?}`. Source is G13b for chapters, G13c otherwise. effects maps option IDs to the original effect arrays (including flags, for review/pinning). quest3 options apply setLocalFlag; all other effects await their owning system and a durable claim. Side completion rewards attach to a final explicit acknowledgement and settle only with the final scene claim. Do not repeatedly award rel/regular/helper/item/unlock_side when revisiting a dialogue.

`setV2StoryFlag(flags,value,dialogues?)` clears sibling options. V2_FLAG_CHOICES is the frozen choice membership from story_index.flags[].setIn, checked by tests; supplied pinned dialogues support further groups. `v2StoryFlags(progress)` merges only v2story/v2side choices.flags in supplied progress order, excluding legacy/daily progress. A persisted selected option resolves conflicts; a conflicting same-row flag pair without a selection becomes unknown/false. Hosts must use the setter when a choice changes and preserve pinned definitions and selection history. Legacy STORY2_FLAG_PAIRS/functions remain untouched.

LEGACY_SIDE_ARC contains only s_tuan_dau_linh, the title “Tuần đầu với Linh” and the 18 original story.N.M IDs. It copies no legacy prose or rewards. G18b displays the existing story as that side arc; G18c retains all old progress and claims.

## Chapter-to-talent claims for G19

`chapterClaims(chapters)` reads the final authored scene and unlock labels. A new claim OR its legacy alternative qualifies; never erase an old claim. Labels below are authored text, not invented canonical talent IDs. G19 owns mapping them to the preserved talent catalog. Chapter zero is the trial choice.

| Chapter | Last quest / new claim | Talent branches (authored labels) | Legacy alternative |
|---|---|---|---|
| ch0_sinh_vien | `v2story.ch0_sinh_vien.s03` / `v2story.ch0_sinh_vien.s03.claimed` | chọn nhánh thử | — |
| ch0_dan_chai | `v2story.ch0_dan_chai.s03` / `v2story.ch0_dan_chai.s03.claimed` | chọn nhánh thử | — |
| ch0_van_phong | `v2story.ch0_van_phong.s03` / `v2story.ch0_van_phong.s03.claimed` | chọn nhánh thử | — |
| ch0_tho_cang | `v2story.ch0_tho_cang.s03` / `v2story.ch0_tho_cang.s03.claimed` | chọn nhánh thử | — |
| ch0_bep_que | `v2story.ch0_bep_que.s03` / `v2story.ch0_bep_que.s03.claimed` | chọn nhánh thử | — |
| ch0_tai_xe | `v2story.ch0_tai_xe.s03` / `v2story.ch0_tai_xe.s03.claimed` | chọn nhánh thử | — |
| ch1 | `v2story.ch1.s04` / `v2story.ch1.s04.claimed` | Buôn bán, Giao tế | `story.1.3.claimed` |
| ch2 | `v2story.ch2.s05` / `v2story.ch2.s05.claimed` | Nghệ sĩ đường phố | `story.2.3.claimed` |
| ch3 | `v2story.ch3.s05` / `v2story.ch3.s05.claimed` | Dân phố cổ | `story.3.3.claimed` |
| ch4 | `v2story.ch4.s05` / `v2story.ch4.s05.claimed` | Tay lái, Sông nước | `story.4.3.claimed` |
| ch5 | `v2story.ch5.s05` / `v2story.ch5.s05.claimed` | Bếp & khéo tay | `story.5.3.claimed` |
| ch6 | `v2story.ch6.s05` / `v2story.ch6.s05.claimed` | Thể thao & trí tuệ | `story.6.3.claimed` |

## Integration gates for I1

These are structurally valid quests, not a claim that all content is playable before its feature package arrives. Counts include generated narration steps whose giver has no world point. A step can have several blockers and is counted once. G12/D7 named-place rows below require a canonical anchor from the owning world package; no placement is invented here. Beyond these steps, ch3 needs G12 relationships and the G2 quality aggregate, ch5 needs G8 ownership, and ch6 needs G17 reputation plus G8 shop level.

| Chapter | Closed steps | Required packages |
|---|---:|---|
| ch0_sinh_vien | 2 | G12: NPC point; G7: room |
| ch0_dan_chai | 4 | G12/D7: named place; G12: NPC point; G12: giver point; G7: room |
| ch0_van_phong | 7 | G12/D7: named place; G12: NPC point; G12: giver point; G7: room |
| ch0_tho_cang | 5 | G12/D7: named place; G12: NPC point; G12: giver point; G7: room |
| ch0_bep_que | 3 | G12: NPC point; G12: giver point; G7: room |
| ch0_tai_xe | 1 | G7: room |
| ch1 | 3 | G12: NPC point; G15: street help; G16: Sổ confirmation |
| ch2 | 1 | G12/D7: named place |
| ch3 | 15 | G12/D7: named place; G12: NPC point; G12: giver point; G15: street help; G16: photo mission evidence |
| ch4 | 15 | G12/D7: named place; G12: NPC point; G12: giver point; G15: street help; G2/G3: group participation evidence; G5/G15: ride |
| ch5 | 5 | G12: NPC point; G12: giver point |
| ch6 | 5 | G12: NPC point; G12: giver point; G15: street help |

Detailed step IDs, all 25 near mappings and all 61 NPCs lacking a legacy point are in docs/G18a_REPORT.md and evidence content_audit.json. G7/G8/G12/G15/G16/G17 and the missing group/fish/ride/gift contracts remain explicit integration prerequisites. Feature flags stay off until the later integration package enables them.

## Hợp đồng G18c với quest3 (ghi bởi review G18a)
- `v2.shift.done`: bộ chuẩn hoá G18c phải bỏ ca không hợp lệ (`valid:false`); `factMatchesEvent` cũng từ chối.
- Bước `so` cần `fact.category`: G18c suy ra từ `entryId` (bảng G16) vì payload `v2.so.confirmed` chỉ có `{accountId, entryId}`.
- Bước `job`: `observed.jobId` phải đi qua `LEGACY_MAPS.jobs` (id jobs3 → id v2), `observed.rank` từ `rankOf`.

## Server (G18c)

Opt-in server wiring uses `v2On(app)` from `server/src/game/origin.js`. G0 has no server accessor or feature hook on this base: `quest3_world.register` loads/converts the manifest only while enabled, then registers origin before quest3/auth/v2 register. Those services resolve at call time. A bounded startup retry and every origin entry point attach exactly five subscribers once; shutdown removes them. Only enabled registration adds the daily origin-day timer. Disabled full-FEATURES routes, timers, subscriptions, content SHA, catalog version and etag match the supplied base.

`GET /v1/origin` and exact-body `POST /v1/origin/choose {origin,reqId}` use quest3 identity/age/session policy. Choice locks the account, writes canonical `v2_account.origin` and `v2_origin` together, records quantities only in `v2_origin.items`, and closes unfinished T0–T13 through the transaction-scoped base store. It grants no money. Same-origin retries return `replay:true`; other origins conflict. The four base tutorial entitlements remain exactly-once. Base cache-version triggers still run.

Played seconds use live `playtime.usedTodayS` outside transactions, retry a VN-day change while waiting for the account lock, and archive completed days idempotently in `v2_origin_days`. The choice day's stored seconds exclude its `base_used_s`. Permanent `bonus_expired_at` prevents expiry reversal after playtime purging. The daily archive includes banned accounts without reopening play or blocking the other accounts. G2 must call `originBonus` outside another DB transaction and split XP intervals at the shared expiry boundary.

Consumed bus kinds: `v2.legacy.jobs3.shift_paid`, `v2.shift.done` (valid only), `v2.legacy.economy.purchase`, `v2.so.seen`, `v2.so.confirmed`. Seen Sổ marks never advance a confirmed step. G18a `busEventForStep` validates payloads, maps jobs and derives confirmed categories. IDs are `bus:<kind>:<receipt ID>`; the existing lowercase/160-character quest-event limit fails closed for oversized or incompatible opaque IDs. State facts use `fact:<quest>:<step>:<cycle>` and `factMet`/`stateEventForStep`. Only playable authority contexts may advance. `v2.story.progress {accountId,chapterId,stepId}` emits after durable step completion or successful claim, never on rollback/replay. G18 never emits `v2.relationship.gain`.

The frozen reader list reads canonical origin, claimed final new scenes via `chapterClaims`, and legacy `job_levels` via `LEGACY_MAPS.jobs`/`rankOf` without a venue. No migrations 221–230 are merged here. Relationships, quality-shift aggregates, owns, reputation and shop level consequently remain null. I1 must add readers only after checking the owner's real migration and `to_regclass`; no guessed SQL names or inferred tour facts are used. Snapshots read facts in the account transaction and preserve all v2 flags in chronological order beyond the 100-row progress window. State-fact observations take fresh snapshots.

Việc phố shares the existing daily active cap. New starts/offers of `daily.*` stop only under v2; active legacy dailies finish normally. Claims quote G18a `taskPay` → G0 `shiftPay`/`dailyCap` with the task-job rank (unknown → học việc), authored minutes, quality 1 and zero minutesWorkedToday. Today's VN ledger sum includes job_wage, job4_wage and only v2vp quest receipts. Quote, pending pay relation and the unchanged store claim share one account transaction. Selected option effects and task relation remain `choices.v2Effects` records with status `pending`; G12/I1 may settle them only after the owning progress is claimed. Pinning and exclusive choices are retained.

Online blockers below are intentional. “World-supported” only means every step has an adapter branch; it does not establish ownership, bus evidence or chapter facts. Closed-step counts add server consume/job-producer gaps to G18a's pure-content audit. Unresolved points remain unresolved; no coordinates are invented.

| Chapter | Scenes / world-supported | Closed steps | Packages / contracts |
|---|---:|---:|---|
| ch0_sinh_vien | 3 / 1 | 3 | G12/D7: canonical point; G7: room state; G4/G15: consume authority |
| ch0_dan_chai | 3 / 0 | 5 | G12/D7: canonical point; G7: room state; G4/G15: consume authority |
| ch0_van_phong | 3 / 0 | 8 | G12/D7: canonical point; G7: room state; G4/G15: consume authority |
| ch0_tho_cang | 3 / 0 | 6 | G12/D7: canonical point; G7: room state; G4/G15: consume authority |
| ch0_bep_que | 3 / 0 | 4 | G12/D7: canonical point; G7: room state; G4/G15: consume authority |
| ch0_tai_xe | 3 / 2 | 2 | G7: room state; G4/G15: consume authority |
| ch1 | 4 / 2 | 4 | G16: confirmed notebook producer; G12/D7: canonical point; G0/owner: missing event bus; G4/G15: consume authority |
| ch2 | 5 / 4 | 2 | G12/D7: canonical point; G4/G15: consume authority |
| ch3 | 5 / 0 | 16 | G12: relationships; G2: quality history; G12/D7: canonical point; G16: mission evidence; G0/owner: missing event bus; G4/G15: consume authority |
| ch4 | 5 / 0 | 15 | G12/D7: canonical point; G0/owner: missing event bus; G0/G2: crew evidence; G2/G3-G6: job producer; G0/owner: missing ride bus; G4/G15: consume authority |
| ch5 | 5 / 1 | 6 | G8: holdings; G12/D7: canonical point; G4/G15: consume authority |
| ch6 | 5 / 3 | 5 | G17: reputation; G8: shop level; G12/D7: canonical point; G0/owner: missing event bus |

G0/owning packages must supply fish, ride, gift and street-help bus contracts; G16 supplies mission-photo and confirmed Sổ evidence; G4/G15 supply consume authority. G19 maps new progress/claims through the shared claim table and retains old `story.N.3.claimed` alternatives. Origin item consumption and the remaining G7/G8/G9/G12/G15/G16/G17 readers belong to their owners/I1. G18b runs independently against the route contract.
