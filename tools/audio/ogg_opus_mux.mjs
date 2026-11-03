// Original RFC 3533 / RFC 7845 muxer. Granules always count 48 kHz samples.
const utf8 = text => new TextEncoder().encode(text);
export function crc32(bytes) {
  let crc = 0;
  for (const byte of bytes) {
    crc ^= byte << 24;
    for (let bit = 0; bit < 8; bit++) crc = (crc << 1) ^ (crc & 0x80000000 ? 0x04c11db7 : 0);
  }
  return crc >>> 0;
}
const join = arrays => {
  const out = new Uint8Array(arrays.reduce((n, a) => n + a.length, 0));
  let at = 0; for (const a of arrays) { out.set(a, at); at += a.length; } return out;
};
export function muxOpus(packets, { preSkip = 312, samples, channels = 1, serial = 0x41374f50 } = {}) {
  if (!packets.length || !Number.isInteger(samples) || samples < 1 || channels !== 1 || !Number.isInteger(preSkip) || preSkip < 0 || preSkip > 65535) throw Error('Invalid mono Opus stream');
  const head = new Uint8Array(19), hv = new DataView(head.buffer);
  head.set(utf8('OpusHead')); head[8] = 1; head[9] = channels;
  hv.setUint16(10, preSkip, true); hv.setUint32(12, 48000, true);
  const vendor = utf8('Hai Phong A7 WebCodecs'), tags = new Uint8Array(16 + vendor.length), tv = new DataView(tags.buffer);
  tags.set(utf8('OpusTags')); tv.setUint32(8, vendor.length, true); tags.set(vendor, 12);
  const pages = []; let sequence = 0;
  function writePage(data, segment, granule, flags) {
    const page = new Uint8Array(27 + segment.length + data.length), v = new DataView(page.buffer);
    page.set(utf8('OggS')); page[5] = flags;
    v.setBigUint64(6, BigInt(granule), true);
    v.setUint32(14, serial >>> 0, true); v.setUint32(18, sequence++, true);
    page[26] = segment.length; page.set(segment, 27); page.set(data, 27 + segment.length);
    v.setUint32(22, crc32(page), true); pages.push(page);
  }
  function packetPages(data, granule, flags = 0) {
    const laces = []; let left = data.length;
    while (left >= 255) { laces.push(255); left -= 255; } laces.push(left);
    let offset = 0;
    for (let at = 0; at < laces.length; at += 255) {
      const segment = laces.slice(at, at + 255), last = at + 255 >= laces.length;
      const size = segment.reduce((a,b) => a+b, 0);
      writePage(data.subarray(offset, offset + size),segment,last ? granule : 0xffffffffffffffffn,(at ? 1 : flags & 2) | (last ? flags & 4 : 0));
      offset += size;
    }
  }
  packetPages(head, 0, 2); packetPages(tags, 0);
  let decoded = 0, group = [], lacing = [], pageGranule = 0;
  function flush(flags=0) { if (group.length) writePage(join(group),lacing,pageGranule,flags); group=[]; lacing=[]; }
  packets.forEach((packet, i) => {
    if (!Number.isInteger(packet.frames) || packet.frames < 1) throw Error('Missing Opus packet duration');
    decoded += packet.frames;
    const last = i === packets.length - 1, granule = last ? preSkip + samples : decoded;
    if (last && (granule > decoded || granule < decoded - packet.frames)) throw Error('Invalid EOS trimming / pre-skip');
    const segments = Array(Math.floor(packet.data.length / 255)).fill(255).concat(packet.data.length % 255);
    if (segments.length > 255) { flush(); packetPages(packet.data,granule,last?4:0); }
    else {
      if (lacing.length + segments.length > 255 || group.length >= 50) flush();
      group.push(packet.data); lacing.push(...segments); pageGranule=granule;
      if (last) flush(4);
    }
  });
  return join(pages);
}
