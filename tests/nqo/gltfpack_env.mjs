import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { envSkip } from '../helpers/env_gate.mjs';

// Loaded after register.mjs by the test; the static declaration is visible to E10.
const packer = process.env.GLTFPACK_MODULE ?? '/work/attach/A2G-in/gltfpack/library.js';
export const packSkip = envSkip('NQOC_GLTFPACK', { missing: existsSync(packer) && existsSync(new URL('./library.wasm', pathToFileURL(packer))) ? [] : [`gltfpack library.js/WASM at ${packer}`], owner: 'NQOC', hint: 'Four bundle tests require GLTFPACK_MODULE=<MAC_ATTACH_DIR>/box-attach/A2G-in/gltfpack/library.js with sibling library.wasm; the /work/attach fallback is Linux-only.' });
