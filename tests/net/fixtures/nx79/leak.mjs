// Negative control: keep this owned worker alive until failure cleanup kills it.
process.once('SIGTERM', () => {});
process.stdin.resume();
