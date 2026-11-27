import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const outDir = '/tmp/mini-empires-demo-dist';
const targetHtml = process.argv[2];

if (!targetHtml) {
  console.error('Usage: node scripts/build-inline-demo.mjs <output.html>');
  process.exit(1);
}

const pwaStubPlugin = {
  name: 'stub-pwa-register',
  resolveId(id) {
    if (id === 'virtual:pwa-register') return '\0virtual:pwa-register';
    return null;
  },
  load(id) {
    if (id === '\0virtual:pwa-register') {
      return 'export function registerSW() { return () => {}; }';
    }
    return null;
  },
};

await build({
  root: projectRoot,
  configFile: false,
  base: './',
  logLevel: 'info',
  plugins: [pwaStubPlugin, react()],
  build: {
    outDir,
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100000,
    rollupOptions: {
      output: {
        format: 'iife',
        name: 'MiniEmpiresBundle',
        inlineDynamicImports: true,
        entryFileNames: 'bundle.js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});

const jsCode = fs.readFileSync(path.join(outDir, 'bundle.js'), 'utf8');
const assetsDir = path.join(outDir, 'assets');
let cssCode = '';
if (fs.existsSync(assetsDir)) {
  for (const f of fs.readdirSync(assetsDir)) {
    if (f.endsWith('.css')) {
      cssCode += fs.readFileSync(path.join(assetsDir, f), 'utf8') + '\n';
    }
  }
}

const iconSvg = fs.readFileSync(path.join(projectRoot, 'public/icons/icon.svg'), 'utf8');
const iconDataUri = `data:image/svg+xml;base64,${Buffer.from(iconSvg, 'utf8').toString('base64')}`;

const safeJs = jsCode.replace(/<\/script/gi, '<\\/script');

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="${iconDataUri}" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <title>Mini Empires — Real-Time Medieval Strategy</title>
    <style>
${cssCode}
/* Explicit pixel height override so inline <agent-embed> never collapses */
html, body, #root, .app-shell {
  height: 680px !important;
  min-height: 680px !important;
  max-height: 680px !important;
}
.modal-card {
  max-height: 620px !important;
}
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script>
${safeJs}
    </script>
  </body>
</html>
`;

fs.writeFileSync(targetHtml, html, 'utf8');
console.log(`Built self-contained IIFE HTML (${(html.length / 1024).toFixed(1)} KB) -> ${targetHtml}`);
