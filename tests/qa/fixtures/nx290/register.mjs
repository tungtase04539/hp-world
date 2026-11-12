import {register} from 'node:module';
// Test-local resolution only; production has no factory/global/environment seam.
register('./loader.mjs',import.meta.url,{data:{inject:process.argv.at(-1)!=='live-binding'}});
