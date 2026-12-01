# G10 daily living costs

`createDailyCosts({db, tables, playtime, now, ledgerKind?, debit?})` returns
`{registerSource, run}`. The needs API provides it as `app.get('dailyCosts')`.
No timer or simulation tick calls `run`. Needs reads call it lazily after
evaluating needs, independently of hunger, energy, quality, age or job pay.

`playtime.usedTodayS(accountId) / 60` feeds G0 `isDayPlayed`. Below 600 played
seconds there is no write, charge or fallback. The first eligible read settles
only the current VN date. `v2_needs_cost_days` records that date and result under
the account lock, in the same transaction as debits and fallbacks. Replays,
parallel calls and service restarts return the stored result. Absent days are
never replayed later. The number of earlier qualifying rows supplies G0's
`playedDays` (the room's first three qualifying days are free).

## Source registration

```js
const off = app.get('dailyCosts').registerSource(kind, {
  holdings(q, accountId, vnDay) { /* return/await an array of trusted rows */ },
  onShort(q, accountId, item) { /* persist downgrade or temporary closure */ },
});
```

Kinds are `home`, `place`, `helper`, `driver`. Each has at most one registered
source. The disposer removes only that registration. All queries use the
supplied `q`; opening a nested `db.tx` or using the outer DB handle can deadlock
PGlite and breaks atomicity on PostgreSQL. G10 never reads G7/G8/G9 tables.

Each row has a stable, globally unique `ref` containing its owning account ID
(for example `${accountId}:home`), and optionally `kind` matching its source.
`ref` uses the ledger key alphabet `[a-z0-9_.:-]`. The complete cost key must fit
160 characters. Reusing the same reference for a different account is invalid.

| Kind | Other fields | Calculation |
| --- | --- | --- |
| home | `id`, `hold:'rent'|'buy'`, optional `legacyApartment` | G0 `houseDailyCost`; prior qualifying days counted by runner |
| place | `id:'cart'|'stall'|'front'`, `hold`, `open` | G0 `placeDailyCost`, no helper component |
| helper | `count`, `level`, `open` | Validated helper count × `tables.shops.helperWage` |
| driver | `id` from fleet rows, `count`, `open` | Count × `tables.fleet.driverWage` |

The source verifies `open` for the requested VN day; it is historical evidence,
not simply the current open button state. G8/G9 must snapshot this fact before
the first eligible settlement. Holdings opened after that day's settlement take
effect on the next qualifying day (G10 proposal, matching once/day execution).
G7 supplies the homes whose daily rent/utilities are due. With no home holding,
the runner quotes the free ward bed. Unknown/incomplete rows fail the transaction.

The exact integration calls, once these source adapters exist, are:

```js
app.get('dailyCosts').registerSource('home', homeDailyCostSource);    // G7
app.get('dailyCosts').registerSource('place', placeDailyCostSource);  // G8
app.get('dailyCosts').registerSource('helper', helperDailyCostSource);// G8
app.get('dailyCosts').registerSource('driver', driverDailyCostSource);// G9
```

`homeDailyCostSource` etc. are adapter objects implementing the interface above;
these names describe integration variables, not existing G7/G8/G9 exports.
Register before admitting needs reads. An account already settled against the
ward-bed default cannot be charged again when a source registers later that day.

## Settlement and insufficient balance

`dailyCostItems(tables, holdings, {minutes, playedDays, vnDay, ledgerKind?})`
returns frozen `{kind, ref, amount, ledgerKind, priority}` rows. `settle(items,
balance)` returns frozen `{charge, short}` arrays. Order is home, places, staff,
then lexical `kind:ref` to make ties deterministic. Zero-cost items are included
in `charge` but create no ledger entry. An unaffordable item is skipped whole;
later affordable items can still be charged. No partial debit or debt is created.

The debit idempotency key is exactly `v2cost:<kind>:<ref>:<vnDay>`. The default
single injectable constant `DAILY_LEDGER_KIND='v2_daily_cost'` uses the existing
generic `quest3_store.ledger(q,id,key,kind,-amount,'none','expense')` debit path.
No matching daily-cost kind exists in the current G0 economy table. G0 must
confirm that source name or pass the approved name via `ledgerKind`; this is
not a new reserved kind or an enlargement of ledger limits. The generic debit
limit and nonnegative wallet guard remain enforced by the existing ledger.
The older `createEconomy().debitTx` does not itself replay an existing key on
this base; using the idempotent generic ledger avoids that trap.

`onShort` runs once per unpaid item in the same transaction. It must use that
holding's ownership record to downgrade rented housing to an affordable home /
ward bed, temporarily close a shop, or stop unaffordable staff. Bought homes,
inventory and items are retained; unpaid utilities create no debt. It must not
partially debit the rejected item or send external notifications before commit.
It may inspect the post-charge balance through `q`. Throwing rolls back the
entire settlement, including its daily marker; a later HTTP read retries it.

## Solo

`createSoloNeeds({store, tables, wallet, now, viewerId, playtime?})` exposes the
same `registerSource` and `runDailyCosts`. It imports the same pure quoting and
settlement functions. Solo sources receive the transaction's SoloStore as `q`
and must be synchronous. The injected wallet has synchronous `balance()` and
idempotent `debit(key, amount)` methods, and MUST participate in that same
SoloStore transaction so a failed fallback rolls back money as well as receipts.
G20 must supply this single wallet; no alternative wallet is initialized here.

Without an injected playtime service, the solo adapter counts elapsed open-page
time at lazy reads and splits the current VN day at midnight. Construction
freezes any persisted page-closed gap. Call `solo.close()` on page exit for the
last lazy write. A crash can lose at most the unflushed needs interval; it never
retroactively decays needs or charges absent dates. HTTP and solo code do not
charge hourly living averages, food, drinks, fuel or repairs.
