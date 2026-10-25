// HPDT v1: 12-byte header + lossless Brotli UTF-8 JSON, world metre coordinates.
import { brotliCompressSync, brotliDecompressSync, constants } from 'node:zlib';
export const VERSION = 1, CELL = 250;
export const LAYERS = ['roads','sidewalks','kerbs','junctions','buildings','landuse','water','trees','props','labels'];
export function encode(tile) {
  const raw = Buffer.from(JSON.stringify(tile)), header = Buffer.alloc(12);
  header.write('HPDT'); header.writeUInt16LE(VERSION,4); header.writeUInt16LE(1,6); header.writeUInt32LE(raw.length,8);
  return Buffer.concat([header,brotliCompressSync(raw,{params:{[constants.BROTLI_PARAM_QUALITY]:5}})]);
}
export function decode(data) {
  if(data.length<12 || data.toString('ascii',0,4)!=='HPDT' || data.readUInt16LE(4)!==VERSION || data.readUInt16LE(6)!==1) throw Error('Unsupported HPDT header');
  const size=data.readUInt32LE(8); if(size>64*1024*1024) throw Error('Tile exceeds 64 MiB decoded limit');
  const raw=brotliDecompressSync(data.subarray(12),{maxOutputLength:64*1024*1024});
  if(raw.length!==size) throw Error('HPDT length mismatch');
  return JSON.parse(raw);
}
