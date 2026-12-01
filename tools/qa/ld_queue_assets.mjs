import fs from 'node:fs/promises';
// Serve the original bytes for source modules that request a whole GLB, while
// the dry Pages build stores oversized models as lossless .partN files.
export async function readAsset(file) {
  try { return await fs.readFile(file); }
  catch (error) {
    if (!file.endsWith('.glb')) throw error;
    const first = await fs.readFile(file + '.part0');
    if (first.toString('ascii', 0, 4) !== 'glTF') throw error;
    const length = first.readUInt32LE(8), chunks = [first];
    let size = first.length;
    for (let i = 1; size < length; i++) { const next = await fs.readFile(file + '.part' + i); chunks.push(next); size += next.length; }
    if (size !== length) throw Error('GLB part length mismatch');
    return Buffer.concat(chunks, length);
  }
}
