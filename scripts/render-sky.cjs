// Optional: node scripts/render-sky.cjs [-I... -L...] to rebake the sky.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
process.chdir(path.join(__dirname, '..'));
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sky-volumes-'));
const exe = path.join(folder, 'volume');
fs.mkdirSync('assets/volume', { recursive: true });
try {
  execFileSync(
    process.env.CXX || 'c++',
    ['-std=c++17', '-O3', 'scripts/volume.cpp', ...process.argv.slice(2), '-lwebp', '-o', exe],
    { stdio: 'inherit' },
  );
  const { stages, decks } = require('./sky-stages.cjs');
  for (const n of stages) execFileSync(exe, [String(n)]);
  for (const n of decks) execFileSync(exe, [String(n), 'deck']);
} finally {
  if (fs.existsSync(exe)) fs.unlinkSync(exe);
  fs.rmdirSync(folder);
}
