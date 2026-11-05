// Bounded text chunks keep the full bundle audit within the test time contract.
import {parentPort} from 'node:worker_threads';
import assert from 'node:assert/strict';
import {brandHits} from '../../../tools/ci_brand_grep.mjs';
parentPort.on('message', text => {
  try {
    assert.deepEqual(brandHits(text), []);
    parentPort.postMessage(null);
  } catch (error) {
    parentPort.postMessage(error.message);
  }
});
