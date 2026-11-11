import assert from 'node:assert/strict';

const object = value => value !== null && typeof value === 'object';
// Every walk visits every nested object, including children of frozen parents.
// A small reference list detects cycles/aliases without retaining a global cache.
// Bulk enumeration handles ordinary fixture records cheaply; the extra passes
// include non-enumerable and symbol properties too. No certification is cached.
function walk(value, visit) {
  if (!object(value)) return;
  const seen = [value], pending = [value];
  while (pending.length) {
    const node = pending.pop();
    visit(node);
    const children = Object.values(node), names = Object.getOwnPropertyNames(node);
    // Array length is the one standard non-enumerable property, and is scalar.
    if (names.length !== children.length + (Array.isArray(node) ? 1 : 0)) {
      for (const key of names) {
        if (!Object.prototype.propertyIsEnumerable.call(node, key)) children.push(node[key]);
      }
    }
    for (const key of Object.getOwnPropertySymbols(node)) children.push(node[key]);
    for (const child of children) {
      if (object(child) && !seen.includes(child)) {
        seen.push(child);
        pending.push(child);
      }
    }
  }
}

export function deepFreeze(value) {
  walk(value, node => { if (!Object.isFrozen(node)) Object.freeze(node); });
  return value;
}

export function assertDeepFrozen(value) {
  walk(value, node => {
    if (!Object.isFrozen(node)) assert.fail('NX160: mutable nested fixture');
  });
}

export function shareFrozen(value) {
  assertDeepFrozen(value);
  return value;
}

// Collect changes only this account. Everything shared with the retained state
// has passed the full frozen walk; the callback counts the one writable copy.
export function writableCollectState(state, seller, clone) {
  shareFrozen(state);
  return {...state, accounts: {...state.accounts, [seller]: clone(state.accounts[seller])}};
}

export function assertFixtureIsolation(left, right) {
  const owned = new WeakSet();
  walk(left, node => owned.add(node));
  walk(right, node => {
    if (owned.has(node)) assertDeepFrozen(node);
  });
}

const allowedFailures = ['insufficient_funds', 'wallet_full', 'rental_active'];
export function checkedSettlement(settle, tables, input, request) {
  const retained = input;
  assertDeepFrozen(input);
  const result = settle(tables, input, request);
  assert.strictEqual(input, retained, 'NX160: settlement retains input identity');
  // The verified input graph cannot be unfrozen. Check the entire returned graph,
  // including payment and every nested state object, before it becomes an input.
  assertDeepFrozen(result);
  if (!result.ok) assert.ok(allowedFailures.includes(result.code), result.code);
  return result;
}

export function assertCloneBudget(copies, collectAttempted, sequence, step) {
  assert.equal(copies, Number(collectAttempted),
    'NX160: only collect needs a writable copy (sequence=' + sequence + ', step=' + step + ')');
}

export function createStepAudit(sequences = 2000) {
  let nextSequence = 0, nextStep = 0, active = false, copies = 0, totalCopies = 0, steps = 0;
  return {
    begin(sequence, step) {
      assert.equal(active, false, 'NX160: previous step completed');
      assert.equal(sequence, nextSequence, 'NX160: exact step order');
      assert.equal(step, nextStep, 'NX160: exact step order');
      assert.ok(sequence < sequences, 'NX160: no extra sequences');
      active = true;
      copies = 0;
    },
    copied() {
      assert.equal(active, true, 'NX160: copy belongs to an executing step');
      copies++;
      totalCopies++;
    },
    end(collectAttempted = false) {
      assert.equal(active, true, 'NX160: step executes once');
      assertCloneBudget(copies, collectAttempted, nextSequence, nextStep);
      capture('copies', {sequence: nextSequence, step: nextStep, copies, collectAttempted});
      active = false;
      steps++;
      if (++nextStep === (nextSequence % 50 === 0 ? 40 : 24)) {
        nextSequence++;
        nextStep = 0;
      }
    },
    finish() {
      assert.equal(active, false, 'NX160: final step completed');
      assert.deepEqual([nextSequence, nextStep], [sequences, 0], 'NX160: no omitted steps');
      return {steps, copies: totalCopies};
    },
  };
}

// The owned capture preload is optional and writes outside the repository.
// Ordinary test runs retain all assertions without collecting evidence files.
export function capture(event, detail) {
  globalThis[Symbol.for('nx160.capture')]?.(event, detail);
}
