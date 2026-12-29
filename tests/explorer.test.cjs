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
  assert.equal(html.match(/data:image\/png;base64,/g).length, 6);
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
