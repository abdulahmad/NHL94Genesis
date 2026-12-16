'use strict';
/** Roster screen / card ratings (native/ratings.c). */
const SYM = require('./symbols.js');

function c16(cart, a) {
  return (cart[a] << 8) | cart[a + 1];
}

function rating_overall(cart, nib, number, goalie, sum) {
  const bits = c16(cart, goalie ? SYM.SYM_GAttribOverallMask : SYM.SYM_PAttribOverallMask);
  const w = cart.subarray(goalie ? SYM.SYM_OvrGoalWgtList : SYM.SYM_OvrPlayerWgtList);
  let d0 = 0;
  let d1 = 100;
  for (let d2 = 15; d2 >= 0; d2--) {
    if (!((bits >>> d2) & 1)) continue;
    let v = d2 < 14 ? nib[13 - d2] : d2 === 14 ? number % 10 : Math.floor(number / 10) % 10;
    if (d2 !== 0xD && d2 !== 6 && (w[d2] << 24 >> 24) !== 2) v = ((v * (w[d2] << 24 >> 24)) >> 1) & 0xffff;
    d0 = (d0 + v) & 0xffff;
  }
  if (sum) sum[0] = d0 << 16 >> 16;
  if ((d0 << 16 >> 16) >= (d1 << 16 >> 16)) { d1 = d0; d0 = (d0 - 1) & 0xffff; }
  let r = Math.floor((d0 * 100) / d1) & 0xffff;
  return (r << 16 >> 16) >= 0x32 ? r : (((r << 16 >> 16) >> 1) + 0x19) & 0xffff;
}

function rating_column(cart, nib, number, bits) {
  const w = cart.subarray(SYM.SYM_AttribWgtList);
  let d0 = 0;
  let d1 = 0;
  for (let d2 = 15; d2 >= 0; d2--) {
    if (!((bits >>> d2) & 1)) continue;
    let v = d2 < 14 ? nib[13 - d2] : d2 === 14 ? number % 10 : Math.floor(number / 10) % 10;
    if (d2 !== 0xD && d2 !== 6) {
      if ((w[d2] << 24 >> 24) !== 2) v = ((v * (w[d2] << 24 >> 24)) >> 1) & 0xffff;
      v = (v * 18) & 0xffff;
      if (v & 0x80) v &= 0xff00;
    }
    d0 = (d0 + v) & 0xffff;
    d1 = (d1 + 100) & 0xffff;
  }
  if ((d0 << 16 >> 16) >= (d1 << 16 >> 16)) { d1 = d0; d0 = (d0 - 1) & 0xffff; }
  if (!d1) return 0;
  let r = Math.floor((d0 * 100) / d1) & 0xffff;
  return (r << 16 >> 16) >= 0x32 ? r : (((r << 16 >> 16) >> 1) + 0x19) & 0xffff;
}

module.exports = { rating_overall, rating_column };