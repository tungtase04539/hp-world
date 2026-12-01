// One small, owned allocation held across an explicit IPC barrier. No DB,
// release, geometry, browser, busy loop, or timer-based contention schedule.
const allocation = Buffer.alloc(16 * 1024 * 1024, 97);
process.send({ event: 'ready', pid: process.pid, bytes: allocation.length, rss: process.memoryUsage().rss });
process.on('message', message => {
  if (message !== 'release') throw new Error('NX81 unknown barrier message');
  if (allocation[0] !== 97 || allocation.at(-1) !== 97) throw new Error('NX81 allocation changed');
  process.send({ event: 'released', pid: process.pid, bytes: allocation.length });
  process.disconnect();
});
