// Serialize UI/tutorial intentions against the shared snapshot revision. A
// rejected stale revision has not committed; retry once after transport sync.
// Ambiguous network failures are never replayed here.
export function createQuestIntentQueue(send) {
  let tail=Promise.resolve();
  return (...args)=>{
    const run=tail.then(async()=>{
      const result=await send(...args);
      return result?.status===409 && result.error==='stale_revision' ? send(...args) : result;
    });
    tail=run.catch(()=>{});
    return run;
  };
}
