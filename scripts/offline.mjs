// Package the stock Vite build for file://, including all referenced atlases.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const directory = 'dist/assets/';
const assets = readdirSync(directory);
const read = name => readFileSync(directory + name, 'utf8');
let html = readFileSync('dist/index.html', 'utf8');
let js = read(assets.find(name => name.endsWith('.js')));
let css = read(assets.find(name => name.endsWith('.css')));
for (const file of assets) {
  if (!/\.(jpg|webp|png)$/.test(file)) continue;
  const type = file.split('.').pop().replace('jpg', 'jpeg');
  const data = 'data:image/' + type + ';base64,' + readFileSync(directory + file).toString('base64');
  js = js.replaceAll('new URL(`' + file + '`,import.meta.url).href', JSON.stringify(data));
  css = css.replaceAll('url(./' + file + ')', 'url(' + data + ')');
  assert.ok(!js.includes(file) && !css.includes(file), 'External asset: ' + file);
}
js = js.replace('fetch(`./assets/custom/manifest.json`)', 'Promise.resolve({ok:false})');
html = html.replace(/<script type="module".*?<\/script>/, '')
  .replace(/<link rel="stylesheet".*?>/, () => '<style>' + css + '</style>')
  .replace('</body>', () => '<script type="module">' + js.replaceAll('</script', '<\\/script') + '</script></body>');
assert.ok(!html.includes('./assets/custom/manifest.json') && html.includes('<style>'));
writeFileSync(process.argv[2] ?? 'dist/xxrz.html', html);
