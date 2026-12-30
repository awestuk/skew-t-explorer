buildLand(0);
example(0);
let sizing = new ResizeObserver(() => redraw());
sizing.observe($('plotBox'));
sizing.observe($('landscape'));
Promise.all([document.fonts.ready, skyVolumes.ready]).then(() => {
  redraw();
  requestAnimationFrame(animation);
});
