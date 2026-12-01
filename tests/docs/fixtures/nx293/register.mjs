import { register } from 'node:module';

process.send?.({ type: 'nx293-child', pid: process.pid, ppid: process.ppid, cwd: process.cwd() });
// The IPC handle must not keep an otherwise completed probe alive.
process.channel?.unref();
register('./loader.mjs', import.meta.url);
