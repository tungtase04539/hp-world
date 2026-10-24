import { resolveServer } from './net/config.js';
import { PUBLIC_SOLO_SITE } from './site_mode.js';
// Same resolver as multiplayer: URL override > saved server > DEFAULT_SERVER.
export const PUBLIC_SOLO = PUBLIC_SOLO_SITE || !resolveServer();
