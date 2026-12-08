#!/usr/bin/env node
// Builds the two one-click bookmark buttons:
//   scripts/scroll-saves.js -> dist/bookmarklet.txt       (scrolls the Saved page to the bottom)
//   scripts/saves-list.js   -> dist/bookmarklet-list.txt  (fast list, oldest saves first)
// and the install page docs/index.html from tools/install-page.html.
//   node tools/build-bookmarklet.js
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

function build(file, out) {
  const src = fs.readFileSync(path.join(root, 'scripts', file), 'utf8');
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
  const url = 'javascript:' + encodeURIComponent(code + '\nvoid 0;');
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(root, 'dist', out), url + '\n');
  console.log(`${file} v${version}: ${url.length} chars -> dist/${out}`);
  return { url, version };
}

const scroll = build('scroll-saves.js', 'bookmarklet.txt');
const list = build('saves-list.js', 'bookmarklet-list.txt');

const tpl = fs.readFileSync(path.join(__dirname, 'install-page.html'), 'utf8');
const html = tpl
  .split('{{BOOKMARKLET}}').join(scroll.url)
  .split('{{VERSION}}').join(scroll.version)
  .split('{{BOOKMARKLET_LIST}}').join(list.url)
  .split('{{LIST_VERSION}}').join(list.version);
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs', 'index.html'), html);
console.log('install page -> docs/index.html');
