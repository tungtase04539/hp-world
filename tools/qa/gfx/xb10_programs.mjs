// Serialized into parity pages only. Keep raw linked GLSL even for exclusions.
export function programSourcesInit() {
  const shaders = new WeakMap(), linked = new WeakMap();
  window.__xb10LinkedSources = linked;
  for (const ctor of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!ctor) continue;
    const p = ctor.prototype, source = p.shaderSource, link = p.linkProgram;
    p.shaderSource = function(shader, text) { shaders.set(shader, String(text)); return source.call(this, shader, text); };
    p.linkProgram = function(program) {
      const value = link.call(this, program), sources = { vertex: [], fragment: [] };
      for (const shader of this.getAttachedShaders(program) || []) {
        const text = shaders.get(shader) ?? this.getShaderSource(shader);
        sources[this.getShaderParameter(shader, this.SHADER_TYPE) === this.VERTEX_SHADER ? 'vertex' : 'fragment'].push(text);
      }
      linked.set(program, sources); return value;
    };
  }
  window.__xb10ObserveRenderer = renderer => {
    if (window.__xb10ProgramAudit) throw Error('Duplicate parity program observer');
    const compile = renderer.compileAsync, draw = renderer.renderBufferDirect;
    const owners = new Map(), origins = new Map(), drawn = new Set(), records = [], listeners = [];
    let retained = new Set(), trace = null, sceneTarget = null;
    const now = () => window.__xb10NativeClock?.now() ?? performance.now();
    const targetInfo = () => {
      const target = renderer.getRenderTarget();
      return { kind: target === null ? 'screen' : target === sceneTarget ? 'sceneRT' : 'renderTarget',
        width: target?.width ?? null, height: target?.height ?? null,
        colorSpace: target?.texture?.colorSpace ?? renderer.outputColorSpace,
        toneMapping: renderer.toneMapping, outputColorSpace: renderer.outputColorSpace };
    };
    const attached = object => {
      for (let node = object; node; node = node.parent) if (node.isScene) return true;
      return false;
    };
    const materials = object => [object.material].flat().concat(object.customDepthMaterial, object.customDistanceMaterial).filter(Boolean);
    const programsOf = material => [...(renderer.properties.get(material).programs?.values() || [])];
    const observe = (entry, previous) => {
      const used = new Set(entry.materials.flatMap(programsOf));
      // Nested environment/PMREM compilation may create unrelated programs.
      // A new cache entry alone is not proof that the GLB material owns it.
      for (const p of used) if (!previous.has(p)) origins.set(p, entry);
      for (const p of used) { if (!owners.has(p)) owners.set(p, new Set()); owners.get(p).add(entry); }
    };
    renderer.compileAsync = function(object, ...args) {
      const urls = new Set(), mats = new Set();
      object.traverse(node => {
        for (const m of materials(node)) mats.add(m);
        for (let parent = node; parent; parent = parent.parent) {
          for (const key of ['lodKey', 'lodLite']) if (parent.userData?.[key]) urls.add(parent.userData[key]);
        }
      });
      const entry = { id: records.length, object, materials: [...mats], urls: [...urls].sort(), state: 'pending', removed: false };
      records.push(entry);
      const compileTrace = trace && entry.urls.length ? { ownerId: entry.id, urls: entry.urls,
        startedAtMs: now(), target: targetInfo(), state: 'pending' } : null;
      if (compileTrace) {
        trace.firstGlbCompile ??= compileTrace;
        trace.glbCompiles.push(compileTrace);
      }
      if (entry.urls.length && object.addEventListener && attached(object)) {
        const removed = () => { entry.removed = true; };
        object.addEventListener('removed', removed); listeners.push(() => object.removeEventListener('removed', removed));
      }
      const previous = new Set(renderer.info.programs || []);
      const finished = state => {
        entry.state = state;
        if (compileTrace) Object.assign(compileTrace, { state, completedAtMs: now() });
      };
      const failed = error => { finished(error?.name === 'AbortError' ? 'cancelled' : 'error'); entry.error = String(error); throw error; };
      try {
        const pending = compile.call(this, object, ...args);
        observe(entry, previous);
        return Promise.resolve(pending).then(value => { finished('complete'); return value; }, failed);
      } catch (error) { observe(entry, previous); return failed(error); }
    };
    renderer.renderBufferDirect = function(camera, scene, geometry, material, ...args) {
      const value = draw.call(this, camera, scene, geometry, material, ...args);
      const program = renderer.properties.get(material).currentProgram;
      if (program) drawn.add(program);
      return value;
    };
    const observedCompile = renderer.compileAsync, observedDraw = renderer.renderBufferDirect;
    window.__xb10ProgramAudit = {
      schema: 'hp-xb10-program-owners/1',
      traceGlbCompiles(state, target) { trace = state; sceneTarget = target; },
      retain(materials) { retained = materials; },
      snapshot(scene) {
        const live = new Set(retained), protectedPrograms = new Set();
        scene.traverse(object => { for (const m of materials(object)) live.add(m); });
        for (const material of live) for (const p of programsOf(material)) protectedPrograms.add(p);
        return new Map((renderer.info.programs || []).map(p => {
          const entries = [...(owners.get(p) || [])];
          // Unknown ownership, ordinary compile errors, hidden/resident content,
          // shared programs, submitted draws and retained warm layouts all stay.
          const orphan = !!origins.get(p) && entries.length > 0 && !drawn.has(p) && !protectedPrograms.has(p) &&
            entries.every(e => e.urls.length > 0 && !attached(e.object) && (e.state === 'cancelled' || e.removed && e.state !== 'error'));
          return [p, { excluded: orphan, reason: orphan ? 'cancelled-glb-only-no-live-owner-or-draw' : null,
            drawn: drawn.has(p), protected: protectedPrograms.has(p), owners: entries.map(e => ({ id: e.id, urls: e.urls, state: e.state, removed: e.removed, attached: attached(e.object), error: e.error ?? null })) }];
        }));
      },
      release() {
        for (const off of listeners) off();
        if (renderer.compileAsync === observedCompile) renderer.compileAsync = compile;
        if (renderer.renderBufferDirect === observedDraw) renderer.renderBufferDirect = draw;
        owners.clear(); origins.clear(); drawn.clear(); records.length = 0; retained = new Set();
        trace = null; sceneTarget = null;
        delete window.__xb10ProgramAudit; delete window.__xb10ObserveRenderer;
      },
    };
  };
}
