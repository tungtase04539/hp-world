export const MAX_DECODED_BYTES=16*1048576;
// EXP-DATA HPDT: magic, u16 version, u16 compression, u32 decoded size.
export async function decodeTile(buffer) {
  if(buffer.byteLength<12)throw Error('Unsupported HPDT header');
  const view=new DataView(buffer);
  const codec=view.getUint16(6,true);
  if(new TextDecoder().decode(new Uint8Array(buffer,0,4))!=='HPDT'||view.getUint16(4,true)!==1||![1,2].includes(codec))throw Error('Unsupported HPDT header');
  const size=view.getUint32(8,true);
  if(size>MAX_DECODED_BYTES)throw Error('Tile exceeds decoded byte limit');
  let stream;
  const compression=codec===2?'gzip':'brotli';
  try {stream=new Blob([buffer.slice(12)]).stream().pipeThrough(new DecompressionStream(compression));}
  catch {throw Error(`This browser does not support ${compression} DecompressionStream`);}
  const reader=stream.getReader(),chunks=[];let n=0;
  for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>size){await reader.cancel();throw Error('HPDT length mismatch');}chunks.push(value);}
  if(n!==size)throw Error('HPDT length mismatch');
  const raw=new Uint8Array(n);let offset=0;for(const c of chunks){raw.set(c,offset);offset+=c.length;}
  const tile=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
  if(tile.version!==1||!/^\-?\d+_-?\d+$/.test(tile.id))throw Error('Invalid HPDT tile');
  for(const name of ['roads','sidewalks','kerbs','junctions','buildings','landuse','water','trees','props','labels'])if(!Array.isArray(tile[name]))throw Error(`Missing tile layer ${name}`);
  const [tx,tz]=tile.id.split('_').map(Number);
  if(JSON.stringify(tile.bbox)!==JSON.stringify([tx*250,tz*250,(tx+1)*250,(tz+1)*250]))throw Error('Invalid tile bbox');
  return tile;
}
