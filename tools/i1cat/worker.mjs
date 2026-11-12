import path from 'node:path';
const root=path.resolve(process.argv[2]);
const evaluate=process.argv[3]==='sweep'?(await import('./jobs4_plugin_sweep.mjs')).sweepEvaluator:(await import('./giao_hang_golden.mjs')).deliveryEvaluator;
const run=await evaluate(root);
process.on('message',m=>{try{process.send({index:m.index,row:run(m.c)});}catch(e){process.send({error:e.message});}});
process.send({ready:true});
