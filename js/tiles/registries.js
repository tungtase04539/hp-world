// Per-tile ownership; consumers subscribe without mutating the core's arrays.
export function createTileRegistries() {
  const stores = Object.fromEntries(['collision','roadnet','traffic','npc'].map(k=>[k,new Map()]));
  const listeners=new Set();
  const registries=Object.keys(stores).map(kind=>({
    register(id,data) {
      const value=kind==='collision'?data.collisions:kind==='npc'?data.layers.sidewalks||[]:data.layers.roads||[];
      stores[kind].set(id,value);
      try { for(const fn of listeners)fn(kind,id,value); }
      catch(e){ stores[kind].delete(id); throw e; }
      return ()=>{stores[kind].delete(id);for(const fn of listeners)fn(kind,id,null);};
    }
  }));
  return {stores,registries,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);}};
}
