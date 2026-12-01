import {LOOK_RUNTIME} from './look_data.js';
const EMPTY=Object.freeze({});
export function lookOverrides(section){return Object.hasOwn(LOOK_RUNTIME,section)?LOOK_RUNTIME[section]:EMPTY;}
