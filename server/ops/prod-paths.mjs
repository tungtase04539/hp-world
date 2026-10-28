// Shared by Windows and Linux checks. These variables contain paths, never secrets.
import path from 'node:path';
export const prodRoot = process.env.HP_PROD_ROOT || 'C:/Users/Admin/.hp-prod';
export const prodComposeArgs = ['compose', '--project-name', 'phocang-prod',
  '--env-file', path.join(prodRoot, 'compose.env'),
  '--file', process.env.HP_PROD_COMPOSE || path.join(prodRoot, 'compose.prod.yml'),
  ...(process.env.HP_PROD_OVERRIDE ? ['--file', process.env.HP_PROD_OVERRIDE] : []),
  '--profile', 'tunnel'];
