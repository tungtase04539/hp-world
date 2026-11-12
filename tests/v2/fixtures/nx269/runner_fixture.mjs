import {createRunner} from '../../../../js/jobs4/runner.js';
import {createJobHost} from '../../../../js/shared/v2/jobs/host.js';
import {definePlugin} from '../../../../js/shared/v2/jobs_api.js';
import {loadTables} from '../../harness.mjs';
import {dummyPlugin} from '../dummy_plugin.mjs';

const tables = loadTables(undefined, ['economy', 'ranks', 'jobs']);

export function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return {promise, resolve, reject};
}

export function fixture(t, {deferAccept = false, objectDisposer = false, onMount, onDispose, onResult, onFinish} = {}) {
  let now = 1000.125;
  const calls = {accept: [], finish: []}, mounts = [], disposals = [], results = [];
  const port = (kind, body) => {
    const wait = {...deferred(), body, bytes: JSON.stringify(body)};
    calls[kind].push(wait);
    if (kind === 'accept' && !deferAccept) wait.resolve({accepted: true});
    return wait.promise;
  };
  let f;
  const plugin = definePlugin({...dummyPlugin,
    makeTask: (seed, rank, ctx) => ({seed, rank, durationS: ctx.durationS ?? 0, target: seed % 7}),
    mount(args) {
      mounts.push(args);
      onMount?.(args, f);
      const dispose = () => { disposals.push(args.offer.taskId); onDispose?.(args, f); };
      const mounted = {dispose() { if (this !== mounted) throw Error('disposer_binding'); dispose(); }};
      return objectDisposer ? mounted : dispose;
    },
  });
  const host = createJobHost({tables, plugins: [plugin]});
  const root = Object.freeze({id: 'nx269-root'}), ctx = {input: 'fixture'};
  const runner = createRunner({host, plugin, clock: () => now,
    transport: {accept: body => port('accept', body), finish(body) {
      const reply = port('finish', body);
      onFinish?.(body, f);
      return reply;
    }},
    onResult(result) { results.push(result); onResult?.(result, f); },
  });
  f = {runner, host, plugin, calls, mounts, disposals, results, root, ctx,
    now: () => now, setNow: value => { now = value; },
    offer(n = 1, durationS = 0) {
      return {...host.makeOffer({jobId: plugin.id, seed: n, rank: 'hoc_viec', ctx: {durationS}}),
        taskId: `j4:00000000-0000-4000-8000-${String(n).padStart(12, '0')}`};
    },
    start(offer = f.offer(), options = {}) { return runner.start(offer, {root, ctx, ...options}); },
  };
  t.after(() => {
    runner.dispose();
    for (const call of calls.accept) call.resolve({accepted: true});
    for (const call of calls.finish) call.resolve({finished: true});
  });
  return f;
}

export function recordPair(f, mount = f.mounts[0]) {
  const first = {kind: 'hit', reactionMs: 180.125, value: mount.task.target, payload: {point: 0.375}};
  const second = {kind: 'hit', reactionMs: 181.875, value: mount.task.target, payload: {point: 0.625}};
  f.setNow(1200.5);
  if (!mount.host.record(first)) throw Error('first_record_refused');
  const expected = [{...structuredClone(first), atMs: 200.375}, {...structuredClone(second), atMs: 1101.75}];
  first.payload.point = 99;
  f.setNow(2101.875);
  if (!mount.onEvent(second)) throw Error('second_record_refused');
  return expected;
}
