# v2 server features

G0c loads these adapters only after the server's v2 flag resolves to true.

1. Each package owns one file named after its feature, for example `jobs4.js`
   or `shop4.js`. Its header comment names the owner tag (for example G2).
   Only regular files matching `/^[a-z][a-z0-9_]{0,40}\.js$/` are loaded,
   in plain string order; subdirectories and other entries are ignored.
2. Export `register(app, ctx)`, optionally async. Keep imports free of side
   effects: create routes, subscriptions and timers only inside `register`.
3. `ctx` is frozen: `{name, enabled: true, bus: v2bus}`. Use this bus and the
   resolved flag; do not bind another bus or parse a second enable decision.
4. Use the existing host API (`app.http`, lazy `app.get`/`app.has`,
   `app.provide`, `app.timers`). Keep gameplay in the owning package; never
   import another feature file or edit the fixed server feature list.
5. Register every timer cancel function and subscription disposer with
   `app.onStop`. Stop hooks run in reverse order, so feature cleanup runs
   before the registry releases the bus. Do not use unmanaged timers.
6. Registration is awaited in order. Missing `register` is
   `v2_feature_invalid:<name>`; a registration throw becomes
   `v2_feature_failed:<name>` with the original `cause`. Startup aborts and
   the registry releases its binding; no other feature is then registered.

Four-line adapter example (in `jobs4.js`):

```js
// Owner: G2
import {register as registerJobs4} from '../../jobs4/index.js';
export const register = async (app, ctx) =>
  registerJobs4(app, ctx);
```

The default directory is `<app.paths.serverRoot>/src/game/v2/features`.
Tests may pass `featuresDir` (a path or file URL), or `features: [[name, mod]]`
to the registry. An explicit list, including `[]`, overrides discovery.
A missing directory or a host without `paths.serverRoot` loads nothing.
The shipped directory contains only this README; I1 owns existing adapters.
See docs/v2/CONTRACTS.md, “G0c feature registration”, for the full API.
