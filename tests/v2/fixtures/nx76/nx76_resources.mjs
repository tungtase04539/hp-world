// Fixture ownership: register immediately, await every disposer, retain all errors.
export function resourceScope(){
 const entries=[];let closing;
 return {
  own(dispose){
   if(typeof dispose!=='function')throw TypeError('fixture_disposer_required');
   if(closing)throw Error('fixture_scope_closed');
   let result;const once=()=>result??=(async()=>dispose())();entries.push(once);return Object.assign(once,dispose);
  },
  close(){return closing??=(async()=>{const errors=[];for(const dispose of entries.splice(0).reverse())try{await dispose();}catch(error){errors.push(error);}if(errors.length)throw new AggregateError(errors,'fixture_cleanup_failed');})();},
  async run(fn){let result;const errors=[];try{result=await fn();}catch(error){errors.push(error);}try{await this.close();}catch(error){errors.push(...(error instanceof AggregateError?error.errors:[error]));}if(errors.length===1)throw errors[0];if(errors.length)throw new AggregateError(errors,'fixture_body_and_cleanup_failed');return result;},
 };
}
