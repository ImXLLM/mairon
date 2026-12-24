// Bundle the game, three.js and fonts into one offline HTML file:  npm run build  ->  mairon.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, alias: { three: './vendor/three.module.min.js' }, legalComments: 'none' });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
let h = readFileSync('index.html', 'utf8').replace(/url\((src\/assets\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(f).toString('base64')})`).replace(/<script type="importmap">.*?<\/script>\n/s, '');
h = h.replace(/<script type="module" src="[^"]+"><\/script>/, () => `<script type="module">${js}</script>`);
writeFileSync('mairon.html', h); console.log('mairon.html', (h.length / 1024).toFixed(0) + ' KB');
