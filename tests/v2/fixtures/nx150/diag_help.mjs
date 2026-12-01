// Observe only diag's launcher edge; retain the native compatibility/lease chain.
import { register } from 'node:module';
register('./diag_loader.mjs', import.meta.url);
