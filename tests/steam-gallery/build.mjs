// Generates gallery.html from the real index.html: its global <style>, the legacy
// activity containers and their inline script, with Firebase replaced by stubs.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('./', import.meta.url);
const src = readFileSync(new URL('../../index.html', here), 'utf8');
const style = src.slice(src.indexOf('<style>'), src.indexOf('</style>') + 8);
const fonts = (src.match(/<link[^>]+fonts\.googleapis[^>]+>/g) || []).join('\n');
const start = src.indexOf('<div class="container">');
const scriptStart = src.indexOf('<script>', start);
const markup = src.slice(start, scriptStart);
const script = src.slice(scriptStart, src.indexOf('<script type="module"'));
writeFileSync(new URL('./index.html', here), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>STEAM design gallery (offline)</title>
${fonts}
${style}
<script src="./legacyFirebaseStub.js"></script>
</head><body>
<div id="gallery-nav"></div>
<div id="react-root"></div>
${markup}
${script}
<script type="module" src="./main.jsx"></script>
</body></html>`);
console.log('gallery index.html written');
