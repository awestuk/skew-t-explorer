let skyTime = 0,
  moving = !matchMedia('(prefers-reduced-motion:reduce)').matches,
  hide = false,
  view,
  plotCache = document.createElement('canvas'),
  pulse = 0;
function prepare(cv, w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, devicePixelRatio)) {
  cv.width = Math.round(w * d);
  cv.height = Math.round(h * d);
  let c = cv.getContext('2d');
  c.setTransform(d, 0, 0, d, 0, 0);
  return c;
}
function makeView(W, H) {
  const hi = sample(viewTop).p,
    ground = rows[0].p,
    range = Math.log(ground / hi);
  const top = 17,
    bottom = H - Math.max(41, H * 0.142);
  let left = 46,
    right = W - (rows.some((a) => a.spd != null) ? 54 : 16),
    dy = bottom - top;
  let skew = clamp(42 + 6 * range, 32, 56);
  const level = (p) => Math.log(ground / p);
  let all = data.filter((a) => a.z <= viewTop),
    lo = Math.min(-10, ...all.map((a) => a.d + level(a.p) * skew)) - 4,
    high = Math.max(28, ...all.flatMap((a) => [a.t, a.q].map((t) => t + level(a.p) * skew))) + 4;
  if (pair) {
    for (let a of choice ? pair.o.list : pair.m.list)
      if (a.p >= hi && a.p <= ground) {
        lo = Math.min(lo, a.d + level(a.p) * skew - 3);
        high = Math.max(high, a.t + level(a.p) * skew + 3);
      }
  }
  let dx = (right - left) / (high - lo);
  let y = (p) => bottom - (dy * level(p)) / range,
    x = (p, t) => left + dx * (t + level(p) * skew - lo);
  return {
    left,
    right,
    top,
    bottom,
    hi,
    ground,
    W,
    H,
    skew,
    lo,
    dx,
    range,
    x,
    y,
    py: (Y) => ground * Math.exp(-clamp((bottom - Y) / dy) * range),
  };
}
function barb(c, x, y, dir, spd) {
  c.save();
  c.translate(x, y);
  c.scale(0.83, 0.83);
  c.rotate(((dir - 90) * Math.PI) / 180);
  let n = Math.round(spd / 5);
  c.strokeStyle = c.fillStyle = '#3c576b';
  c.lineWidth = 1.35;
  c.beginPath();
  if (n === 0) c.arc(0, 0, 3, 0, 7);
  else {
    c.moveTo(0, 0);
    c.lineTo(20, 0);
    let u = 20;
    while (n >= 10) {
      poly(c, [u, 0, u + 3, -8, u - 4, 0], '#3c576b');
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(u, 0);
      u -= 6;
      n -= 10;
    }
    if (n === 1 && u === 20) u -= 4;
    while (n > 0) {
      let f = n > 1 ? 1 : 0.55;
      c.moveTo(u, 0);
      c.lineTo(u + 4 * f, -9 * f);
      u -= 3.9;
      n -= 2;
    }
  }
  c.stroke();
  c.restore();
}
function chart(c, v, exporting = false) {
  let { W, H, left, right, hi, top, bottom, x, y, ground, py } = v;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, W, H);
  c.font = '11px Inter, sans-serif';
  function line(a, b, u, v, color, w = 1, d = []) {
    c.beginPath();
    c.setLineDash(d);
    c.moveTo(a, b);
    c.lineTo(u, v);
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
    c.setLineDash([]);
  }
  let pressureTicks = [],
    int = v.range > 0.85 ? 100 : v.range < 0.28 ? 25 : 50;
  for (let p = Math.ceil(hi / int) * int; p <= ground; p += int) pressureTicks.push(p);
  c.save();
  c.beginPath();
  c.rect(left, top, right - left, bottom - top);
  c.clip();
  c.fillStyle = '#fcfdfe';
  c.fillRect(left, top, right - left, bottom - top);
  if (!hide && !exporting) {
    for (let b of bands) {
      let y0 = y(sample(b.base).p),
        y1 = y(sample(b.top).p);
      c.fillStyle = '#00ac9716';
      c.fillRect(left, y1, right - left, y0 - y1);
    }
    for (let b of inversions) {
      let y0 = y(sample(b.base).p),
        y1 = y(sample(b.top).p);
      c.fillStyle = '#eb9d2727';
      c.fillRect(left, y1, right - left, y0 - y1);
    }
  }
  for (let t = -180; t <= 80; t += 5) {
    line(
      x(ground, t),
      bottom,
      x(hi, t),
      top,
      t === 0 ? '#508fcd' : t % 10 ? '#e9e2df' : '#daccc8',
      t === 0 ? 1.45 : 0.8,
      t === 0 ? [5, 3] : [],
    );
  }
  for (let k = 220; k <= 530; k += 10) {
    c.beginPath();
    for (let j = 0; j <= 60; j++) {
      let h = lerp(bottom, top, j / 60),
        p = py(h);
      c.lineTo(x(p, k * (p / 1000) ** 0.2854 - 273.15), h);
    }
    c.lineWidth = 0.9;
    c.strokeStyle = '#dfbd864e';
    c.stroke();
  }
  for (let m of [0.4, 1, 2, 4, 6, 8, 12, 16, 20, 24]) {
    c.beginPath();
    for (let j = 0; j <= 30; j++) {
      let Y = lerp(bottom, top, j / 30),
        p = py(Y),
        s = Math.log((p * m) / (622 + m) / 6.112);
      c.lineTo(x(p, (243.12 * s) / (17.62 - s)), Y);
    }
    c.lineWidth = 0.8;
    c.setLineDash([4, 5]);
    c.strokeStyle = '#53a69e54';
    c.stroke();
    c.setLineDash([]);
  }
  for (let p of pressureTicks) line(left, y(p), right, y(p), '#bacbd690');
  function trace(k, col, size, dash = []) {
    c.beginPath();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    for (let a of data) c.lineTo(x(a.p, a[k]), y(a.p));
    c.setLineDash(dash);
    c.lineWidth = size;
    c.strokeStyle = col;
    c.stroke();
    c.setLineDash([]);
  }
  if (pair && !exporting) {
    let other = choice ? pair.o.list : pair.m.list;
    c.setLineDash([4, 4]);
    c.lineWidth = 2.1;
    for (let k of ['d', 't']) {
      c.beginPath();
      c.strokeStyle = k === 'd' ? '#00836594' : '#d9463499';
      for (let a of other) c.lineTo(x(a.p, a[k]), y(a.p));
      c.stroke();
    }
    c.setLineDash([]);
  }
  trace('d', '#008365', 2.8);
  trace('t', '#d94634', 2.8);
  if (showParcel && !exporting) trace('q', '#7751c8', 2.15, [6, 5]);
  if (!hide && !exporting && showParcel && lcl != null && lcl < viewTop) {
    let a = sample(lcl),
      X = x(a.p, a.q),
      Y = y(a.p);
    line(X - 40, Y, X, Y, '#7952cc', 1.3, [4, 3]);
    c.fillStyle = '#7952cc';
    c.beginPath();
    c.arc(X, Y, 4, 0, 7);
    c.fill();
    c.textAlign = 'right';
    c.font = '600 11px Inter, sans-serif';
    c.fillText('LCL', X - 43, Y + 4);
  }
  c.restore();
  c.strokeStyle = '#bbcbd5';
  c.lineWidth = 1;
  c.strokeRect(left, top, right - left, bottom - top);
  c.textAlign = 'right';
  c.fillStyle = '#526b7d';
  for (let p of pressureTicks) c.fillText(p, left - 7, y(p) + 4);
  c.fillText('hPa', left - 6, 11);
  c.textAlign = 'center';
  for (let t = -120; t <= 80; t += v.dx < 4 ? 10 : 5) {
    let X = x(ground, t);
    if (X >= left + 3 && X <= right - 5) {
      c.fillStyle = t === 0 ? '#1764a1' : '#536e81';
      c.fillText(t, X, bottom + 17);
    }
  }
  c.fillStyle = '#456174';
  c.fillText('Temperature (°C)', (left + right) / 2, bottom + 35);
  let prev = bottom + 44;
  for (let a of rows) {
    let Y = y(a.p);
    if (a.spd == null || Y < top + 5 || prev - Y < 32) continue;
    barb(c, W - 26, Y, a.dir, a.spd);
    prev = Y;
  }
  if (rows.some((a) => a.spd != null)) {
    c.textAlign = 'center';
    c.fillText('kt', W - 26, bottom + 35);
  }
}
function chartGuide() {
  if (!view || !plotCache.width || !plotCache.height) return;
  let cv = $('plot'),
    c = cv.getContext('2d'),
    { W, H, x, y, left, right } = view;
  c.drawImage(plotCache, 0, 0, W, H);
  let a = sample(cursor),
    Y = y(a.p);
  c.beginPath();
  c.setLineDash([5, 4]);
  c.strokeStyle = '#193f58';
  c.lineWidth = 1.4;
  c.moveTo(left, Y);
  c.lineTo(right, Y);
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = '#173b55';
  c.beginPath();
  c.roundRect(3, Y - 10, 41, 20, 5);
  c.fill();
  c.fillStyle = 'white';
  c.font = '600 11px Inter,sans-serif';
  c.textAlign = 'center';
  c.fillText(Math.round(a.p), 23, Y + 4);
  for (let [k, col] of [
    ['d', '#008365'],
    ['t', '#d94634'],
  ]) {
    c.fillStyle = 'white';
    c.strokeStyle = col;
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(x(a.p, a[k]), Y, 4.3, 0, 7);
    c.fill();
    c.stroke();
  }
}
function skyY(z) {
  if (!view) return 0;
  return (view.y(sample(z).p) * $('sky').clientHeight) / view.H;
}
function sky() {
  if (hide || !view) return;
  let canvas = $('sky'),
    c = canvas.getContext('2d'),
    W = canvas.clientWidth,
    H = canvas.clientHeight,
    B = skyY(0),
    t = skyTime;
  let grey = bands.some((b) => b.rain && !b.steep),
    fog = bands.some((b) => b.fog);
  c.fillStyle = grad(
    c,
    0,
    0,
    B,
    grey ? ['#425977', '#8798ac', '#cbd3d7'] : ['#246aa9', '#539ed7', '#8fc9ef', '#c8e7f2', '#fff2d9'],
  );
  c.fillRect(0, 0, W, H);
  let g = c.createRadialGradient(W * 0.16, H * 0.33, 0, W * 0.16, H * 0.33, W * 0.59);
  g.addColorStop(0, '#ffefba40');
  g.addColorStop(1, '#fffffa00');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  let h = (H - B) / 0.18;
  c.drawImage(land, 0, H - h, W, h);
  for (let i = bands.length - 1; i >= 0; i--) {
    let b = bands[i],
      bottom = skyY(b.base),
      top = skyY(b.top),
      depth = bottom - top;
    if (b.base > viewTop || depth < 1) continue;
    let v = sample((b.top + b.base) / 2).spd,
      dx = v ? (t * v * 0.00075) % 1.5 : 0;
    if (b.steep) {
      let x0 = W * (0.55 + 0.11 * Math.sin((dx * Math.PI * 2) / 1.5));
      // The diagnosis sets both boundaries. The full-height cell touches the
      // sounding top, with younger neighbours sharing its condensation level.
      const age = soundingStage(b, depth / W);
      const patch = depth / age;
      if (b.rain || b.virga)
        rain(
          c,
          x0,
          Math.min(W * 0.43, patch * 402),
          bottom,
          b.virga ? bottom + (B - bottom) * 0.73 : H,
          b.virga,
          t,
        );
      const smaller = Math.min(patch * 0.72, W / 1100);
      // Let nearby turrets build and fade beneath the diagnosed upper limit.
      const young = age * (0.46 + 0.21 * Math.sin(t * 0.38 + i));
      skyVolumes.cell(c, i + '-right', W * 0.97, bottom, age * 0.59, smaller, 0.89);
      skyVolumes.cell(c, i + '-left', W * 0.055, bottom, age * 0.82, smaller, 0.94);
      skyVolumes.cell(c, i + '-young', x0 - W * 0.26, bottom, young, smaller * 0.84, 0.84);
      skyVolumes.cell(c, i + '-main', x0, bottom, age, patch);
    } else {
      if (b.rain || b.virga)
        rain(c, W * 0.5, W * 1.5, bottom, b.virga ? bottom + (B - bottom) * 0.73 : H, b.virga, t);
      skyVolumes.bank(c, i + '-bank', W, bottom, depth, dx / 1.5, b.fog ? 0.56 : b.rain ? 0.99 : 0.91);
      if (b.fog) {
        c.fillStyle = grad(c, 0, top - 10, H, ['#edf0f200', '#f1f2f6ff', '#c2d4df93']);
        c.fillRect(0, top - 10, W, H);
      }
    }
    if (b.rain) {
      c.fillStyle = b.steep ? '#15294537' : '#19304950';
      c.fillRect(0, 0, W, H);
    }
  }
}
function rain(c, x, w, y, b, virga, time) {
  let d = b - y;
  if (d < 2) return;
  seed = 726;
  for (let j = 0; j < (virga ? 540 : 280); j++) {
    let f = random() - 0.5,
      X = x + f * w,
      Y = y + d * (virga ? 0.55 + random() * 0.28 + 0.16 * Math.cos(37 * f + time * 0.26) : 1);
    const lean = Math.min(36, 0.32 * (Y - y)) * (1 + 0.2 * Math.sin(f * 23));
    c.strokeStyle = grad(
      c,
      0,
      y,
      Y,
      virga ? ['#384e762f', '#5575921a', '#829dad00'] : ['#36497446', '#6f869c2e', '#829dad41'],
    );
    c.lineWidth = 0.6 + random() * (virga ? 3 : 4);
    c.beginPath();
    c.moveTo(X, y - 3);
    c.quadraticCurveTo(X + 1, y + d * 0.3, X + lean, Y);
    c.stroke();
  }
  if (virga) return;
  c.strokeStyle = '#f0f8ff80';
  c.lineWidth = 0.86;
  c.beginPath();
  for (let i = 0; i < 340; i++) {
    let z = (random() + time * (0.97 + random())) % 1,
      X = x + w * (random() - 0.5) + z * 25,
      Y = y + d * z;
    c.moveTo(X, Y);
    c.lineTo(X + 1, Y + 6);
  }
  c.stroke();
}
function renderViews() {
  if (
    !$('plot').clientWidth ||
    !$('plot').clientHeight ||
    !$('sky').clientWidth ||
    !$('sky').clientHeight
  )
    return;
  let c = prepare($('plot'));
  prepare($('sky'));
  view = makeView($('plot').clientWidth, $('plot').clientHeight);
  chart(prepare(plotCache, view.W, view.H), view);
  sky();
  labels();
  inspect(cursor);
}
function labels() {
  let used = [],
    items = [];
  for (let b of bands) {
    items.push([
      b.base,
      b.fog ? 'Fog possible' : b.base === 0 ? 'Moist at ground' : 'Base ≈ ' + alt(b.base),
    ]);
    if (!b.open) items.push([b.top, 'Top ≈ ' + alt(b.top)]);
  }
  if (zeros.length) items.push([zeros[0], '0°C · ' + alt(zeros[0])]);
  let box = $('skyLabels');
  box.replaceChildren();
  for (let [z, label] of items) {
    let y = skyY(z);
    if (z > viewTop || used.some((v) => Math.abs(v - y) < 35)) continue;
    let el = document.createElement('div');
    el.style.top = y + 'px';
    el.textContent = label;
    box.append(el);
    used.push(y);
  }
}
