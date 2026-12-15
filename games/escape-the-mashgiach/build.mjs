// Bundles the game into ONE self-contained HTML file: no external scripts, images, fonts or sounds.
// Usage: node build.mjs [--dev]   (--dev keeps the code readable for debugging)
import { build } from 'esbuild';
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const dev = process.argv.includes('--dev');
const out = join(here, 'escape-the-mashgiach.html');

const res = await build({
  entryPoints: [join(here, 'src/main.js')],
  bundle: true,
  format: 'iife',
  target: ['es2020', 'chrome90', 'firefox90', 'safari15'],
  minify: !dev,
  legalComments: 'eof', // keeps the three.js MIT notice
  write: false,
  logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"' },
});

let js = res.outputFiles[0].text;
// the bundle goes inside an inline <script>: make sure nothing in it can close that tag early
js = js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const shell = readFileSync(join(here, 'src/index.html'), 'utf8');
if (!shell.includes('/*__GAME__*/')) throw new Error('index.html is missing the /*__GAME__*/ placeholder');
const html = shell.replace('/*__GAME__*/', () => js);
writeFileSync(out, html);
const kb = (statSync(out).size / 1024).toFixed(0);
console.log(`built ${out} (${kb} KB${dev ? ', dev' : ''})`);
