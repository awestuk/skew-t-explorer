// Stages are in the same world units as the density generator.
const fs = require('node:fs');
const { stages, decks } = require('./sky-stages.cjs');
const series = (prefix, values) =>
  values.map((n) => [
    n,
    'data:image/webp;base64,' +
      fs.readFileSync('assets/volume/' + prefix + n + '.webp').toString('base64'),
  ]);
module.exports = { cells: series('', stages), decks: series('deck-', decks) };
