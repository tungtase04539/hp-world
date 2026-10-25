import { BUDGETS, candidates } from './policy.js';

// Loader returns CPU buffers; mount returns a resource owner with dispose().
// One job bounds peak CPU/transfer memory. No unbounded cache or retry timer.
export class TileEngine {
  constructor({ index, tier = 1, budget = BUDGETS[tier], load, mount, registries = [], onError = () => {} }) {
    Object.assign(this, { index, budget, load, mount, registries, onError });
    this.resident = new Map(); this.wanted = new Set(); this.queue = [];
    this.failures = new Map(); this.disposed = false; this.pending = null;
    this.stats = { core: 'resident', tiles: 0, triangles: 0, bytes: 0, errors: 0 };
  }
  update(pose) {
    if (this.disposed) return;
    const choices = candidates(this.index, pose, this.budget).slice(0, this.budget.tiles);
    this.wanted = new Set(choices.map(t => t.id));
    this.rank = new Map(choices.map((t, i) => [t.id, i]));
    for (const id of this.resident.keys()) if (!this.wanted.has(id)) this.evict(id);
    if (this.pending && !this.wanted.has(this.pending.id)) this.pending.controller.abort();
    this.queue = choices.filter(t => !this.resident.has(t.id) && this.pending?.id!==t.id && (this.failures.get(t.id) || 0) < 3);
    this.pump();
  }
  evict(id) {
    const entry = this.resident.get(id); if (!entry) return;
    this.resident.delete(id);
    for (const undo of entry.undo.reverse()) { try { undo(); } catch (e) { this.error(e); } }
    try { entry.resource.dispose(); } catch (e) { this.error(e); }
    this.stats.tiles--; this.stats.bytes -= entry.bytes; this.stats.triangles -= entry.triangles;
  }
  error(e) { this.stats.errors++; try { this.onError(e); } catch {} }
  async pump() {
    if (this.pending || this.disposed) return;
    let job;
    do { job=this.queue.shift(); } while(job && (this.resident.has(job.id)||!this.wanted.has(job.id)));
    if (!job) return;
    const controller = new AbortController(); this.pending = { id: job.id, controller };
    let resource, undo = [];
    try {
      const data = await this.load(job.id, job.meta, controller.signal);
      if (this.disposed || controller.signal.aborted || !this.wanted.has(job.id)) return;
      const { bytes, triangles } = data;
      if (![bytes, triangles].every(n => Number.isSafeInteger(n) && n >= 0)) throw Error('Invalid tile cost');
      if (bytes > this.budget.bytes || triangles > this.budget.triangles) throw Error('Tile exceeds budget');
      // Never evict a higher-priority tile to admit a lower-priority tile.
      const fits = () => this.stats.tiles < this.budget.tiles && this.stats.bytes + bytes <= this.budget.bytes && this.stats.triangles + triangles <= this.budget.triangles;
      for (const id of [...this.resident.keys()].sort((a, b) => this.rank.get(b) - this.rank.get(a))) {
        if (fits()) break;
        if (this.rank.get(id) > this.rank.get(job.id)) this.evict(id);
      }
      if (!fits()) return;
      resource = this.mount(job.id, data);
      for (const registry of this.registries) {
        const release = registry.register(job.id, data);
        if (typeof release !== 'function') throw Error('Tile registry must return release function');
        undo.push(release);
      }
      this.resident.set(job.id, { resource, undo, bytes, triangles });
      this.stats.tiles++; this.stats.bytes += bytes; this.stats.triangles += triangles;
      resource = null; undo = [];
    } catch (e) {
      if (!controller.signal.aborted) { this.failures.set(job.id, (this.failures.get(job.id) || 0) + 1); this.error(e); }
    } finally {
      for (const release of undo.reverse()) { try { release(); } catch (e) { this.error(e); } }
      if (resource) resource.dispose();
      this.pending = null;
      if (!this.disposed) this.pump();
    }
  }
  dispose() {
    this.disposed = true; this.pending?.controller.abort(); this.queue = []; this.wanted.clear();
    for (const id of this.resident.keys()) this.evict(id);
    this.failures.clear();
  }
}
