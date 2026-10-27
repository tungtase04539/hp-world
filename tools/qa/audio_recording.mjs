// Validate binary evidence separately from the live mixer meter.
export function recordingBytes({ bytes, peak }) {
  const data = Buffer.from(bytes || []);
  if (!(peak > .0001)) throw Error('mixed output has no audible samples');
  if (data.length < 1024 || !data.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) ||
      !data.includes(Buffer.from('OpusHead')) || !data.includes(Buffer.from([0x1f, 0x43, 0xb6, 0x75]))) {
    throw Error('recording is not a populated WebM/Opus stream');
  }
  return data;
}
