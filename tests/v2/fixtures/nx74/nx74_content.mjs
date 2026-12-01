import {content as original} from '../g12_content.mjs';

// Conversion already deeply freezes each record. Only the shared array is mutable;
// anchors/paths are freshly read by the real content fixture on every call.
export function content(){const value=original();return {...value,records:[...value.records]};}
