const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = (p) => fs.readFileSync(p, 'utf8');
const core = read('src/model.js');
const importer = read('src/ingest.js').split('function saveFile')[0];
const { parseText, csv, ids, run, exampleAt } = new Function(
  core +
    '\n' +
    importer +
    `
function load(input){rows=input;analyse()}
function run(input){load(input);return {bands,zeros,lcl,data,inversions}}
function exampleAt(i){example(i);return run(rows)}
return {parseText,csv,ids:presets.map(x=>x[0]),run,exampleAt}`,
)();
test('The built page is self-contained', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /RECORDING|CATALOGUE|\/\*CODE\*\/|<script src=/);
  assert.equal(html.match(/data:image\/webp;base64,/g).length, 83);
  assert.ok(html.includes('SIL OPEN FONT LICENSE'));
});
test('Practice heights increase while pressure falls', () => {
  for (let i = 0; i < ids.length; i++) {
    const { data } = exampleAt(i);
    assert.equal(data[0].z, 0);
    for (let j = 1; j < data.length; j++) {
      assert.ok(data[j].p < data[j - 1].p && data[j].z > data[j - 1].z, ids[i]);
      assert.ok(Number.isFinite(data[j].q));
    }
  }
});
test('The lessons distinguish layers, dry air and virga', () => {
  const scene = (name) => exampleAt(ids.indexOf(name));
  assert.equal(scene('Two cloud decks').bands.length, 2);
  assert.equal(scene('Dry inversion').bands.length, 0);
  assert.ok(scene('Dry inversion').inversions.length);
  assert.ok(scene('Virga aloft').bands.some((b) => b.virga));
  assert.equal(scene('Valley fog').lcl, 0);
});
test('Herstmonceux, the archived 48-hour forecast differs from the balloon at 700 hPa', () => {
  const { o, m } = JSON.parse(read('data/record.json'));
  assert.equal((o.time - m.init) / 3600000, 48);
  assert.equal(o.time, m.time);
  const gap = (profile) => {
    let a = profile.list.find((x) => x.p === 700);
    return +(a.t - a.d).toFixed(1);
  };
  assert.equal(gap(o), 7);
  assert.equal(gap(m), 2.2);
  assert.equal(run(o.list).bands.length, 0);
  assert.ok(run(m.list).bands.length > 0);
});
test('CSV round trip and invalid dew point', () => {
  const r = parseText('1000 18 11\n900 10 9\n800 5 0').list;
  assert.deepEqual(parseText(csv(r)).list, r);
  assert.throws(() => parseText('1000 18 19\n900 10 9\n800 5 0'), /dew point/);
});
test('Report the first point of a freezing plateau once and keep distinct zero levels', () => {
  const sounding = (temps) => run(temps.map((t, i) => ({ t, d: t - 5, p: 1000 - i * 50 })));
  assert.equal(sounding([2, 0, 0, -1, 0, 1, -2]).zeros.length, 3);
  assert.deepEqual(sounding([0, 0, 0]).zeros, [0]);
  assert.equal(sounding([2, 0, 0, -4]).zeros[0], sounding([2, 0, -2, -4]).zeros[0]);
});
test('CSV input does not silently produce above-saturation liquid RH', () => {
  assert.throws(() => parseText('1000 15 15.01\n900 10 8\n800 5 0'), /dew point/);
});
test('A deep humid layer is not by itself evidence of deep convection', () => {
  const { bands } = run([1000, 900, 800, 700, 600].map((p, i) => ({ p, t: 12 - i, d: 11.9 - i })));
  assert.ok(bands[0].rain);
  assert.equal(bands[0].tower, false);
});

test('Sounding depth builds towers without assuming an anvil or changing the observed extent', () => {
  const stage = new Function(core + ';return soundingStage')();
  const small = exampleAt(0).bands[0],
    deep = exampleAt(4).bands[0];
  assert.ok(stage(small, 0.15) < stage(deep, 0.25));
  assert.equal(stage(deep, 1.5), 324);
  assert.equal(stage({ base: 1000, top: 16000, tower: true }, 0.8), 324);
});
test('All volume stages are embedded and interpolate continuously through the final frame', () => {
  const series = require('../scripts/sky-assets.cjs');
  const pair = new Function(
    'const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));' +
      fs.readFileSync('src/skyVolumes.js', 'utf8').split('const skyVolumes')[0] +
      ';return volumePair',
  )();
  const page = fs.readFileSync('index.html', 'utf8');
  assert.equal(page.match(/data:image\/webp;base64,/g).length, 83);
  for (const frames of Object.values(series)) {
    const names = frames.map(([h]) => [h, h]);
    for (let n = 0; n <= 361; n += 0.5) {
      const { a, b, mix } = pair(names, n);
      assert.ok(mix >= 0 && mix <= 1);
      assert.ok(Math.abs(a + (b - a) * mix - Math.max(names[0][0], Math.min(360, n))) < 1e-6);
    }
    for (const [, src] of frames) {
      assert.ok(page.includes(src));
      assert.equal(Buffer.from(src.split(',')[1], 'base64').toString('ascii', 8, 12), 'WEBP');
    }
  }
});
