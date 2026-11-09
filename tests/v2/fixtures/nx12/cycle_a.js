import { b } from './cycle_b.js';
export const a = value => value > 0 ? b(value - 1) : 0;
