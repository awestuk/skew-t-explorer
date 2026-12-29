const paths = {
  radio:
    'M8 5a8 8 0 0 0 0 14M16 5a8 8 0 0 1 0 14M5 2a12 12 0 0 0 0 20M19 2a12 12 0 0 1 0 20M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  logo: 'M2 9h11a3 3 0 1 0-3-3M4 13h14a3 3 0 1 0-3-3M2 17h9a3 3 0 1 1-3 3',
  book: 'M12 6Q7 2 2 4v15q5-2 10 1 5-3 10-1V4q-5-2-10 2v14',
  upload: 'M4 15v5h16v-5M12 16V3M7 8l5-5 5 5',
  edit: 'm4 16 13-13 4 4L8 20l-5 1zM14 6l4 4M13 21h8',
  eye: 'M2 12q10-16 20 0Q12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M3 3l18 18',
  expand: 'M3 9V3h6M15 3h6v6M21 15v6h-6M3 15v6h6',
  close: 'M5 5l14 14M5 19 19 5',
  play: 'M7 4l12 8-12 8Z',
  pause: 'M7 5h2v14H7zM15 5h2v14h-2z',
  cloud: 'M7 19a5 5 0 1 1-.4-10 6.5 6.5 0 0 1 12.5 2 4 4 0 0 1-.6 8Z',
  cap: 'M3 7h18M3 11h18M7 21v-6l-3 3m3-3 3 3M17 21v-6l-3 3m3-3 3 3',
  ice: 'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l3-2-1-4m12 14-1-4 3-2M4 13l3 2-1 4m12-14-1 4 3 2',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  rise: 'M3 20h18M7 16V5m-4 4 4-4 4 4m6 7V3m-4 4 4-4 4 4',
  rain: 'M5 14a4 4 0 1 1 .5-8 6 6 0 0 1 11 3 3.5 3.5 0 1 1 2 6M9 14l-2 6m6-6-1 4m5-4-2 7',
};
function icon(n, size = 17) {
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="' +
    (['play', 'pause'].includes(n) ? 'currentColor' : 'none') +
    '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[n] +
    '"/></svg>'
  );
}
$('logo').innerHTML = icon('logo', 29);
document
  .querySelectorAll('[data-icon]')
  .forEach((a) => a.insertAdjacentHTML('afterbegin', icon(a.dataset.icon)));
function modal(title, html, large = false) {
  let box = $('popup');
  box.classList.toggle('wide', large);
  $('title').textContent = title;
  $('content').innerHTML = html;
  if (!box.open) box.showModal();
  box.scrollTop = 0;
}
$('close').onclick = () => $('popup').close();
$('popup').onclick = (e) => {
  let b = $('popup').getBoundingClientRect();
  if (
    e.target === $('popup') &&
    (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
  )
    $('popup').close();
};
function load(r, label, kind, index = -1, comparison = null, notice = '') {
  pair = comparison;
  choice = 0;
  liveNotice = notice;
  comparePanel();
  rows = r;
  name = label;
  source = kind;
  current = index;
  focus = -1;
  hide = false;
  stop();
  analyse();
  wide = bands.some((b) => b.top > 4130);
  cursor = bands.length ? (bands[0].base + bands[0].top) / 2 : Math.min(850, data.at(-1).z * 0.44);
  $('profileName').replaceChildren(...presets.map(([v], i) => new Option(v, i)));
  $('profileName').add(new Option('UK balloon vs forecast', -2));
  if (index === -1) $('profileName').add(new Option(name, -1));
  $('profileName').value = index;
  $('source').textContent = (index >= 0 ? 'Practice sounding' : source) + ' · ' + rows.length + ' levels';
  $('feedback').hidden = true;
  $('popup').close();
  redraw();
}
function redraw() {
  viewTop = wide ? data.at(-1).z : Math.min(4200, data.at(-1).z);
  cursor = clamp(cursor, 0, viewTop);
  $('viewMode').innerHTML = icon('expand') + (wide ? 'Low levels' : 'Full profile');
  $('viewMode').disabled = data.at(-1).z <= 4200;
  $('slider').max = Math.floor(viewTop);
  for (let id of ['plotBox', 'landscape']) {
    $(id).setAttribute('aria-valuemin', 0);
    $(id).setAttribute('aria-valuemax', Math.round(viewTop));
  }
  $('question').hidden = !hide;
  $('notes').hidden = hide;
  $('learnMode').setAttribute('aria-pressed', hide);
  for (let id of ['skyLabels', 'cross', 'plane']) $(id).hidden = hide;
  $('plane').style.visibility = hide ? 'hidden' : '';
  $('warning').hidden = hide || !warning;
  $('warning').textContent = warning;
  renderViews();
  describe();
}
function inspect(z) {
  cursor = clamp(z, 0, viewTop);
  let a = sample(cursor),
    y = skyY(cursor);
  diffAt(a.p);
  $('slider').value = cursor;
  $('readHeight').textContent = alt(cursor);
  $('flightLevel').textContent = alt(cursor);
  $('slider').setAttribute('aria-valuetext', alt(cursor));
  for (let id of ['plotBox', 'landscape']) {
    $(id).setAttribute('aria-valuenow', Math.round(cursor));
    $(id).setAttribute(
      'aria-valuetext',
      alt(cursor) + ', ' + P(a.p) + ', air ' + deg(a.t) + ', dew point ' + deg(a.d),
    );
  }
  $('plane').style.top = $('cross').style.top = y + 'px';
  let band = bands.find((b) => b.base <= z && z <= b.top),
    inv = inversions.find((b) => b.base <= z && z <= b.top);
  $('levelText').textContent = hide
    ? 'Prediction hidden'
    : inv
      ? 'Inversion'
      : band
        ? band.kind + ' possible'
        : a.gap > 7
          ? 'Dry air'
          : a.gap < 2
            ? 'Near saturation'
            : 'Unsaturated air';
  let items = [
    ['Pressure', P(a.p)],
    ['Temperature', deg(a.t)],
    ['Dewpoint', deg(a.d)],
    ['Humidity', pct(a.rh)],
    [
      'Wind',
      a.spd == null
        ? '—'
        : a.spd < 0.5
          ? 'Calm'
          : String(Math.round(a.dir) || 360).padStart(3, '0') + '° / ' + Math.round(a.spd) + ' kt',
    ],
  ];
  if (!$('metrics').children.length)
    $('metrics').innerHTML = items
      .map(
        ([n]) =>
          '<div class="metric" id="' +
          n.toLowerCase() +
          '">' +
          (n === 'Dewpoint' ? 'Dew point' : n) +
          '<b></b></div>',
      )
      .join('');
  items.forEach(([n, v]) => ($(n.toLowerCase()).lastChild.textContent = v));
  chartGuide();
}
function locate(z) {
  if (z > viewTop) {
    wide = true;
    redraw();
  }
  stop();
  inspect(z);
}
function describe() {
  lessons = [];
  const add = (icon, label, text, z) => lessons.push({ icon, label, text, z });
  if (!bands.length) {
    let dry = data.reduce((a, b) => (a.gap < b.gap ? a : b));
    add(
      'cloud',
      'No clear cloud signal',
      'No continuous layer meets the moisture test. The closest traces are ' +
        deg(dry.gap) +
        ' apart at ' +
        alt(dry.z) +
        '. Small or newly developing clouds can still be missed.',
      dry.z,
    );
  }
  for (let [i, b] of bands.entries()) {
    let mid = (b.base + b.top) / 2,
      a = sample(mid);
    add(
      'cloud',
      b.kind + ' possible',
      'At ' +
        alt(mid) +
        ' the traces are just ' +
        deg(a.gap) +
        ' apart. ' +
        (b.fog
          ? 'Near-saturation reaches the ground, so mist or fog could form.'
          : 'Look for cloud ' +
            (b.open
              ? 'from ' + alt(b.base) + ' up to at least ' + alt(b.top)
              : 'around ' + alt(b.base) + '–' + alt(b.top)) +
            '.'),
      mid,
    );
  }
  for (let b of inversions) {
    add(
      'cap',
      'A warm lid at ' + alt(b.base),
      'Air warms by ' +
        deg(b.delta) +
        ' up to ' +
        alt(b.top) +
        '. A rising pocket cools, so it struggles to climb through this inversion.',
      (b.base + b.top) / 2,
    );
  }
  for (let b of bands)
    if (b.rain || b.virga) {
      add(
        'rain',
        b.virga ? 'Virga possible' : b.steep ? 'Showers possible' : 'Precipitation possible',
        b.virga
          ? 'Dry air below could evaporate drops or turn ice directly to vapour. A sounding cannot tell us whether precipitation forms or reaches the ground.'
          : (b.open ? 'The sampled moist layer is at least ' : 'The moist layer is about ') +
              alt(b.top - b.base) +
              ' deep. ' +
              (b.steep
                ? 'The lifted parcel stays warmer than its surroundings for part of the climb, favouring tall clouds if triggered.'
                : 'Sustained lift could support prolonged precipitation. The profile alone cannot establish how widespread it is.'),
        b.base + 0.4 * (b.top - b.base),
      );
    }
  if (zeros.length)
    add(
      'ice',
      zeros.length === 1 ? 'Air at 0°C near ' + alt(zeros[0]) : zeros.length + ' levels at 0°C',
      'The red trace meets the slanted blue 0°C line at ' +
        zeros.slice(0, 4).map(alt).join(', ') +
        (zeros.length > 4 ? ' and higher' : '') +
        '. This alone cannot tell you whether liquid droplets or ice are present.',
      zeros[0],
    );
  else
    add(
      'ice',
      'No freezing crossing',
      'The sampled air stays ' +
        (rows[0].t > 0 ? 'above' : 'below') +
        ' 0°C. Nothing here tells us what happens outside the profile.',
      data.at(-1).z,
    );
  add(
    'rise',
    lcl === null ? 'LCL above the chart' : 'Surface parcel · ' + alt(lcl),
    lcl === null
      ? 'The surface parcel needs more lift than this sounding covers to reach saturation.'
      : 'Follow the purple path. A pocket lifted from the surface reaches its dew point near ' +
          P(plcl) +
          '. That is its lifting condensation level (LCL). Actual cloud depends on whether the air gets there.',
    lcl ?? data.at(-1).z,
  );
  if (buoy)
    add(
      'rise',
      'Room to grow',
      'Around ' +
        alt((buoy.base + buoy.top) / 2) +
        ', the lifted parcel is warmer than nearby air. It could keep rising if it gets there. Mixing and the initial lift are unknown.',
      (buoy.base + buoy.top) / 2,
    );
  if (rows.some((r) => r.spd != null)) {
    let a = rows.find((r) => r.spd != null),
      b = rows.filter((r) => r.spd != null && r.z < a.z + 3200).at(-1);
    if (b !== a)
      add(
        'logo',
        'Wind with height',
        'At ' +
          alt(a.z) +
          ' wind is from ' +
          a.dir.toFixed(0) +
          '° at ' +
          a.spd.toFixed(0) +
          ' kt. At ' +
          alt(b.z) +
          ' it is from ' +
          b.dir.toFixed(0) +
          '° at ' +
          b.spd.toFixed(0) +
          ' kt. The barb shafts point into the wind.',
        b.z,
      );
  }
  cards();
}
let expanded = false;
function cards() {
  $('more').innerHTML =
    (expanded ? 'Show fewer' : 'All findings (' + lessons.length + ')') + icon('arrow', 16);
  $('insights').innerHTML = lessons
    .slice(0, expanded ? lessons.length : 3)
    .map(
      (a, i) =>
        '<button class="learn ' +
        (i === focus ? 'chosen' : '') +
        '" data-row="' +
        i +
        '"><span class="row"><span class="ico">' +
        icon(a.icon, 18) +
        '</span>' +
        a.label +
        icon('arrow', 16) +
        '</span><p>' +
        a.text +
        '</p></button>',
    )
    .join('');
  document.querySelectorAll('[data-row]').forEach(
    (b) =>
      (b.onclick = () => {
        let idx = +b.dataset.row,
          z = lessons[idx].z;
        focus = idx;
        if (lessons[idx].icon === 'rise') {
          $('parcel').checked = true;
          showParcel = true;
          redraw();
        }
        locate(z);
        cards();
        if ($('panes').getBoundingClientRect().top < 0) $('panes').scrollIntoView({ behavior: 'smooth' });
      }),
  );
}
$('more').onclick = () => {
  expanded = !expanded;
  cards();
};
$('profileName').onchange = (e) => {
  if (+e.target.value === -2) recordedLesson();
  else if (+e.target.value >= 0) example(+e.target.value);
};
$('viewMode').onclick = () => {
  wide = !wide;
  stop();
  redraw();
};
for (let id of ['feet', 'metres'])
  $(id).onclick = () => {
    feet = id === 'feet';
    $('feet').setAttribute('aria-pressed', feet);
    $('metres').setAttribute('aria-pressed', !feet);
    redraw();
  };
$('parcel').onchange = (e) => {
  showParcel = e.target.checked;
  redraw();
};
$('slider').oninput = (e) => {
  stop();
  inspect(+e.target.value);
};
for (let id of ['plotBox', 'landscape']) {
  let b = $(id),
    drag = false;
  function dragTo(e) {
    if (hide && id === 'landscape') return;
    let r = b.getBoundingClientRect();
    locate(sample(view.py(((e.clientY - r.y) * view.H) / r.height), 'p').z);
  }
  b.onpointerdown = (e) => {
    if (hide && id === 'landscape') return;
    drag = true;
    b.setPointerCapture(e.pointerId);
    dragTo(e);
  };
  b.onlostpointercapture = () => (drag = false);
  b.onpointermove = (e) => {
    if (drag) dragTo(e);
  };
  b.onkeydown = (e) => {
    let n = { ArrowUp: 50, ArrowDown: -50, Home: -1e5, End: 1e5, PageUp: 500, PageDown: -500 }[e.key];
    if (n) {
      e.preventDefault();
      locate(clamp(cursor + n, 0, viewTop));
    }
  };
}
function playIcon() {
  let b = $('play');
  b.title = fly ? 'Pause ascent' : 'Play ascent';
  b.setAttribute('aria-label', b.title);
  b.innerHTML = icon(fly ? 'pause' : 'play', 19);
}
function stop() {
  fly = false;
  playIcon();
}
$('play').onclick = () => {
  if (!fly && cursor >= viewTop - 1) cursor = 0;
  fly = !fly;
  playIcon();
};
function animateButton() {
  let b = $('pause');
  b.innerHTML = icon(moving ? 'pause' : 'play', 16);
  b.title = moving ? 'Pause cloud motion' : 'Animate clouds';
  b.setAttribute('aria-label', b.title);
}
$('pause').onclick = () => {
  moving = !moving;
  animateButton();
};
animateButton();
let prevFrame = 0;
function animation(now) {
  requestAnimationFrame(animation);
  if (now - prevFrame < 39) return;
  let dt = Math.min(0.07, (now - prevFrame) / 1000);
  prevFrame = now;
  if ($('popup').open) return;
  if (fly) {
    inspect(cursor + (dt * viewTop) / 22);
    if (cursor >= viewTop) stop();
  }
  if (moving && !hide) {
    skyTime += dt;
    sky();
  }
}
$('learnMode').onclick = () => {
  hide = !hide;
  stop();
  $('feedback').hidden = true;
  if (hide) {
    if (bands.some((b) => b.top > viewTop)) wide = true;
    let choices = ['No continuous moist layer', 'One moist layer', 'Two or more separate layers'],
      answer = Math.min(2, bands.length);
    $('question').innerHTML =
      '<h2>How many layers?</h2><p>Find the stretches where red and green run close together.</p>' +
      choices.map((v, i) => '<button data-answer="' + i + '">' + v + '</button>').join('');
    document.querySelectorAll('[data-answer]').forEach(
      (b) =>
        (b.onclick = () => {
          hide = false;
          redraw();
          $('feedback').hidden = false;
          $('feedback').textContent =
            (+b.dataset.answer === answer
              ? 'That matches the profile. '
              : 'Look again at the shaded bands. ') +
            choices[answer] +
            '. ' +
            (answer === 2
              ? 'A wider gap separates the moist layers.'
              : answer === 1
                ? 'The traces stay close together in one continuous band.'
                : 'The traces never stay close enough over a deep enough layer.') +
            ' Select a finding to visit its height.';
        }),
    );
  }
  redraw();
};
$('help').onclick = () =>
  modal(
    'Read your first Skew-T',
    '<h3>1 · Start at the ground</h3><p>Pressure decreases as you climb. Each horizontal line is a pressure level in hPa. Drag the plane or the graph. Both views show the same level above the lowest sample, labelled AGL.</p><h3>2 · Find the clouds</h3><p>Red is air temperature. Green is the dew point. Read their gap horizontally. A small gap means moist air. Follow a slanted temperature line down to read its value. The dashed blue line is 0°C.</p><h3>3 · Look for a lid</h3><p>Temperature usually falls as pressure drops. An amber strip marks an inversion, where the air warms with height. Follow the diagonal grid to check it. A bend to the right alone can be misleading.</p><h3>4 · Lift a pocket of air</h3><p>The dashed purple line follows air lifted from the ground. The LCL marks first condensation for this pocket. Before saturation the parcel cools by about 9.8°C per kilometre. The surrounding air can change at a different rate. Above the LCL, condensation releases heat and slows the cooling. Where purple is to the right of red, the pocket is warmer than its environment and may continue rising.</p><h3>5 · Read the wind</h3><p>Barbs point towards the direction the wind comes from. A short stroke is 5 kt, a long one 10 kt and a pennant 50 kt. The readout gives true direction and speed.</p><div class="actions"><button class="primary" id="practice">Try a prediction</button></div>',
  ) ||
  ($('practice').onclick = () => {
    $('popup').close();
    if (!hide) $('learnMode').click();
  });
$('method').onclick = () =>
  modal(
    'How to interpret the sky',
    '<p><b>Education only.</b> A single vertical profile cannot establish actual cloud cover, ceiling, visibility, precipitation, icing or flight safety. Use an official weather briefing for flying. The eight practice soundings are synthetic. The UK comparison uses an archived launch and an earlier GFS forecast.</p><h3>How we draw cloud</h3><p>Teal bands follow gaps of at most 2°C between temperature and dew point, widening gradually to 4°C at −30°C. We require about 90 m of depth. These teaching thresholds can miss thin, cold or partial cloud. Cloud shapes, movement, and rain shafts are illustrative possibilities.</p><p>Below freezing, ice can grow before the air is saturated over liquid water. Humidity here is relative to liquid water. A close pair of traces is a clue, not proof of cloud. We compare a lifted surface parcel with the air around it to suggest towers or sheets. Deep moist layers suggest possible precipitation. Rain shafts illustrate falling precipitation. We do not infer rain versus snow from layer depth. Dry air below may cause virga. No lift or moisture transport is forecast.</p><h3>How we calculate heights</h3><p>Pressure is logarithmic. Heights are estimated above the lowest sample using the hypsometric equation with virtual temperature. Wind is interpolated as a vector. Balloon wind is paired to temperature levels using bracketing readings up to 85 hPa apart. The surface parcel uses a Bolton LCL approximation, dry expansion, then a liquid-water moist ascent. We ignore entrainment and ice physics. Forecast and balloon traces may sample different levels. For comparisons we interpolate in log pressure. A thin layer can disappear between model levels, and a balloon can drift away from the model grid point. Orange curves are dry adiabats and dashed green curves are mixing ratios.</p><p>Amber marks warming of at least 0.7°C in a continuous inversion beginning below 8.5 km. A sparse or cropped profile may omit important layers. Always check extracted points.</p><h3>Further reading</h3><p><a href="https://www.weather.gov/source/zhu/ZHU_Training_Page/convective_parameters/skewt/skewtinfo.html" target="_blank" rel="noopener">NWS · Sounding interpretation</a><br><a href="https://www.weather.gov/hfo/windbarbinfo" target="_blank" rel="noopener">NWS · Wind barbs</a><br><a href="https://web.ics.purdue.edu/~dchavas/extremewx/sounding/sounding_plotter.html" target="_blank" rel="noopener">Purdue · Sounding plotter</a></p>',
  );
