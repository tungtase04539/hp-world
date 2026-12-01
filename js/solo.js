import { resolveServer } from './server-config.js';
import { PUBLIC_SOLO_SITE } from './site_mode.js';
// Release site mode takes precedence; never import net modules here.
export const PUBLIC_SOLO = PUBLIC_SOLO_SITE || !resolveServer();
