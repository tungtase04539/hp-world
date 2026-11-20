await import('../../../tests/net/register.mjs');
if(process.env.ROADCLEAR3_BASE==='1')await import('./roadclear3_base_register.mjs');
// Do not let a wrong paving/surface classification omit a graph lane station.
process.argv.push('--all-lanes');
await import('./roadclear2_movement.mjs');
