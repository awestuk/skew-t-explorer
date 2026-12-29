const stations = CATALOGUE,
  root = 'https://www.ncei.noaa.gov/pub/data/igra/data/data-y2d/',
  hour = 3600000,
  forecastApi = 'https://api.open-meteo.com/v1/forecast',
  runsApi = 'https://single-runs-api.open-meteo.com/v1/forecast';
let pair = null,
  choice = 0,
  liveNotice = '',
  place = { lat: 51.507, lon: -0.128, label: 'London, UK' },
  busy = 0,
  archive = new Map();
function dist(a, b) {
  const r = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.sqrt(
        Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
          Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2,
      ),
    )
  );
}
function utc(t) {
  return new Date(t).toISOString().slice(0, 16);
}
function stamp(t) {
  return utc(t).replace('T', ' ') + ' UTC';
}
async function request(url, raw = false) {
  let ctrl = new AbortController(),
    timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    let response = await fetch(url, {
      signal: ctrl.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (!response.ok)
      throw Error(
        'The data provider returned HTTP ' + response.status + '. Try another station or time.',
      );
    if (raw) return await response.arrayBuffer();
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}
async function model(site, valid = null, init = null) {
  const levels = [
    1000, 975, 950, 925, 900, 875, 850, 825, 800, 775, 750, 725, 700, 650, 600, 550, 500, 450, 400, 350,
    300, 250, 200, 150, 100,
  ];
  let fields = [
    'surface_pressure',
    'temperature_2m',
    'dew_point_2m',
    'wind_speed_10m',
    'wind_direction_10m',
  ];
  for (let p of levels)
    for (let k of ['temperature', 'dew_point', 'wind_speed', 'wind_direction'])
      fields.push(k + '_' + p + 'hPa');
  let args =
    '?latitude=' +
    site.lat.toFixed(5) +
    '&longitude=' +
    site.lon.toFixed(5) +
    '&models=gfs_global&wind_speed_unit=kn&hourly=' +
    fields.join(',');
  args += init ? '&run=' + utc(init) + '&forecast_days=3' : '&forecast_hours=1';
  let res = await request((init ? runsApi : forecastApi) + args),
    obj = res.hourly;
  let i = valid ? obj.time.indexOf(utc(valid)) : 0;
  if (i < 0 || !obj.time[i]) throw Error('No forecast for this validity time. Try another launch.');
  function field(k) {
    let f = obj[k]?.[i];
    return Number.isFinite(f) ? f : null;
  }
  const first = field('surface_pressure');
  let list = [];
  function add(p, surface = false) {
    let a = surface ? '2m' : p + 'hPa',
      b = surface ? '10m' : a;
    let t = field('temperature_' + a),
      d = field('dew_point_' + a),
      spd = field('wind_speed_' + b),
      dir = field('wind_direction_' + b);
    if (t == null || d == null || p == null) return;
    if (spd == null || dir == null) spd = dir = null;
    list.push({ p, t, d: Math.min(t, d), spd, dir });
  }
  add(first, true);
  for (let p of levels) if (p < first - 0.5) add(p);
  if (list.length < 6 || list[0].p !== first)
    throw Error('No complete model profile was available for this place and run.');
  return { list, time: Date.parse(obj.time[i] + 'Z'), init, lat: res.latitude, lon: res.longitude };
}
async function inflateFile(buf) {
  let v = new DataView(buf);
  if (v.getUint32(0, true) !== 0x04034b50 || v.getUint16(8, true) !== 8)
    throw Error('Unrecognised NOAA archive. Try another station.');
  let offset = 30 + v.getUint16(26, true) + v.getUint16(28, true),
    size = v.getUint32(18, true);
  let stream = new Blob([buf.slice(offset, size ? offset + size : undefined)])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}
function parseBalloon(text, site) {
  let launches = [],
    i = text.length;
  while (launches.length < 14 && (i = text.lastIndexOf('#', i - 1)) >= 0) {
    let hdr = text.slice(i, i + 71),
      p = hdr.split(/\s+/),
      n = +p[6];
    if (p[0] !== '#' + site.id || +p[4] > 23 || !n) {
      if (!i) break;
      continue;
    }
    let time = Date.UTC(+p[1], p[2] - 1, +p[3], +p[4]);
    if (time < Date.now() - 24 * hour * 45) break;
    let lat = +hdr.slice(55, 62) / 1e4,
      lon = +hdr.slice(63, 71) / 1e4;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      lat = site.lat;
      lon = site.lon;
    }
    let lines = text
        .slice(i, i + 90 + n * 55)
        .split('\n', n + 1)
        .slice(1),
      list = [],
      winds = [];
    for (let l of lines) {
      let p = +l.slice(9, 15) / 100,
        t = +l.slice(22, 27) / 10,
        dp = +l.slice(34, 39) / 10,
        rh = +l.slice(28, 33) / 1000,
        dir = +l.slice(40, 45),
        spd = (+l.slice(46, 51) / 10) * 1.943844;
      if (p < 100 || p > 1090) continue;
      if (dir >= 0 && dir <= 360 && spd >= 0) winds.push({ p, dir, spd });
      if (t < -110 || t > 60) continue;
      let d;
      if (dp >= 0 && dp <= 120) d = t - dp;
      else if (rh > 0 && rh <= 1) {
        let h = Math.log(rh) + (17.62 * t) / (243.12 + t);
        d = (243.12 * h) / (17.62 - h);
      } else continue;
      if (d < -130 || (list.length && list.at(-1).p <= p)) continue;
      list.push({ p, t, d, spd: null, dir: null, sfc: l[1] === '1' });
    }
    if (list.length > 5 && list[0].p > 550 && list.at(-1).p < 700 && list[0].sfc) {
      for (let a of list) {
        let upper = winds.findIndex((w) => w.p <= a.p);
        let hi = winds[upper],
          lo = upper < 0 ? winds.at(-1) : winds[upper - 1];
        let w = hi?.p === a.p ? hi : lo && hi && lo.p - hi.p <= 85 ? matchedAt([lo, hi], a.p) : null;
        if (w) {
          a.spd = w.spd;
          a.dir = w.dir;
        }
      }
      launches.push({ list, time, lat, lon });
    }
    if (i === 0) break;
  }
  return launches;
}
async function observations(site) {
  if (archive.has(site.id)) return archive.get(site.id);
  let now = new Date().getUTCFullYear(),
    out = [];
  for (let year of [now, now - 1]) {
    try {
      let buf = await request(root + site.id + '-data-beg' + year + '.txt.zip', true);
      out = parseBalloon(await inflateFile(buf), site);
      if (out.length) break;
    } catch (e) {
      if (year < now) throw e;
    }
  }
  if (!out.length)
    throw Error('No recent complete ascent for this station. Select another nearby launch site.');
  archive.set(site.id, out);
  return out;
}
function live() {
  modal(
    'Live weather data',
    '<p>Find a place or enter latitude, longitude. Search uses Open-Meteo. You can also select a nearby balloon station.</p><div class="row search"><input id="location" aria-label="Location or coordinates" placeholder="Town or 51.51, -0.13"><button id="find">Find</button></div><div id="results"></div><div class="livecard"><h3 id="localName"></h3><p class="note" id="coords"></p><button class="primary" id="now">Load current model</button></div><div class="livecard"><h3>Balloon vs forecast</h3><p class="note">NOAA’s balloon archive usually trails the weather by a day or two. Choose a launch, then compare it with an earlier GFS run for the same station and nominal UTC hour.</p><select id="sites" aria-label="Balloon station"></select><div class="actions"><button id="get">Find recent launches</button></div><div id="launch"></div></div><div id="progress" role="status"></div><p class="note">Personal learning · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> GFS &amp; GeoNames · <a href="https://www.ncei.noaa.gov/products/weather-balloon/integrated-global-radiosonde-archive" target="_blank" rel="noopener">NOAA IGRA</a> · No account needed.</p>',
  );
  let box = $('progress'),
    siteList = [],
    latest = [];
  let starting = ++busy;
  const active = () => starting === busy && box.isConnected && $('popup').open;
  async function task(msg, fn) {
    box.textContent = msg;
    box.className = 'note';
    let inputs = Array.from($('content').querySelectorAll('button,input,select'));
    inputs.forEach((a) => (a.disabled = true));
    try {
      await fn();
    } catch (e) {
      box.className = 'error';
      box.textContent =
        (e.name === 'AbortError' ? 'The request timed out.' : e.message) +
        ' Check your connection or try again. Your previous profile is unchanged.';
    } finally {
      inputs.forEach((a) => (a.disabled = false));
      if (box.textContent === msg) box.textContent = '';
    }
  }
  function choose(x) {
    document.querySelectorAll('.livecard').forEach((c) => (c.hidden = false));
    box.textContent = '';
    place = x;
    $('location').value = x.label;
    $('localName').textContent = x.label;
    $('coords').textContent =
      'Current GFS grid estimate near ' +
      x.lat.toFixed(3) +
      '°, ' +
      x.lon.toFixed(3) +
      '°. This is a model profile.';
    $('results').replaceChildren();
    $('launch').replaceChildren();
    siteList = stations
      .map(([id, label, lat, lon]) => ({ id, label, lat, lon, km: dist(x, { lat, lon }) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 20);
    $('sites').replaceChildren(
      ...siteList.map((a, i) => new Option(a.label + ' · ' + Math.round(a.km) + ' km · ' + a.id, i)),
    );
  }
  choose(place);
  $('sites').onchange = () => {
    $('launch').replaceChildren();
    box.textContent = '';
  };
  $('location').onkeydown = (e) => {
    if (e.key === 'Enter') $('find').click();
  };
  $('location').oninput = () => {
    document.querySelectorAll('.livecard').forEach((c) => (c.hidden = true));
    $('results').replaceChildren();
    box.textContent = 'Press Find to update the selected location.';
  };
  $('find').onclick = () =>
    task('Searching…', async () => {
      let q = $('location').value.trim(),
        m = q.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
      if (m) {
        if (Math.abs(+m[1]) > 90 || Math.abs(+m[2]) > 180) throw Error('Coordinates out of range.');
        choose({ lat: +m[1], lon: +m[2], label: q });
        return;
      }
      if (q.length < 2) throw Error('Enter a place name.');
      let res = await request(
        'https://geocoding-api.open-meteo.com/v1/search?count=7&language=en&name=' +
          encodeURIComponent(q),
      );
      if (!active()) return;
      if (!res.results?.length) throw Error('No matching place. Try a nearby town or coordinates.');
      $('results').replaceChildren();
      for (let a of res.results) {
        let b = document.createElement('button');
        b.textContent = [a.name, a.admin1, a.country].filter(Boolean).join(', ');
        b.onclick = () => choose({ label: b.textContent, lat: a.latitude, lon: a.longitude });
        $('results').append(b);
      }
    });
  $('now').onclick = () =>
    task('Getting the current model…', async () => {
      let m = await model(place);
      if (active())
        load(
          m.list,
          place.label,
          'GFS model · ' + stamp(m.time),
          -1,
          null,
          'Open-Meteo · GFS grid ' + m.lat.toFixed(3) + '°, ' + m.lon.toFixed(3) + '° · model estimate',
        );
    });
  $('get').onclick = () =>
    task('Getting the latest complete ascents from NOAA…', async () => {
      const site = siteList[+$('sites').value];
      latest = await observations(site);
      if (!active()) return;
      $('launch').innerHTML =
        '<p class="note">Nominal observation time (UTC)</p><select id="times" aria-label="Launch"></select><div class="actions"><select id="lead" aria-label="Forecast lead"><option value="24">24 h ahead</option><option value="12">12 h ahead</option><option value="48">48 h ahead</option></select><button id="compareNow" class="primary">Compare</button><button id="only">Balloon only</button></div>';
      $('times').replaceChildren(
        ...latest.map((s, i) => new Option(stamp(s.time) + ' · ' + s.list.length + ' levels', i)),
      );
      const info = (o) =>
        'NOAA IGRA · ' +
        site.id +
        ' · ' +
        o.lat.toFixed(3) +
        '°, ' +
        o.lon.toFixed(3) +
        '° · ' +
        Math.round(dist(place, o)) +
        ' km from ' +
        place.label;
      $('only').onclick = () => {
        let o = latest[+$('times').value];
        load(o.list, site.label, 'Observed · ' + stamp(o.time), -1, null, info(o));
      };
      $('compareNow').onclick = () =>
        task('Requesting the earlier model run…', async () => {
          let o = latest[+$('times').value],
            lead = +$('lead').value,
            init = Math.floor((o.time - lead * hour) / (6 * hour)) * 6 * hour;
          let m = await model(o, o.time, init);
          if (!active()) return;
          let p = { o, m, site, lead: (o.time - init) / hour, info: info(o) };
          load(o.list, site.label, 'Balloon · ' + stamp(o.time), -1, p, p.info);
        });
    });
}
const recording = RECORDING;
function recordedLesson() {
  let x = recording;
  load(x.o.list, x.site.label, 'Balloon · ' + x.site.label + ' · ' + stamp(x.o.time), -2, x, x.info);
  locate(sample(700, 'p').z);
}
function keyLevel(o, m) {
  let best = -Infinity,
    level = null;
  for (let a of m.list) {
    if (a.p < 550) continue;
    let b = matchedAt(o.list, a.p);
    if (!b) continue;
    let moist = (x) => x.t - x.d <= 2 + clamp(-x.t / 15, 0, 2);
    let score =
      (moist(a) !== moist(b) ? 100 : 0) +
      Math.abs(a.t - a.d - b.t + b.d) -
      0.75 * Math.min(a.t - a.d, b.t - b.d);
    if (score > best) {
      best = score;
      level = a.p;
    }
  }
  return level;
}
function comparePanel() {
  $('match').hidden = !pair;
  $('provider').hidden = !liveNotice;
  if (liveNotice) {
    $('provider').textContent = liveNotice;
    function credit(url, text) {
      let a = document.createElement('a');
      a.href = url;
      a.textContent = text;
      a.target = '_blank';
      a.rel = 'noopener';
      $('provider').append(' · ', a);
    }
    if (liveNotice.startsWith('NOAA'))
      credit(
        'https://www.ncei.noaa.gov/products/weather-balloon/integrated-global-radiosonde-archive',
        'IGRA archive',
      );
    if (pair || liveNotice.startsWith('Open-Meteo')) {
      credit('https://open-meteo.com/', 'Open-Meteo');
      credit('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0');
    }
  }
  if (!pair) return;
  let { o, m, lead } = pair;
  let target = keyLevel(o, m);
  $('jumpMatch').hidden = !target;
  $('jumpMatch').textContent = 'Compare dew points at ' + P(target) + ' →';
  $('jumpMatch').onclick = () => {
    if (hide) $('learnMode').click();
    locate(sample(target, 'p').z);
  };
  $('mTime').textContent =
    'Valid ' +
    stamp(o.time) +
    ' · GFS run ' +
    stamp(m.init) +
    ' · ' +
    o.list.length +
    ' vs ' +
    m.list.length +
    ' levels · grid centre ' +
    dist(o, m).toFixed(1) +
    ' km from station';
  $('mSwitch').innerHTML =
    '<button id="obsView" aria-pressed="' +
    !choice +
    '">Balloon</button><button id="modelView" aria-pressed="' +
    !!choice +
    '">GFS +' +
    lead +
    'h</button>';
  $('obsView').onclick = () => switchPair(0);
  $('modelView').onclick = () => switchPair(1);
}
function switchPair(i) {
  if (choice === i) return;
  let pressure = sample(cursor).p,
    p = pair;
  choice = i;
  rows = i ? p.m.list : p.o.list;
  analyse();
  focus = -1;
  cursor = sample(pressure, 'p').z;
  stop();
  hide = false;
  $('feedback').hidden = true;
  $('source').textContent =
    (i ? 'GFS forecast' : 'Balloon') +
    (p === recording ? ' · ' + p.site.label : '') +
    ' · ' +
    stamp(p.o.time) +
    ' · ' +
    rows.length +
    ' levels';
  comparePanel();
  redraw();
}
function matchedAt(list, p) {
  let i = list.findIndex((a) => a.p <= p);
  if (i < 0 || p > list[0].p) return null;
  if (!i) return list[0];
  return interp(list[i - 1], list[i], Math.log(list[i - 1].p / p) / Math.log(list[i - 1].p / list[i].p));
}
function diffAt(p) {
  if (!pair) return;
  let obs = matchedAt(pair.o.list, p),
    mod = matchedAt(pair.m.list, p);
  $('values').hidden = !obs || !mod;
  if (!obs || !mod) {
    $('deltas').textContent = 'Outside the common pressure range.';
    return;
  }
  let temps = (a) => a.t.toFixed(1) + '°C / ' + a.d.toFixed(1) + '°C';
  $('values').innerHTML =
    '<small>Air / dew point at ' +
    P(p) +
    '</small><b>Balloon &nbsp; ' +
    temps(obs) +
    '</b><b>GFS &nbsp; ' +
    temps(mod) +
    '</b>';
  let diff = (v, u) => (v >= 0.05 ? '+' : '') + v.toFixed(1) + u;
  let delta = mod.t - mod.d - (obs.t - obs.d);
  $('deltas').textContent =
    'GFS minus balloon  ·  Air ' +
    diff(mod.t - obs.t, '°C') +
    '  ·  Dew point ' +
    diff(mod.d - obs.d, '°C') +
    (mod.spd != null && obs.spd != null ? '  ·  Wind ' + diff(mod.spd - obs.spd, ' kt') : '') +
    '. ' +
    moistureMessage(obs, mod, delta);
}
function moistureMessage(obs, mod, delta) {
  let a = obs.t - obs.d,
    b = mod.t - mod.d;
  let why =
    Math.abs(delta) < 0.5
      ? 'The two dew point gaps are similar.'
      : Math.min(a, b) > 5
        ? 'Both show a sizeable gap from saturation over liquid water.'
        : Math.max(a, b) < 2
          ? 'Both are close to saturation.'
          : (delta > 0 ? 'The balloon' : 'GFS') + ' has the smaller temperature–dew point gap.';
  return 'Dew point gap ' + deg(a) + ' observed, ' + deg(b) + ' forecast. ' + why;
}
$('live').onclick = live;
