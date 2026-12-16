'use strict';

const { MDRT_RGB_LINEAR, MDRT_RGB_GPGX, MDRT_RGB_CONSOLE } = require('./constants');

const linear = [0, 36, 73, 109, 146, 182, 219, 255];
const gpgx = [0, 34, 68, 102, 136, 170, 204, 238];
const console = [0, 52, 87, 116, 144, 172, 206, 255];

function mdrt_vdp_rgb(colour, curve) {
  const t = curve === MDRT_RGB_CONSOLE ? console : curve === MDRT_RGB_GPGX ? gpgx : linear;
  return (t[(colour >> 1) & 7] << 16) | (t[(colour >> 5) & 7] << 8) | t[(colour >> 9) & 7];
}

module.exports = { mdrt_vdp_rgb, MDRT_RGB_LINEAR, MDRT_RGB_GPGX, MDRT_RGB_CONSOLE };