// Recover the per-file dependency union when the unchanged selector requests
// FULL. The task explicitly forbids that suite and authorizes this fallback.
import fs from 'node:fs';
const [selector,selection,out]=process.argv.slice(2);
const {pathToFileURL}=await import('node:url');
const s=await import(pathToFileURL(selector));
const input=JSON.parse(fs.readFileSync(selection,'utf8'));
const graph=await s.buildGraph(process.cwd(),{extra:input.changed,cache:false});
const union=new Set(),perFile=[];
for(const file of input.changed){
  const selected=s.selectTests(graph,[file]);
  let affected=selected.selected.map(x=>x.file);
  if(selected.full){
    const reached=s.reach(graph,[file]),stem=s.stemOf(file);
    affected=graph.tests.filter(test=>test===file||s.modesOf(test,graph).some(mode=>reached.has(mode+test))||
      !s.isTest(file)&&stem.length>=3&&!['index','readme','license','knowledge','claude','agents','gate','package','package-lock','notes','todo','test','tests'].includes(stem)&&s.stemHits(stem,test));
  }
  perFile.push({file,full:selected.full,selected:affected});
  for(const test of affected)union.add(test);
}
// Explicit regression list in A5, including the new fails-on-base tests.
for(const test of graph.tests)if(/^tests\/net\/traffic_.*\.test\.mjs$/.test(test))union.add(test);
fs.writeFileSync(out,JSON.stringify({base:input.base,reason:input.full,perFile,tests:[...union].sort()},null,2)+'\n');
fs.writeFileSync(out+'.files',[...union].sort().join('\n')+'\n');
console.log('SELECTOR_FULL_SKIPPED '+input.full+'; per-file union plus A5 regression files='+union.size);
