const $ = (x) => document.getElementById(x),
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  lerp = (a, b, t) => a + (b - a) * t;
const deg = (x) => x.toFixed(1) + '°C',
  es = (t) => 6.112 * Math.exp((17.62 * t) / (243.12 + t)),
  mixr = (p, d) => (0.622 * es(d)) / (p - es(d)),
  tv = (t, r) => ((273.15 + t) * (1 + r / 0.622)) / (1 + r);
let feet = true,
  source = 'Example',
  name = '',
  rows = [],
  data = [],
  bands = [],
  inversions = [],
  zeros = [],
  cursor = 0,
  wide = false,
  showParcel = true,
  fly = false,
  lessons = [],
  focus = -1,
  viewTop = 0,
  plcl,
  lcl,
  cloudy = false,
  buoy = null,
  warning = '',
  current = 0,
  inspecting = false;
const height = (z) => Math.round((z * (feet ? 3.28084 : 1)) / 10) * 10,
  unit = () => (feet ? 'ft' : 'm'),
  alt = (z) => height(z).toLocaleString('en-GB') + ' ' + unit(),
  P = (p) => Math.round(p) + ' hPa',
  pct = (h) => Math.round(h * 100) + '%';
const presets = [
  [
    'Summer afternoon',
    [
      [1010, 23, 14],
      [975, 19.9, 13.8],
      [950, 17.7, 13.3],
      [925, 15.2, 12.1],
      [900, 13, 11],
      [875, 11, 10.5],
      [850, 9.6, 8.9],
      [825, 8, 7.4],
      [800, 6, 5],
      [785, 5.4, 3.9],
      [770, 7.5, -5],
      [750, 7, -8],
      [700, 3, -10],
      [650, -1, -17],
      [600, -5, -21],
      [550, -10, -25],
      [500, -16, -31],
      [400, -28, -45],
      [300, -43, -57],
      [250, -53, -65],
      [200, -57, -69],
    ],
  ],
  [
    'Coastal stratus',
    [
      [1018, 12, 8],
      [1000, 10.9, 8.3],
      [975, 9.8, 9.5],
      [950, 8.3, 8],
      [925, 7, 6.6],
      [910, 10, 0],
      [875, 11, -4],
      [800, 7, -6],
      [700, 0, -12],
      [600, -6, -19],
      [500, -16, -32],
      [400, -26, -45],
      [300, -44, -62],
      [200, -55, -68],
    ],
  ],
  [
    'Two cloud decks',
    [
      [1008, 16, 11],
      [975, 13.5, 10],
      [950, 11, 9.5],
      [925, 10, 9.5],
      [900, 8.7, 8.4],
      [875, 9.5, 1],
      [825, 8, -3],
      [775, 5, -7],
      [750, 3, -2],
      [725, 1, 0.3],
      [700, -0.5, -1],
      [675, -2.3, -3],
      [650, -3.9, -7],
      [600, -8, -17],
      [550, -11, -22],
      [500, -17, -30],
      [400, -30, -45],
      [300, -44, -58],
      [200, -58, -70],
    ],
  ],
  [
    'Dry inversion',
    [
      [1026, 12, 4],
      [1000, 10, 0],
      [975, 9, -3],
      [950, 11, -6],
      [925, 14, -7],
      [900, 14, -10],
      [850, 11, -11],
      [800, 9, -7],
      [750, 7, -8],
      [700, 3, -13],
      [600, -5, -25],
      [500, -14, -32],
      [400, -27, -45],
      [300, -43, -61],
      [200, -56, -70],
    ],
  ],
  [
    'Shower towers',
    [
      [1000, 26, 19],
      [950, 21.6, 18],
      [900, 17, 16.8],
      [850, 13, 12],
      [800, 9, 8.6],
      [750, 4, 3.4],
      [700, 0, -0.6],
      [650, -4, -5],
      [600, -9, -10],
      [550, -15, -16],
      [500, -21, -23],
      [450, -27, -30],
      [400, -34, -39],
      [350, -42, -51],
      [300, -50, -57],
      [250, -56, -63],
      [200, -55, -67],
      [150, -52, -72],
    ],
  ],
  [
    'Virga aloft',
    [
      [1006, 21, 2],
      [975, 18, -2],
      [925, 14, -5],
      [850, 9, -7],
      [800, 6, -3],
      [750, 1, -2],
      [725, -1, -2],
      [700, -3, -3.5],
      [650, -6, -7],
      [600, -10, -11],
      [550, -14, -21],
      [500, -19, -29],
      [400, -30, -48],
      [300, -43, -58],
      [200, -57, -68],
    ],
  ],
  [
    'Atlantic front',
    [
      [996, 11, 8],
      [975, 10, 8],
      [950, 8.9, 8.6],
      [925, 8, 7.6],
      [900, 7, 6.8],
      [875, 6.6, 6.1],
      [850, 6, 5.8],
      [800, 4, 3.6],
      [750, 1, 0.7],
      [700, -2, -2.5],
      [650, -5, -5.3],
      [600, -9, -9.5],
      [550, -14, -15],
      [500, -19, -21],
      [450, -25, -35],
      [400, -31, -45],
      [300, -46, -59],
      [200, -55, -70],
    ],
  ],
  [
    'Valley fog',
    [
      [1020, 4, 4],
      [1010, 4, 4],
      [1000, 4.8, 4.5],
      [990, 8, 3],
      [975, 9, 2],
      [950, 10, 0],
      [900, 8, -3],
      [850, 5, -6],
      [800, 3, -9],
      [700, -2, -15],
      [600, -9, -22],
      [500, -17, -34],
      [400, -30, -47],
      [300, -45, -60],
      [200, -59, -70],
    ],
  ],
];
function example(i) {
  let [label, vals] = presets[i];
  let profile = vals.map(([p, t, d], j) => ({
    p,
    t,
    d,
    dir: Math.round((190 + 10 * i + 65 * Math.log(vals[0][0] / p) + 14 * Math.sin(j * 0.43)) % 360),
    spd: Math.round(
      (i === 7 ? 1 : i === 6 ? 14 : 6) +
        Math.log(vals[0][0] / p) * (i === 6 ? 55 : 37) +
        2 * Math.sin(j * 0.74),
    ),
  }));
  load(profile, label, 'Example', i);
}
function interp(a, b, r) {
  let t = lerp(a.t, b.t, r),
    d = lerp(a.d, b.d, r),
    p = a.p * Math.pow(b.p / a.p, r),
    z = lerp(a.z, b.z, r),
    q = lerp(a.q, b.q, r);
  let dir = null,
    spd = null;
  if (a.spd != null && b.spd != null && a.dir != null && b.dir != null) {
    let ra = (a.dir * Math.PI) / 180,
      rb = (b.dir * Math.PI) / 180,
      u = lerp(Math.sin(ra) * a.spd, Math.sin(rb) * b.spd, r),
      v = lerp(Math.cos(ra) * a.spd, Math.cos(rb) * b.spd, r);
    dir = ((Math.atan2(u, v) * 180) / Math.PI + 360) % 360;
    spd = Math.hypot(u, v);
  } else if (r === 0 || r === 1) {
    let ref = r === 0 ? a : b;
    dir = ref.dir;
    spd = ref.spd;
  }
  return { t, d, p, z, q, dir, spd, rh: es(d) / es(t), gap: t - d };
}
function sample(x, key = 'z') {
  let i = 1;
  while (i < data.length - 1 && (key === 'z' ? data[i].z < x : data[i].p > x)) i++;
  let a = data[i - 1],
    b = data[i],
    r = key === 'z' ? (x - a.z) / (b.z - a.z) : Math.log(x / a.p) / Math.log(b.p / a.p);
  return interp(a, b, clamp(r));
}
function runs(score, min) {
  let seg = [],
    from = null;
  for (let i = 0; i < data.length; i++) {
    let a = data[i],
      b = data[i - 1],
      v = score(a),
      u = i ? score(b) : v;
    let x = i && u !== v ? lerp(b.z, a.z, clamp(u / (u - v))) : a.z;
    if (v >= 0 && from === null) from = i ? x : 0;
    if (from !== null && (v < 0 || i === data.length - 1)) {
      let top = v < 0 ? x : a.z;
      if (top - from >= min) seg.push({ base: from, top });
      from = null;
    }
  }
  return seg;
}
function moist(t, p) {
  let r = mixr(p, t),
    T = t + 273.15,
    L = 2.5e6;
  return (9.81 * (1 + (L * r) / (287 * T))) / (1005 + (0.622 * L * L * r) / (287 * T * T));
}
function analyse() {
  let g = rows[0],
    T = g.t + 273.15,
    D = g.d + 273.15,
    L = 1 / (1 / (D - 56) + Math.log(T / D) / 800) + 56;
  plcl = g.p * Math.pow(L / T, 1 / 0.2854);
  data = [];
  inversions = [];
  zeros = [];
  buoy = null;
  let maxGap = 0;
  for (let i = 0; i < rows.length; i++) {
    let b = rows[i],
      a = rows[i - 1];
    b.z = i
      ? a.z +
        (287.05 / 9.81) * 0.5 * (tv(a.t, mixr(a.p, a.d)) + tv(b.t, mixr(b.p, b.d))) * Math.log(a.p / b.p)
      : 0;
    if (!i) continue;
    let dz = b.z - a.z;
    if (a.z < 5000) maxGap = Math.max(maxGap, dz);
    if (b.t > a.t && (a.z < 8500 || inversions.at(-1)?.top === a.z)) {
      let prev = inversions.at(-1);
      if (prev && prev.top === a.z) {
        prev.top = b.z;
        prev.delta += b.t - a.t;
      } else inversions.push({ base: a.z, top: b.z, delta: b.t - a.t });
    }
    // Count an isothermal stretch at 0°C once, including the lowest sample.
    if (i === 1 && a.t === 0) zeros.push(a.z);
    if (a.t * b.t < 0 || (b.t === 0 && a.t !== 0)) zeros.push(lerp(a.z, b.z, a.t / (a.t - b.t)));
    let n = Math.ceil(dz / 30);
    for (let j = i > 1 ? 1 : 0; j <= n; j++) data.push(interp(a, b, j / n));
  }

  inversions = inversions.filter((v) => v.delta >= 0.7);
  lcl = plcl < rows.at(-1).p ? null : sample(plcl, 'p').z;
  let last = null;
  for (let a of data) {
    if (a.p >= plcl) a.q = T * Math.pow(a.p / g.p, 0.2854) - 273.15;
    else if (!last || last.p >= plcl) a.q = L - 273.15 - moist(L - 273.15, plcl) * (a.z - lcl);
    else a.q = last.q - moist(last.q, last.p) * (a.z - last.z);
    last = a;
  }
  bands = runs((a) => 2 + clamp(-a.t / 15, 0, 2) - a.gap, 90);
  let dryLayers = runs((a) => a.gap - 7, 600);
  let energetic = runs((a) => a.q - a.t - 0.15, 320);
  if (lcl != null) buoy = energetic.find((v) => v.base < lcl + 250 && v.top - lcl > 360);
  for (let b of bands) {
    let mid = sample((b.base + b.top) / 2),
      low = sample(b.base),
      hi = sample(b.top),
      depth = b.top - b.base;
    b.dry = dryLayers.some((d) => d.top <= b.base && d.base >= (bands[bands.indexOf(b) - 1]?.top || 0));
    b.steep = !!(
      buoy &&
      buoy.top > b.base &&
      buoy.base < b.top &&
      b.base < lcl + 700 &&
      (low.t - hi.t) / depth > 0.005
    );
    b.fog = b.base === 0 && g.t - g.d < 0.6 && depth < 700;
    b.kind = b.fog
      ? 'Fog or low stratus'
      : b.steep
        ? depth > 3200
          ? 'Deep convection'
          : 'Cumulus'
        : depth > 2300
          ? 'Thick cloud layer'
          : mid.t < -32
            ? 'Very cold cloud'
            : b.base > 2000
              ? 'Mid-level cloud'
              : 'Layer cloud';
    b.virga = !!(b.dry && depth > 800);
    b.rain = depth > 2100 && !b.dry;
    // A moist layer alone gives no evidence of spreading at a stable storm top.
    b.tower = b.steep && depth > 3200;
    b.open = b.top >= data.at(-1).z - 1;
  }
  warning = maxGap > 1250 ? 'Sparse levels below 5 km. Thin layers can be missed.' : '';
  if (g.p < 850) warning += ' The lowest row is treated as ground. Check that the surface is included.';
}

// A sounding suggests vertical development. It cannot establish a mature
// spreading anvil. Stop at the last columnar stage, even for very deep layers.
function soundingStage(band, aspect) {
  const depth = band.top - band.base;
  const stage = band.tower ? 256 + (depth - 3200) / 38 : 64 + depth * 0.06;
  return clamp(Math.max(stage, aspect * 490), 24, 324);
}
