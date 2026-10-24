import { resolveServer } from './server-config.js';
// Release builds may pin this flag true. Never import net modules here.
export const PUBLIC_SOLO = !resolveServer();
