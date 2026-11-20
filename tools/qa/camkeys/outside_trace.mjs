await import('../../../tests/net/register.mjs');
const {nonCampusTrace}=await import('../nqcampus/collision_audit.mjs');
console.log(JSON.stringify((await nonCampusTrace()).map(({trace,...row})=>row)));
