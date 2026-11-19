// Capture-only expansion: keep the approved first cast and add invented classmates/alumni.
export const CROWD_COUNT = 128;
export function schoolRoster(base) {
  const rows = base.map(row => ({...row}));
  const male = ['Khang', 'Khôi', 'Lâm', 'Quân', 'Sơn', 'Thiện', 'Tuấn', 'Vinh'];
  const female = ['Diệp', 'Hạnh', 'Liên', 'Mai', 'Ngân', 'Oanh', 'Thảo', 'Yến'];
  const families = ['Bùi', 'Đào', 'Đinh', 'Lương'];
  for (let i = 0; rows.length < CROWD_COUNT; i++) {
    const gender = i % 2 ? 'f' : 'm', given = (gender === 'f' ? female : male)[Math.floor(i / 2) % 8];
    if (i < 32) rows.push({kind:'s', given, gender, khoa:['2024–2027','2025–2028','2026–2029'][i % 3]});
    else {
      const year = 1988 + i % 29;
      rows.push({kind:'a', name:`${families[Math.floor((i - 32) / 8)]} ${gender === 'f' ? 'Thu' : 'Minh'} ${given}`, gender, khoa:`${year}–${year + 3}`});
    }
  }
  return rows;
}

export function captureAvatarSource(source) {
  const changes = [
    [/nqOf\(netId\)\s*\{/, 'filmRig(netId) { return avatars.get(netId)?.rig ?? null; }, nqOf(netId) {'],
    [/const CAP_BY_TIER\s*=\s*\(?t\)?\s*=>\s*\(?t\s*>=\s*2\s*\?\s*96\s*:\s*40\)?;/, 'const CAP_BY_TIER = (t) => (t >= 2 ? 140 : 40);'],
    [/const nearLimit\s*=\s*tier\s*>=\s*3\s*\?\s*45\s*:\s*tier\s*>=\s*2\s*\?\s*32\s*:\s*RIG_SHOW;/, 'const nearLimit = tier >= 3 ? 400 : tier >= 2 ? 32 : RIG_SHOW;'],
    [/const DRAW_R\s*=\s*200;/, 'const DRAW_R = 400;'],
    [/const meshyAppearance\s*=\s*staging\s*\?\s*savedStage\?\.meshy\s*:[^;]+;/,
      "const meshyAppearance = staging ? savedStage?.meshy : g.walk && (a.nqLook !== 'none' || !a.app.outfit || a.app.outfit >= 32) && !a.app.prop;"],
  ];
  for (const [before, after] of changes) {
    if (!before.test(source)) throw Error('Packaged remote-avatar hook changed: ' + before);
    source = source.replace(before, after);
  }
  return source;
}

// Hold gestures otherwise switch male avatars back to the original lunging Idle.
export function captureCharacterSource(source) {
  source=source.replace(/weight\s*\+=\s*sw\.array\[i\s*\*\s*4\s*\+\s*k\]/g,'weight += sw.getComponent(i,k)');
  for(const prefix of ['!!maleIdlePose', "next === 'Idle'", 'next === "Idle"']) {
    const escaped=prefix.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replaceAll(' ', '\\s*');
    const re=new RegExp('('+escaped+'[^;?]+?)\\s*&&\\s*!hold\\s*&&');
    source=source.replace(re,'$1 &&');
  }
  return source;
}
export function captureFlagSource(source) {
  const hook=/update\(\s*state\s*,\s*nowMs\s*\)\s*\{/;
  if(!hook.test(source))throw Error('Packaged flag update hook changed');
  return source.replace(hook,'update(state,nowMs){if(globalThis.__filmRaisedFlag===true)state={...state,phase:"show",tPhase:1};');
}

