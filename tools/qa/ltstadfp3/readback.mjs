// Composer/resolve work can leave a non-default READ framebuffer bound. Read
// the displayed production back buffer and restore every touched GL binding.
export function readProductionPixels(renderer) {
  const gl = renderer.getContext(), width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
  const previous = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), buffer = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING), readBuffer = gl.getParameter(gl.READ_BUFFER);
  const data = new Uint8Array(width * height * 4);
  try {
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readBuffer(gl.BACK);
    if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('production back buffer incomplete');
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
  } finally {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, previous); gl.readBuffer(readBuffer); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
  }
  let nonblack = 0; for (let i = 0; i < data.length; i += 4) if (data[i] || data[i + 1] || data[i + 2]) nonblack++;
  if (!nonblack) throw Error('blank production color readback; cannot certify pixels');
  return { width, height, data, nonblack, framebuffer: 'default-back', previousReadWasDefault: previous === null };
}
