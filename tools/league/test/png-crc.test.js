#!/usr/bin/env node
'use strict';
/**
 * Regression: chunk CRC and zlib Adler must compare as unsigned 32-bit values.
 * IEND's CRC is 0xAE426082 (top bit set); signed JS compares used to reject valid PNGs.
 */
const assert = require('assert');
const { mdrt_png_read, mdrt_png_free, mdrt_png_write_indexed } = require('../native/png');

function main() {
  const index = new Uint8Array([0]);
  const palette = [0x00aa44];
  const outRef = {};
  const n = mdrt_png_write_indexed(index, 1, 1, 1, palette, 1, false, outRef);
  assert.ok(n > 0, 'write_indexed should succeed');
  const buf = outRef[0] || outRef.buf;
  assert.ok(buf && buf.length >= 12, 'PNG buffer missing');

  const iendCrc = buf.readUInt32BE(buf.length - 4);
  assert.strictEqual(iendCrc, 0xae426082, 'IEND CRC must include high bit set');

  const pic = { rgba: null, index: null, palette: new Array(256).fill(0), colours: 0 };
  const why = { msg: '' };
  assert.strictEqual(mdrt_png_read(buf, buf.length, pic, why, 300), 0, why.msg || 'read failed');
  assert.strictEqual(pic.width, 1);
  assert.strictEqual(pic.height, 1);
  assert.strictEqual(pic.index[0], 0);
  mdrt_png_free(pic);

  console.log('png-crc.test.js: ok');
}

main();