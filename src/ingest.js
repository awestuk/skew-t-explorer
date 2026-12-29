function validProfile(r) {
  if (r.length < 3 || r.length > 3500)
    throw Error('Use 3 to 3,500 levels with pressure, temperature and dew point.');
  let used = new Set();
  for (let a of r) {
    if (
      !Number.isFinite(a.p) ||
      a.p < 50 ||
      a.p > 1100 ||
      !Number.isFinite(a.t) ||
      !Number.isFinite(a.d) ||
      a.t < -110 ||
      a.t > 65 ||
      a.d < -135 ||
      a.d > a.t + 0.05 ||
      es(a.t) > a.p * 0.7
    )
      throw Error(
        'Check the level at ' +
          a.p +
          ' hPa. Temperatures must be in °C and dew point cannot exceed air temperature.',
      );
    if (used.has(a.p))
      throw Error('Two entries have the same pressure at ' + a.p + ' hPa. Keep one reading per level.');
    used.add(a.p);
    if (
      (a.spd != null || a.dir != null) &&
      (!Number.isFinite(a.spd) ||
        !Number.isFinite(a.dir) ||
        a.spd < 0 ||
        a.spd > 300 ||
        a.dir < 0 ||
        a.dir > 360)
    )
      throw Error(
        'At ' + a.p + ' hPa, enter wind direction (0–360) and speed (kt) together, or leave both blank.',
      );
  }
  r.sort((a, b) => b.p - a.p);
  if (r[0].p - r.at(-1).p < 30)
    throw Error('Please include a deeper profile with at least 30 hPa of range.');
  return r;
}
function parseText(input) {
  let out = [],
    skipped = 0,
    indices = [0, 1, 2, 3, 4],
    fixed = false,
    sharp = false,
    ms = false;
  let raw = input.replace(/−/g, '-').trim();
  if (/%RAW%/.test(raw)) {
    raw = raw.split('%RAW%')[1].split('%END%')[0];
    indices = [0, 2, 3, 4, 5];
    sharp = true;
  }
  let lines = raw.split(/\r?\n/);
  let split = (s) => (s.includes(',') ? s.split(',').map((a) => a.trim()) : s.trim().split(/\s+/));
  let hidx = lines.findIndex(
    (l) =>
      /\b(pres|p|pressure|pressure_hpa|hpa)\b/i.test(l) &&
      /\b(d|td|dwpt|dewpoint|dew_point|dewp)\b/i.test(l),
  );
  if (hidx >= 0) {
    let header = split(lines[hidx].toLowerCase().trim());
    indices = [
      /^(pres|p|pressure|pressure_hpa|hpa)$/,
      /^(t|temp|temperature|tmpc)$/,
      /^(d|td|dwpt|dewpoint|dew_point|dewp)$/,
      /^(wind_dir|wind_direction|drct|dir|direction)$/,
      /^(wind_speed|wind_kt|speed|spd|sknt|kt|sped)$/,
    ].map((re) => header.findIndex((x) => re.test(x)));
    if (indices.slice(0, 3).some((i) => i < 0))
      throw Error('Check the column headings. Try p,t,td,dir,kt.');
    fixed = /^\s*PRES\s+HGHT\s+TEMP\s+DWPT/i.test(lines[hidx]) && !lines[hidx].includes(',');
    ms = header.includes('sped') || /m\/s/.test(lines[hidx + 1] || '');
    lines = lines.slice(hidx + 1);
  }
  for (let [i, line] of lines.entries()) {
    let l = line.trim();
    if (!l || l.startsWith('#') || /^-{4,}/.test(l)) continue;
    if (/^Station (information|number)/i.test(l)) break;
    if (!/^[.\d+-]/.test(l)) {
      if ((fixed && !out.length) || (i === 0 && /hpa|mb/i.test(l))) continue;
      throw Error('Could not read “' + l.slice(0, 50) + '”. Use the column order shown.');
    }
    let vals = split(l);
    if (fixed && line.length >= 28 && /^\s*\d+\.\d\s*$/.test(line.slice(0, 7)))
      vals = line.match(/.{1,7}/g).map((x) => x.trim());
    if (hidx < 0 && !sharp && ![3, 5].includes(vals.length))
      throw Error('Use three or five columns, or include the sounding header.');
    let [p, t, d, dir, spd] = indices.map((k) =>
      vals[k] == null || vals[k] === '' ? null : Number(vals[k]),
    );
    if (fixed || sharp) {
      if (p < 50 || t == null || d == null || t < -200 || d < -200) {
        skipped++;
        continue;
      }
      if (spd < 0 || dir < 0 || spd == null || dir == null) dir = spd = null;
    }
    if (ms && spd != null) spd *= 1.943844;
    out.push({ p, t, d, dir, spd });
  }
  return { list: validProfile(out), skipped };
}
function csv(r) {
  return [
    'p,t,td,dir,kt',
    ...r.map((a) => [a.p, a.t, a.d, a.dir, a.spd].map((x) => (x == null ? '' : +x.toFixed(2))).join(',')),
  ].join('\n');
}
function saveFile(text, filename) {
  let a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function importBox(edit = false, text = '') {
  modal(
    edit ? 'Edit this sounding' : 'Import a sounding',
    (edit
      ? ''
      : '<div id="drop">' +
        icon('upload', 25) +
        '<h3>Drop a Skew-T image or data file</h3><p>PNG, JPEG, WebP, CSV or text. You can also paste a screenshot here.</p><input type="file" id="file" hidden accept="image/png,image/jpeg,image/webp,.csv,.txt,.snd"><div class="actions"><button id="browse" class="primary">Choose file</button><button id="sampleImg">Try sample image</button></div></div>') +
      '<p>One level per line. Use <b>pressure (hPa), temperature (°C), dew point (°C)</b>, then optional wind direction (° true) and speed (kt). Include the surface. The highest pressure is treated as ground.</p><textarea spellcheck="false" id="csv" rows="' +
      (edit ? 13 : 6) +
      '" aria-label="Sounding values" placeholder="1010,23,14,190,6&#10;975,20,13,200,8&#10;950,18,13,205,10"></textarea><p class="note">Commas or spaces · Wyoming text with PRES header · SHARPpy %RAW% · Files stay on your device.</p><p id="err" class="error" role="alert"></p><div class="actions"><button class="primary" id="apply">' +
      (edit ? 'Apply changes' : 'Visualise data') +
      '</button><button id="csvSave">Save CSV</button><button id="fill">' +
      (edit ? 'Restore values' : 'Fill example') +
      '</button></div>',
  );
  $('csv').value = edit ? csv(rows) : text;
  $('fill').onclick = () => ($('csv').value = csv(rows));
  function parse(apply) {
    try {
      let { list, skipped } = parseText($('csv').value);
      if (apply)
        load(
          list,
          edit ? 'Edited sounding' : 'Imported sounding',
          edit ? 'Edited' : 'From data',
          -1,
          null,
          skipped ? skipped + ' incomplete or high-altitude rows omitted.' : '',
        );
      else saveFile(csv(list), 'sounding.csv');
    } catch (e) {
      $('err').textContent = e.message;
    }
  }
  $('apply').onclick = () => parse(true);
  $('csvSave').onclick = () => parse(false);
  if (edit) return;
  $('browse').onclick = () => $('file').click();
  $('sampleImg').onclick = sampleImage;
  $('file').onchange = (e) => openFile(e.target.files[0]);
  $('drop').ondragover = (e) => {
    e.preventDefault();
    $('drop').classList.add('over');
  };
  $('drop').ondragleave = () => $('drop').classList.remove('over');
  $('drop').ondrop = (e) => {
    e.preventDefault();
    openFile(e.dataTransfer.files[0]);
  };
}
$('import').onclick = () => importBox();
$('edit').onclick = () => importBox(true);
document.addEventListener('paste', (e) => {
  if ($('drop') && $('popup').open && e.clipboardData.files[0]) {
    e.preventDefault();
    openFile(e.clipboardData.files[0]);
  }
});
async function openFile(f) {
  if (!f) return;
  try {
    if (f.size > 18000000) throw Error('Choose a file under 18 MB.');
    if (!f.type.startsWith('image/')) {
      if (f.size > 600000) throw Error('Please use a smaller text file.');
      $('csv').value = await f.text();
      $('err').textContent = '';
      return;
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type))
      throw Error('Use a PNG, JPEG or WebP screenshot.');
    let im = await createImageBitmap(f),
      off = document.createElement('canvas'),
      k = Math.min(1, 2000 / Math.max(im.width, im.height));
    off.width = Math.round(k * im.width);
    off.height = Math.round(k * im.height);
    off.getContext('2d').drawImage(im, 0, 0, off.width, off.height);
    im.close();
    if (!off.width || !off.height) throw Error('Could not open that image.');
    digitise(off);
  } catch (e) {
    if ($('err')) $('err').textContent = e.message;
  }
}
function sampleImage() {
  let off = document.createElement('canvas'),
    W = 820,
    H = 740,
    c = prepare(off, W, H, 1.8),
    v = makeView(W, H);
  chart(c, v, true);
  let pa = rows[0].p,
    pb = Math.ceil(v.hi / 50) * 50;
  if (pb >= pa) pb = Math.round(v.hi);
  let A = [Math.ceil((v.lo + 4) / 5) * 5, Math.floor((v.lo + (v.right - v.left) / v.dx - 4) / 5) * 5];
  let tc = Math.round((A[0] + A[1]) / 2 - v.skew * v.range * 0.52);
  let targets = [
    [pa, A[0]],
    [pa, A[1]],
    [pb, tc],
  ].map(([p, t], i) => ({ p, t, x: v.x(p, t) * 1.8, y: v.y(p) * 1.8 }));
  for (let [i, a] of targets.entries()) {
    c.strokeStyle = '#27395e';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(a.x / 1.8, a.y / 1.8, 8, 0, 7);
    c.stroke();
    c.font = 'bold 15px Inter';
    c.fillStyle = '#102755';
    c.fillText('ABC'[i], a.x / 1.8 + 12, a.y / 1.8 - 10);
  }
  digitise(off, targets);
}
function calibrate(points) {
  let [a, b, c] = points;
  if (
    Math.abs(a.y - b.y) > Math.max(8, Math.abs(a.y - c.y) * 0.035) ||
    Math.abs(b.x - a.x) < 25 ||
    Math.abs(b.t - a.t) < 3 ||
    c.y >= a.y - 30 ||
    c.p >= a.p ||
    c.p < 20 ||
    a.p > 1100
  )
    throw Error(
      'Use two well-spaced temperatures on the same lower pressure gridline, then one point higher up the page.',
    );
  let k = (b.x - a.x) / (b.t - a.t),
    Y = (a.y + b.y) / 2,
    scale = (Y - c.y) / Math.log(a.p / c.p),
    shift = (c.x - a.x - (c.t - a.t) * k) / (Y - c.y);
  if (k <= 0 || ![scale, shift, k].every(Number.isFinite))
    throw Error('Check the temperatures. Warmer values are farther right.');
  return {
    P: (y) => a.p * Math.exp((y - Y) / scale),
    Y: (p) => Y + Math.log(p / a.p) * scale,
    T: (x, y) => a.t + (x - a.x - shift * (Y - y)) / k,
    X: (t, y) => a.x + (t - a.t) * k + shift * (Y - y),
    k,
  };
}
function autoTrace(off, m) {
  const W = off.width,
    H = off.height,
    pixels = off.getContext('2d').getImageData(0, 0, W, H).data;
  let result = [],
    last = null;
  function candidates(y, red) {
    let runs = [],
      start = -1;
    for (let x = 0; x <= W; x++) {
      let i = (x + y * W) * 4,
        r = pixels[i],
        g = pixels[i + 1],
        b = pixels[i + 2];
      let yes =
        x < W &&
        pixels[i + 3] > 100 &&
        (red ? r > 105 && r - g > 46 && r - b > 35 : g > 62 && g - r > 30 && g > b + 6);
      if (yes && start < 0) start = x;
      if (!yes && start >= 0) {
        let px = (x + start - 1) / 2,
          t = m.T(px, y);
        if (t < 55 && t > -105 && x - start < 0.07 * W) runs.push({ t, w: x - start });
        start = -1;
      }
    }
    return runs.sort((a, b) => b.w - a.w).slice(0, 8);
  }
  for (let y = H - 1; y >= 0; y--) {
    let p = m.P(y);
    if (p > 1080 || p < 100) continue;
    let best = null,
      score = -Infinity,
      green = candidates(y, false),
      red = candidates(y, true);
    for (let r of red)
      for (let g of green) {
        let gap = r.t - g.t;
        if (gap < -1 || gap > 68 || r.t > 60 || r.t < -90) continue;
        let s = Math.min(r.w, 8) + Math.min(g.w, 8);
        if (last && last.p - p < 80)
          s -= Math.min(35, Math.abs(last.t - r.t) + Math.abs(last.d - g.t)) * 0.93;
        if (s > score) {
          score = s;
          best = { p, t: r.t, d: Math.min(g.t, r.t), y };
        }
      }
    if (best) {
      last = best;
      result.push(best);
    }
  }
  let keep = [];
  for (let i = 0; i < result.length; i++) {
    let a = result[i];
    if (
      ![result[i - 2], result[i + 2]].some(
        (b) => b && Math.abs(b.y - a.y) < 5 && Math.abs(b.t - a.t) < 5 && Math.abs(b.d - a.d) < 6,
      )
    )
      continue;
    if (keep.length && keep.at(-1).p - a.p < 13) continue;
    keep.push({
      p: Math.round(a.p * 10) / 10,
      t: Math.round(a.t * 10) / 10,
      d: Math.round(a.d * 10) / 10,
      dir: null,
      spd: null,
    });
  }
  return keep;
}
function digitise(off, targets = null) {
  modal(
    'Read a Skew-T image',
    '<div id="digitise"><div><div id="sourceImage"><canvas id="photo"></canvas></div><div class="actions"><button id="back">Undo</button><button id="calReset">Recalibrate</button><button id="zoom">Zoom in</button></div></div><div><div id="steps"></div><p role="alert" id="err" class="error"></p><div id="traceGrid"></div><div class="actions" id="finish"></div></div></div>',
    true,
  );
  let cv = $('photo'),
    ctx = cv.getContext('2d'),
    points = [],
    pairPoint = null,
    profile = [],
    map = null,
    zoom = false;
  cv.width = off.width;
  cv.height = off.height;
  function mark(x, y, col, r = 6) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.fill();
  }
  function draw() {
    ctx.drawImage(off, 0, 0);
    for (let a of points) mark(a.x, a.y, '#152956', 7);
    if (pairPoint) {
      ctx.strokeStyle = '#152956';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, pairPoint.y);
      ctx.lineTo(cv.width, pairPoint.y);
      ctx.stroke();
      mark(pairPoint.x, pairPoint.y, 'red');
    }
    if (map)
      for (let a of profile) {
        let Y = map.Y(a.p);
        if (!Number.isFinite(Y)) continue;
        let X = map.X(a.t, Y),
          D = map.X(a.d, Y);
        ctx.strokeStyle = '#1d294684';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(X, Y);
        ctx.lineTo(D, Y);
        ctx.stroke();
        mark(X, Y, '#b71c1c');
        mark(D, Y, '#00614a');
      }
  }
  function redrawPhoto() {
    draw();
    let n = points.length;
    $('traceGrid').replaceChildren();
    $('finish').replaceChildren();
    if (n < 3) {
      let val = targets
        ? targets[n]
        : [
            { p: 1000, t: 0 },
            { p: 1000, t: 20 },
            { p: 500, t: 0 },
          ][n];
      $('steps').innerHTML =
        '<h3>Calibrate · ' +
        (n + 1) +
        ' of 3</h3><p>' +
        (targets
          ? 'Click the centre of ring ' + 'ABC'[n] + ' on this practice chart.'
          : n === 0
            ? 'Choose a known temperature where it meets a lower horizontal pressure line. Set the values below, then click the intersection.'
            : n === 1
              ? 'Choose a second temperature on that same horizontal line. Set it below, then click.'
              : 'Choose a known temperature on a higher line (lower hPa). Set both values, then click the intersection.') +
        '</p><div class="actions"><label>hPa <input type="number" id="knownP" value="' +
        (n === 1 ? points[0].p : val.p) +
        '" ' +
        (n === 1 ? 'disabled' : '') +
        '></label><label>°C <input type="number" id="knownT" value="' +
        val.t +
        '"></label></div><p class="note">Use a level, uncropped grid where possible. This reads Skew-T log-pressure charts with straight diagonal isotherms.</p>';
    } else {
      $('steps').innerHTML =
        '<h3>Check the traces</h3><p class="note">Auto-trace looks for red temperature and green dew point. Verify every dot. Overlap, lettering and other colours can cause gaps or false points. Wind barbs are excluded.</p><div class="actions"><button id="auto">Auto-trace</button><button id="erase">Clear points</button></div><p class="note">' +
        (pairPoint
          ? 'Click dew point on the marked line.'
          : 'Add a level by clicking air temperature, then dew point on the same line. Include the ground and changes in slope.') +
        '</p>';
      $('auto').onclick = () => {
        profile = autoTrace(off, map);
        pairPoint = null;
        redrawPhoto();
        $('err').textContent =
          profile.length < 3 ? 'Few colour matches. Please mark the curves manually.' : '';
      };
      $('erase').onclick = () => {
        profile = [];
        pairPoint = null;
        $('err').textContent = '';
        redrawPhoto();
      };
      $('traceGrid').innerHTML =
        '<div class="traceRows"><b>hPa</b><b>Air °C</b><b>Dew °C</b></div>' +
        profile
          .map(
            (a, i) =>
              '<div class="traceRows">' +
              ['p', 't', 'd']
                .map(
                  (k) =>
                    '<input aria-label="' +
                    k +
                    ' row ' +
                    (i + 1) +
                    '" type="number" step=".1" value="' +
                    a[k] +
                    '" data-k="' +
                    k +
                    '" data-i="' +
                    i +
                    '">',
                )
                .join('') +
              '<button class="plain" data-rm="' +
              i +
              '" aria-label="Remove level">×</button></div>',
          )
          .join('');
      $('traceGrid')
        .querySelectorAll('input')
        .forEach(
          (el) =>
            (el.oninput = () => {
              profile[+el.dataset.i][el.dataset.k] = el.valueAsNumber;
              draw();
            }),
        );
      $('traceGrid')
        .querySelectorAll('button')
        .forEach(
          (el) =>
            (el.onclick = () => {
              profile.splice(+el.dataset.rm, 1);
              redrawPhoto();
            }),
        );
      $('finish').innerHTML =
        '<button id="use" class="primary">Use ' +
        profile.length +
        (profile.length === 1 ? ' level' : ' levels') +
        '</button>';
      $('use').onclick = () => {
        try {
          load(
            validProfile(profile.slice()),
            'Traced diagram',
            'Image estimate',
            -1,
            null,
            'Values estimated from an image. Check calibration, missing levels and the surface. Wind unavailable.',
          );
        } catch (e) {
          $('err').textContent = e.message;
        }
      };
    }
  }
  cv.onclick = (e) => {
    let r = cv.getBoundingClientRect(),
      x = ((e.clientX - r.x) * cv.width) / r.width,
      y = ((e.clientY - r.y) * cv.height) / r.height;
    $('err').textContent = '';
    if (!map) {
      let p = $('knownP').valueAsNumber,
        t = $('knownT').valueAsNumber;
      if (!Number.isFinite(p + t) || p < 20 || p > 1100 || Math.abs(t) > 150) {
        $('err').textContent = 'Check both values first.';
        return;
      }
      points.push({ x, y, p, t });
      if (points.length === 3) {
        try {
          map = calibrate(points);
        } catch (e) {
          points.pop();
          $('err').textContent = e.message;
          return;
        }
      }
    } else if (!pairPoint) pairPoint = { x, y };
    else {
      let p = map.P(pairPoint.y),
        t = map.T(pairPoint.x, pairPoint.y),
        d = map.T(x, pairPoint.y);
      if (d > t + 0.5) {
        $('err').textContent =
          'Dew point must be on or left of the first point. Undo to start this pair again.';
        return;
      }
      profile.push({
        p: +p.toFixed(1),
        t: +t.toFixed(1),
        d: +Math.min(t, d).toFixed(1),
        dir: null,
        spd: null,
      });
      pairPoint = null;
    }
    redrawPhoto();
  };
  $('calReset').onclick = () => {
    profile = [];
    points = [];
    map = null;
    pairPoint = null;
    $('err').textContent = '';
    redrawPhoto();
  };
  $('back').onclick = () => {
    if (pairPoint) pairPoint = null;
    else if (profile.length) profile.pop();
    else {
      points.pop();
      map = null;
    }
    $('err').textContent = '';
    redrawPhoto();
  };
  $('zoom').onclick = () => {
    zoom = !zoom;
    cv.style.width = zoom ? '190%' : '100%';
    $('zoom').textContent = zoom ? 'Fit image' : 'Zoom in';
  };
  redrawPhoto();
}
