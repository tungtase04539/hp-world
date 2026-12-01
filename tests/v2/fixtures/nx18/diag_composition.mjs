// Preload only: preserve the runner's native loader and GPU lease chain.
import { register } from 'node:module';
register('./diag_loader.mjs', import.meta.url);
