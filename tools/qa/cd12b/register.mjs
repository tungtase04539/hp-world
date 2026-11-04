// Observe sealed runtime modules without editing the frozen observer or sources.
import {register} from 'node:module';
register('./loader.mjs',import.meta.url);
