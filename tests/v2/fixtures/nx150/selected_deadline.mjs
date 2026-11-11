// Deadline only for the unchanged Linux-only helper that leaves open handles
// after its original /proc assertion fails on this Mac. No assertion is replaced.
if (process.env.NX150_FILE_DEADLINE === '1' && /(?:^|[\\/])i1e_activation\.test\.mjs$/.test(process.argv[1] ?? '')) {
  const timer = setTimeout(() => {
    console.error('NX150_BASE_ENV_FILE_DEADLINE i1e_activation.test.mjs 45000ms; original assertion/output retained');
    process.exit(124);
  }, 45000);
  timer.unref();
}
