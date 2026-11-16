// Injectable, independent of server/src/config.js. Both flags default OFF.
export function match4v4Config(env={}) {
  return Object.freeze({enabled:env.HPW_LT4V4==='1',penalty:env.HPW_LT4V4_PENALTY==='1'});
}
