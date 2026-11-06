function instrument(rel, source, mode = "normal") {
  const edits = [];
  const rep = (needle, value) => {
    if (!source.includes(needle)) throw Error("E3c1 hook missing: " + rel + " " + needle.slice(0, 80));
    source = source.replace(needle, value);
    edits.push(needle);
  };
  const prefix = "import {probe as E3Q} from '/tools/qa/e3c/e3c1_probe.mjs';\n";
  if (rel === "js/cellsink.js") {
    source = prefix + source;
    rep("  // 4) tr\xF9ng l\u1EB7p gi\u1EEFa c\xE1c nh\xE0 c\xF2n l\u1EA1i", "  E3Q.preCells(bl,D,claimRects,KX,KZ);\n  // 4) tr\xF9ng l\u1EB7p gi\u1EEFa c\xE1c nh\xE0 c\xF2n l\u1EA1i");
    if (source.includes("// 3d PINNED")) {
      source = source.replace("  E3Q.preCells(bl,D,claimRects,KX,KZ);\n", "");
      rep("  // 3d PINNED", "  E3Q.preCells(bl,D,claimRects,KX,KZ);\n  // 3d PINNED");
    }
    rep("  sink.release();\n  if (typeof console", "  E3Q.postCells(items,cols,fcs,colliders,realFC,claimRects,KX,KZ);\n  sink.release();\n  if (typeof console");
  }
  if (rel === "js/citygen.js") {
    source = prefix + source;
    rep("  // T\u01AF\u1EDCNG CHUNG sau khi gi\u1EBFt nh\xE0", "  E3Q.census(D,ctx,panoHit,parkKeep,PKEEP,LAND_H,maxR2);\n  // T\u01AF\u1EDCNG CHUNG sau khi gi\u1EBFt nh\xE0");
    rep("    const NT = DT ? nearOf(CX[b], CZ[b]) : null;", "    const NT = DT ? nearOf(CX[b], CZ[b]) : null;\n    const e3start=E3Q.rowStart(b,[M,DT,NT]);");
    rep("    st.built++;", "    E3Q.rowEnd(b,[M,DT,NT],e3start);\n    st.built++;");
    rep("  // GI\u1EA2I PH\xD3NG B\u1EA2N CPU", "  for(const m of [...meshes,...detMeshes,...nearMeshes]) E3Q.mesh(m);\n  // GI\u1EA2I PH\xD3NG B\u1EA2N CPU");
    if (mode === "lookoff") {
      rep("pin.look === 'hospital'", "false && pin.look === 'hospital'");
    }
  }
  if (rel === "js/world.js") {
    source = prefix + source;
    rep("plinth.rotation.y = ang; scene.add(plinth);", "plinth.rotation.y = ang; scene.add(plinth); E3Q.strip(plinth,name,'plinth');");
    rep("cap.rotation.y = ang; scene.add(cap);", "cap.rotation.y = ang; scene.add(cap); E3Q.strip(cap,name,'cap');");
    rep("    _fab = buildRealFabric(scene,", "    E3Q.beforeFabric(fabricData(),world);\n    _fab = buildRealFabric(scene,");
    rep("    world.rbData = fabricData(); world.rbGrid = _fab.grid;", "    world.rbData = fabricData(); world.rbGrid = _fab.grid;\n    E3Q.beforeFlush(world,colliders,FEATURED_CLEAR);");
    rep("    // W3-B \xD4 \u0110\u1EA4T:", "    E3Q.afterFlush(world,colliders,FEATURED_CLEAR);\n    // W3-B \xD4 \u0110\u1EA4T:");
    rep("world.freezeStatic = (shadowOn) => {", "world.freezeStatic = (shadowOn) => {\n  E3Q.freeze(world,scene,colliders,FEATURED_CLEAR);");
  }
  if (rel === "js/device.js") rep("msaa: TIER >= 2 ? 4 : 0", "msaa: 0");
  if (rel === "js/main.js") {
    rep("  if (composer) { scenePass.camera = rcam; composer.render(); }", "  E3Q.frameBegin(renderer);\n  if (composer) { scenePass.camera = rcam; composer.render(); }");
    rep("  else renderer.render(scene, rcam);", "  else renderer.render(scene, rcam);\n  E3Q.frameEnd(renderer,scene);");
    source = prefix + source;
  }
  return { source, edits };
}
export {
  instrument
};
