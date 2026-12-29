const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const read = (p) => fs.readFileSync(p, 'utf8');
const encode = (p) => fs.readFileSync(p).toString('base64');
const sources = ['model', 'valley', 'view', 'app', 'live', 'ingest', 'boot'];
const code = sources
  .map((k) => read('src/' + k + '.js'))
  .join('\n')
  .replace('RECORDING', () => read('data/record.json'))
  .replace('CATALOGUE', () => read('data/sites.json'));
const clouds = Array.from(
  { length: 6 },
  (_, i) => 'data:image/png;base64,' + encode('assets/clouds/' + i + '.png'),
);
const page = read('src/main.html')
  .replace('FONT', () => encode('assets/inter/inter-latin-wght-normal.woff2'))
  .replace('IMAGES', () => JSON.stringify(clouds))
  .replace('/*CODE*/', () => code);
new Function(page.split('<script>')[1].split('</script>')[0]);
fs.writeFileSync('index.html', page + '\n<!-- ' + read('assets/inter/LICENSE') + ' -->');
