// Interpolate precomputed, self-shadowed density fields on a common camera plane.
// All dimensions use one scale, including during changes in cloud depth.
function volumePair(series, height) {
  const last = series.length - 1;
  const target = clamp(height, series[0][0], series[last][0]);
  let upper = 1;
  while (upper < last && series[upper][0] < target) upper++;
  const [lo, a] = series[upper - 1],
    [hi, b] = series[upper];
  return { a, b, mix: (target - lo) / (hi - lo) };
}

const skyVolumes = (() => {
  const sources = SKYIMAGES;
  const load = (pairs) => pairs.map(([height, src]) => [height, Object.assign(new Image(), { src })]);
  const cells = load(sources.cells),
    decks = load(sources.decks);
  const ready = Promise.all(
    [...cells, ...decks].map(([, im]) =>
      im.complete
        ? null
        : new Promise((resolve) => {
            im.onload = im.onerror = resolve;
          }),
    ),
  );
  const caches = new WeakMap();
  function composite(c, slot, series, height, tint) {
    const { a, b, mix } = volumePair(series, height);
    if (!a.naturalWidth || !b.naturalWidth) return null;
    if (!caches.has(c)) caches.set(c, new Map());
    const cache = caches.get(c);
    if (!cache.has(slot)) cache.set(slot, document.createElement('canvas'));
    const layer = cache.get(slot);
    if (layer.source === a && layer.mix === mix && layer.tint === tint) return layer;
    if (layer.width !== b.width) layer.width = b.width;
    if (layer.height !== b.height) layer.height = b.height;
    const brush = layer.getContext('2d');
    brush.clearRect(0, 0, b.width, b.height);
    brush.save();
    brush.globalCompositeOperation = 'lighter';
    brush.globalAlpha = 1 - mix;
    brush.drawImage(a, 0, b.height - a.height);
    brush.globalAlpha = mix;
    brush.drawImage(b, 0, 0);
    brush.restore();
    if (tint) tint(layer);
    Object.assign(layer, { source: a, mix, tint });
    return layer;
  }
  function cell(c, slot, x, y, age, scale, alpha = 1, shear = 0, tint = null) {
    if (age <= 0 || scale <= 0 || alpha <= 0) return;
    const im = composite(c, slot, cells, age, tint);
    if (!im) return;
    c.save();
    c.globalAlpha = clamp(alpha) * clamp(age / 16);
    c.translate(x, y);
    c.transform(1, 0, -shear, 1, 0, 0);
    c.scale(scale / 1.55, scale / 1.55);
    c.drawImage(im, -605, 22 - im.height);
    c.restore();
  }
  // Overlap soft-edged tiles of a stratiform volume at the measured base.
  function bank(c, slot, width, bottom, depth, offset, alpha = 1, tint = null) {
    if (depth < 1) return;
    const age = clamp((depth * 740) / width, 12, 360);
    const im = composite(c, slot, decks, age, tint);
    if (!im) return;
    const scale = depth / age,
      period = scale * 532;
    c.save();
    c.globalAlpha = clamp(alpha);
    c.translate(((offset % 1) - 1) * period, bottom);
    c.scale(scale / 1.55, scale / 1.55);
    for (let i = 0; i <= Math.ceil(width / period) + 2; i++)
      c.drawImage(im, i * 532 * 1.55 - 605, 22 - im.height);
    c.restore();
  }
  return { ready, cell, bank };
})();
