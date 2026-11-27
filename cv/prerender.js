#!/usr/bin/env node
/* Writes the CV content into the HTML of the built site.

   The lists on the page (career, education, publications, talks, teaching, activities, skills, the
   lines under the name) are drawn by JavaScript from cv-data.js. Search engines and other readers
   that don't run JavaScript would find them empty. This script runs the very same functions the
   page uses (render.js, with the content from the top of script.js and cv-data.js) and puts their
   HTML into index.html, so the content is in the file itself. The page still draws the lists again
   when it loads (the same HTML), so nothing changes for visitors.

   Run on the BUILT site, never on the source (the source index.html keeps its empty lists):
       node cv/prerender.js _site
   The GitHub Action does this on every push. It needs cv-data.js (python3 cv/tex2web.py) first. */
const fs = require('fs'), path = require('path'), vm = require('vm');

const root = path.resolve(__dirname, '..');
const site = process.argv[2] && path.resolve(process.argv[2]);
if (!site) { console.error('usage: node cv/prerender.js <folder of the built site, e.g. _site>'); process.exit(2); }
if (site === root) { console.error('prerender.js: run it on the built site (_site), not on the source folder'); process.exit(2); }
const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf8');

const page = path.join(site, 'index.html');
let html = fs.readFileSync(page, 'utf8');

// the pieces, exactly as the page loads them: where I am (index.html), the CV data, the content
// (the top of script.js, up to its marker line) and the functions that turn it into HTML
const base = html.match(/window\.BASE = \{[\s\S]*?\n\s*\};/);
const script = read(root, 'script.js'), end = script.indexOf('/* ===== end of the content');
if (!base || end < 0) { console.error('prerender.js: could not find window.BASE in index.html or the end-of-content line in script.js'); process.exit(1); }
const source = [base[0], read(site, 'cv-data.js'), script.slice(0, end), read(root, 'render.js'), 'staticHTML()'].join('\n;\n');
const parts = vm.runInNewContext(source, { window: {} }, { filename: 'prerender' });

// each piece goes into the element with that id, which must still be empty (or hold only plain text)
const missing = [];
for (const [id, inner] of Object.entries(parts)) {
  const tag = new RegExp(`(<([a-z0-9]+)\\b[^>]*\\bid="${id}"[^>]*>)[^<]*(</\\2>)`);
  if (!tag.test(html)) { missing.push(id); continue; }
  html = html.replace(tag, (_, open, name, close) => open + inner + close);
}
if (missing.length) { console.error(`prerender.js: no empty element with id ${missing.join(', ')} in index.html`); process.exit(1); }
if (/[\w.]+@[\w-]+\.\w/.test(Object.values(parts).join(' '))) { console.error('prerender.js: an email address would end up in the HTML; stopped'); process.exit(1); }

fs.writeFileSync(page, html);
console.log(`prerender.js: wrote ${Object.keys(parts).length} pieces into ${path.relative(root, page)} (${Object.values(parts).join('').length} characters)`);
