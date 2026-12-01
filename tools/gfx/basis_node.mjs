// Offline factories. Each worker owns its own ~286 MiB encoder heap.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let encoder, runtime;
export function loadEncoder() {
  encoder ??= require('../vendor/basis/basis_encoder.js')({
    wasmBinary: fs.readFileSync(new URL('../vendor/basis/basis_encoder.wasm', import.meta.url)),
  }).then(module => { module.initializeBasis(); return module; });
  return encoder;
}
export function loadRuntimeTranscoder() {
  runtime ??= require('../../lib/jsm/libs/basis/basis_transcoder.js')({
    wasmBinary: fs.readFileSync(new URL('../../lib/jsm/libs/basis/basis_transcoder.wasm', import.meta.url)),
  }).then(module => { module.initializeBasis(); return module; });
  return runtime;
}
