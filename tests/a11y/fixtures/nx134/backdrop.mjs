const canvas = document.querySelector('canvas'), context = canvas.getContext('2d');
window.worldFrames = 0;
function animate() {
  window.worldFrames++;
  context.fillStyle = `rgb(${window.worldFrames % 255},100,180)`;
  context.fillRect(0,0,canvas.width,canvas.height);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
