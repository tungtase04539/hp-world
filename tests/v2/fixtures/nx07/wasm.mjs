import {setFlagsFromString} from 'node:v8';

// Test-only Node24/PGlite teardown workaround documented in KNOWLEDGE.md
// (M-OV5/OV9-C). Keep compilation serial and compiled code until process exit.
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
