// Minimal NX219 node doubles: scheduled stops end only when the clock advances.
export const contexts = [];
class Param {
  constructor(value = 0) { this.value = value; this.events = []; }
  setValueAtTime(value, at) { this.value = value; this.events.push({kind:'set', value, at}); }
  linearRampToValueAtTime(value, at) { this.value = value; this.events.push({kind:'linear', value, at}); }
  exponentialRampToValueAtTime(value, at) { this.value = value; this.events.push({kind:'exponential', value, at}); }
  cancelScheduledValues() {}
}
class Node {
  constructor(ctx, kind) { this.ctx = ctx; this.kind = kind; this.connections = []; this.disconnected = false; ctx.nodes.push(this); }
  connect(node) { this.connections.push(node); return node; }
  disconnect() { this.connections.length = 0; this.disconnected = true; }
}
export class Source extends Node {
  constructor(ctx, kind) { super(ctx, kind); this.frequency = new Param(); this.starts = []; this.stops = []; this.ended = false; }
  start(at = this.ctx.currentTime) { this.starts.push(at); }
  stop(at = this.ctx.currentTime) { this.stops.push(at); this.stopAt = at; if (at <= this.ctx.currentTime) this.end(); }
  end() { if (!this.ended) { this.ended = true; this.onended?.(); } }
}
export class FakeAudioContext {
  constructor() {
    this.currentTime = 0; this.sampleRate = 8000; this.destination = {}; this.state = 'suspended';
    this.nodes = []; this.buffers = []; this.resumes = 0; contexts.push(this);
  }
  createOscillator() { return new Source(this, 'oscillator'); }
  createBufferSource() { return new Source(this, 'bufferSource'); }
  createGain() { return Object.assign(new Node(this, 'gain'), {gain:new Param(1)}); }
  createBiquadFilter() { return Object.assign(new Node(this, 'filter'), {frequency:new Param(350), Q:new Param(1)}); }
  createBuffer(channels, length, sampleRate) {
    const data = Array.from({length:channels}, () => new Float32Array(length));
    const buffer = {length, sampleRate, duration:length / sampleRate, getChannelData:i => data[i]};
    this.buffers.push(buffer); return buffer;
  }
  resume() { this.resumes++; this.state = 'running'; return Promise.resolve(); }
  advance(seconds) {
    this.currentTime += seconds;
    for (const node of this.nodes) if (node instanceof Source && node.stopAt <= this.currentTime) node.end();
  }
}
export const sources = () => contexts.flatMap(ctx => ctx.nodes).filter(node => node instanceof Source);
export const settle = () => { for (const ctx of contexts) ctx.advance(.06); };
export async function turnsUntil(predicate, message, limit = 2048) {
  for (let i = 0; i < limit; i++) {
    if (predicate()) return;
    await new Promise(resolve => setImmediate(resolve));
  }
  throw new Error(message);
}
