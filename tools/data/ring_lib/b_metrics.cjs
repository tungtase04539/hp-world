// Optional preload for unchanged reference tools: capture process exit usage externally.
const fs = require('node:fs');
const start = performance.now();
process.on('exit', code => {
  if (!process.env.R0B_METRIC) return;
  fs.writeFileSync(process.env.R0B_METRIC, JSON.stringify({
    seconds: (performance.now() - start) / 1000,
    peakRSSKiB: process.resourceUsage().maxRSS,
    exitCode: code
  }) + '\n');
});
