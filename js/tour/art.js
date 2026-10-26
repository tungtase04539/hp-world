// Original geometric drawings, generated locally; no external image assets.
const paths={
 theatre:'m16 48H80V75H16ZM12 48L48 25 84 48ZM27 52V70M41 52V70M55 52V70M69 52V70M10 79H86',
 bowl:'m19 49H77Q72 75 48 75Q24 75 19 49ZM28 39Q20 29 31 19M47 39Q39 29 50 19M66 39Q58 29 69 19M35 79H61',
 roofs:'m8 46L16 30 24 46 32 30 40 46 48 30 56 46 64 30 72 46 80 30 88 46M10 46H86M12 46V70M29 46V70M47 46V70M65 46V70M84 46V70M9 73H88M18 65L21 57 24 65M52 64L55 55 59 64',
 statue:'m26 79H70V66H26ZM35 66L39 46 36 35 48 28 59 37 58 58 63 66M48 28V19M60 38L73 21M73 21V61M28 84H68',
 waves:'m13 37Q24 25 36 37T60 37T84 37M13 53Q24 41 36 53T60 53T84 53M13 69Q24 57 36 69T60 69T84 69M62 18H81',
 cart:'m17 49H73V71H17ZM13 49H79M24 71V78M66 71V78M30 78a4 4 0 1 0 1 0M63 78a4 4 0 1 0 1 0M25 37H52L48 49H29ZM31 31Q23 24 32 17M45 31Q37 24 46 17M64 28a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M72 23V33',
 crane:'m21 74V25H73M17 29L72 18M72 18V53M67 53Q72 64 77 53M13 77H31M25 30L52 74M52 74H81M12 85Q23 77 34 85T56 85T79 85'
};
export function stampSvg(stamp){
 const color=/^#[0-9a-f]{6}$/i.test(stamp.color)?stamp.color:'#345e98';
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" aria-hidden="true"><rect x="4" y="4" width="88" height="88" rx="18" fill="#fff3db" stroke="${color}" stroke-width="3" stroke-dasharray="3 3"/><path d="${paths[stamp.shape]||paths.waves}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
