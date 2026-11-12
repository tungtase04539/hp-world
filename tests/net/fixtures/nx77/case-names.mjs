import originals from './cases.json' with {type:'json'};

export const regressionNames=[
  'NX188 scenario SIGKILL has resource diagnostics and the next real deterministic scenario runs',
  'NX188 native process evidence includes ownership, RSS and explicit memory availability',
];
export default {...originals,nx77_traffic_fixture_isolation:[...originals.nx77_traffic_fixture_isolation,...regressionNames]};
