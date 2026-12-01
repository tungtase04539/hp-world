import { a } from './cycle_a.js';
export const b = value => value > 0 ? a(value - 1) : 0;
