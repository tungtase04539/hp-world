// Original canvas artwork, interpreted from the owner's N005 floor photograph.
// Sixteen curved, interlacing sectors; photographs are never texture inputs.
export const FLOOR_PALETTE = Object.freeze({
  red: '#884d3c', grey: '#626864', cream: '#c9c5b1', black: '#353c38', granito: '#9d9e92',
});

export function drawNhakenFloor(ctx, size, seed = 1411) {
  if (!Number.isInteger(size) || size < 32) throw new RangeError('floor canvas size');
  let state = seed >>> 0;
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
  const centre = size / 2, outer = size * (3.2 / 10.4), tau = Math.PI * 2;
  ctx.fillStyle = FLOOR_PALETTE.granito;
  ctx.fillRect(0, 0, size, size);
  const circle = (r, color) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(centre, centre, r, 0, tau); ctx.fill();
  };
  circle(outer, FLOOR_PALETTE.black);
  circle(outer * .942, FLOOR_PALETTE.cream);

  // Three staggered rows of curved diamonds share both their vertices and
  // boundary samples. The two opposing curve families make the woven pattern;
  // sixteen outer red diamonds end in points against the cream ground.
  const point = (r, angle) => [centre + outer * r * Math.cos(angle), centre + outer * r * Math.sin(angle)];
  const rows = [
    { radii: [.273, .48, .70], offset: .5, color: FLOOR_PALETTE.black },
    { radii: [.48, .70, .86], offset: 0, color: FLOOR_PALETTE.grey },
    { radii: [.70, .86, .942], offset: .5, color: FLOOR_PALETTE.red },
  ];
  for (const row of rows) {
    for (let sector = 0; sector < 16; sector++) {
      const angle = (sector + row.offset) * tau / 16;
      const [inner, mid, outerRadius] = row.radii;
      const corners = [[outerRadius,angle],[mid,angle+tau/32],[inner,angle],[mid,angle-tau/32]];
      ctx.fillStyle = row.color;
      ctx.beginPath();
      for (let edge = 0; edge < 4; edge++) for (let j = 0; j <= 16; j++) {
        const t = j / 16, a = corners[edge], b = corners[(edge + 1) % 4];
        const [x,y] = point(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);
        if (!edge && !j) ctx.moveTo(x,y); else ctx.lineTo(x,y);
      }
      ctx.closePath(); ctx.fill();
    }
  }
  // One central red/cream medallion with four concave red lobes, as photographed.
  circle(outer * .273, FLOOR_PALETTE.red);
  circle(outer * .248, FLOOR_PALETTE.cream);
  ctx.fillStyle = FLOOR_PALETTE.red;
  ctx.beginPath();
  for (let j = 0; j <= 128; j++) {
    const angle = j * tau / 128;
    const r = outer * (.19 + .052 * Math.cos(angle * 4));
    const x = centre + r * Math.cos(angle), y = centre + r * Math.sin(angle);
    if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.closePath(); ctx.fill();

  // Seeded aggregate in the actual native canvas, applied to every material.
  // Uniform boundaries keep the circular ring closed and preserve sector count.
  const image = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = (random() - .5) * 32 + (random() < .055 ? -28 : 0);
    for (let c = 0; c < 3; c++) image.data[i + c] = Math.max(0, Math.min(255, image.data[i + c] + grain));
  }
  ctx.putImageData(image, 0, 0);
}
