// Private Node loader: keep tools/diag.mjs unchanged, adapt only its launcher.
import { register } from 'node:module';
register('./diag_loader.mjs', import.meta.url);
