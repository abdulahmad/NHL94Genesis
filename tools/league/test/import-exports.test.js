#!/usr/bin/env node
'use strict';
/**
 * Static check: every symbol romleague.js imports from ./native/*.js is exported.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'romleague.js'), 'utf8');

function addBinding(map, mod, name) {
  if (!map.has(mod)) map.set(mod, new Set());
  map.get(mod).add(name);
}

const bindings = new Map();
for (const m of src.matchAll(/const\s*\{([^}]+)\}\s*=\s*require\('\.\/native\/([^']+)'\)/g)) {
  for (const part of m[1].split(',')) {
    const name = part.trim().split(/\s+as\s+/).pop().trim();
    if (name) addBinding(bindings, m[2], name);
  }
}
for (const m of src.matchAll(/const\s*\{([^}]+)\}\s*=\s*rom\b/g)) {
  for (const part of m[1].split(',')) {
    const name = part.trim().split(/\s+as\s+/).pop().trim();
    if (name) addBinding(bindings, 'rom.js', name);
  }
}

for (const [mod, names] of bindings) {
  const modPath = path.join(ROOT, 'native', mod.endsWith('.js') ? mod : `${mod}.js`);
  const exp = require(modPath);
  for (const n of names) {
    assert.ok(Object.prototype.hasOwnProperty.call(exp, n) || typeof exp[n] === 'function',
      `${mod}: missing export ${n}`);
  }
}

console.log('import-exports.test.js: ok');