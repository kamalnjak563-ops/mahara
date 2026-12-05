// Builds the browser bundle that the site serves as app.js.
// Usage: npm ci && npm run build
// Output: app.js and style.css in the repo root (that is what GitHub Pages serves).
import { build } from 'esbuild';
import { copyFileSync } from 'node:fs';

await build({
  entryPoints: ['src/main.tsx'],
  bundle: true,
  minify: true,
  format: 'iife',
  legalComments: 'inline',
  outfile: 'app.js',
  logLevel: 'info',
});

copyFileSync('src/style.css', 'style.css');
console.log('built app.js and copied style.css');
