import { resolveServer } from './net/config.js';
// Same resolver as multiplayer: URL override > saved server > DEFAULT_SERVER.
export const PUBLIC_SOLO = !resolveServer();
