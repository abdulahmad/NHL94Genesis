'use strict';

const { makeRetailRosters, ROSTERS_MAX } = require('./constants');

const rosters_cartridge = makeRetailRosters();
let rosters = makeRetailRosters();

function emptyTeam() {
  return {
    logo: 0,
    ice: 0,
    pictures: 0,
    picture: [],
  };
}

const roster_team = Array.from({ length: ROSTERS_MAX }, emptyTeam);

module.exports = {
  rosters,
  rosters_cartridge,
  roster_team,
};