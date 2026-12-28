import { build, context } from 'esbuild';
import { cp, mkdir, rm, writeFile, readFile } from 'node:fs/promises';
const out = 'android/app/src/main/assets/www', serve = process.argv.includes('--serve');
await rm(out, { recursive: true, force: true }); await mkdir(out + '/fonts', { recursive: true });
const F = 'node_modules/@fontsource', fonts = [
  [`${F}-variable/anek-latin/files/anek-latin-latin-standard-normal.woff2`, 'anek.woff2'],
  ...['latin', 'latin-ext', 'devanagari'].flatMap((s) => [400, 600].map((w) => [`${F}/mukta/files/mukta-${s}-${w}-normal.woff2`, `mukta-${s}-${w}.woff2`]))];
for (const [a, b] of fonts) await cp(a, `${out}/fonts/${b}`);
await writeFile(out + '/index.html', await readFile('web/src/index.html'));
const opt = { entryPoints: { app: 'web/src/main.js', style: 'web/src/styles.css' }, bundle: true, outdir: out, format: 'esm', target: 'chrome90', loader: { '.svg': 'text' }, external: ['*.woff2'], minify: !serve, legalComments: 'none', logLevel: 'warning' };
if (serve) { const c = await context(opt); await c.watch(); const s = await c.serve({ servedir: out, port: 5173 }); console.log(`http://localhost:${s.port}`); } else await build(opt);
