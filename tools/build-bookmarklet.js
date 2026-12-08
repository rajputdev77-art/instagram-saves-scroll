#!/usr/bin/env node
// Builds the one-click bookmark button from scripts/scroll-saves.js.
//   node tools/build-bookmarklet.js
// Writes dist/bookmarklet.txt (the javascript: URL) and docs/index.html (the install page).
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'scroll-saves.js'), 'utf8');
const version = (src.match(/VERSION = '([\d.]+)'/) || [])[1] || '?';

// Light minify: drop the header comment, indentation, blank lines and whole-line comments.
// Newlines are kept (percent-encoded), so trailing // comments stay harmless.
const code = src
  .replace(/^\/\*[\s\S]*?\*\/\s*/, '')
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('//'))
  .join('\n');

// `void 0` so the browser never replaces the page with the script's return value.
const bookmarklet = 'javascript:' + encodeURIComponent(code + '\nvoid 0;');

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'bookmarklet.txt'), bookmarklet + '\n');

const tpl = fs.readFileSync(path.join(__dirname, 'install-page.html'), 'utf8');
const html = tpl.split('{{BOOKMARKLET}}').join(bookmarklet).split('{{VERSION}}').join(version);
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs', 'index.html'), html);

console.log(`v${version}: bookmarklet ${bookmarklet.length} chars -> dist/bookmarklet.txt, docs/index.html`);
