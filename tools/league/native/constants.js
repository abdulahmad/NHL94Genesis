/* Shared constants from NHL94Genesis-C-Port native.h, rosters.h, rom.h, mdrt/png.h, mdrt/vdp.h */
'use strict';

const SYM = require('./symbols');

const ROM_SIZE = 0x100000;
const N4W_PEN_FAR = 0xdf0000;
const TITLE_CREDITS_FAR = 0xde0000;

const MDRT_RGB_LINEAR = 0;
const MDRT_RGB_GPGX = 1;
const MDRT_RGB_CONSOLE = 2;

const MDRT_PNG_MAX_SIDE = 8192;
const MDRT_PNG_MAX_PIXELS = 16 << 20;

const RS_TeamList = 0;
const RS_TeamPalettes = 1;
const RS_TeamLogoBitmaps = 2;
const RS_TeamGfxList = 3;
const RS_TeamSongs = 4;
const RS_TeamRatings = 5;
const RS_TeamLogoPalettes = 6;
const RS_FeaturedPictures = 7;
const RS_playoffseats = 8;
const RS_PlayerRecordOffsets = 9;
const RS_Teamblocksmap = 10;
const RS_BannerSlotMap = 11;
const RS_OptionTeamNames = 12;
const RS_TABLES = 13;

const ART_GameSetUpMap = 0;
const ART_GameSetUpMap2 = 1;
const ART_TitleScreenImg = 2;
const ART_NHLShieldImg = 3;
const ART_PAlogoImg = 4;
const ART_TitleImg = 5;
const ART_ScoutMap = 6;
const ART_FramerMap = 7;
const ART_FaceOffMap = 8;
const ART_Rinktilelist = 9;
const ART_Rinktiles = 10;
const ART_RefsMap = 11;
const ART_RefMap2 = 12;
const ART_Sprites = 13;
const ART_Spritetiles = 14;
const ART_CrowdFrameList = 15;
const ART_FaceOffSprites = 16;
const ART_ZamFrameList = 17;
const ART_BigFontMap = 18;
const ART_SmallFontMap = 19;
const ART_EnergyBarMap = 20;
const ART_EASNmap = 21;
const ART_Arrowsmap = 22;
const ART_RonBarrMap = 23;
const ART_ScoresMap = 24;
const ART_EASportsMap = 25;
const ART_RevRinkTilelist = 26;
const ART_RevRinkTiles = 27;
const ART_ReplayMap = 28;
const ART_HorRinkMap = 29;
const ART_HorRinkTiles = 30;
const ART_PrintFont2Map = 31;
const ART_SetupMenuMap = 32;
const ART_SetupFramerMap = 33;
const ART_LogoBoxMap = 34;
const ART_PicturePalette = 35;
const ART_NoPicSkater1 = 36;
const ART_NoPicSkater2 = 37;
const ART_NoPicGoalie1 = 38;
const ART_NoPicGoalie2 = 39;
const ART_PlayerCardsScreenPic = 40;
const ART_CornerLogoMap = 41;
const ART_ArenaGfxBank = 42;
const ART_PlayoffSprite = 43;
const ART_HiScoreImg = 44;
const ART_HotIconMap = 45;
const ART_ColdIconMap = 46;
const ART_TeamBitmaps = 47;
const ART_ASSETS = 48;

const ROSTERS_MAX = 63;

const ART_LOGO = 48;
const ART_LOGO_BYTES = 8 + 2 + 36 * 32 + 4 + 72;
const ART_PHOTO_BYTES = 8 + 2 + 36 * 24;
const ART_ICE_BYTES = 8 + 2 + 24 * 32;
const ART_ICE_BYTES_FULL = 16384;
const ART_ICE_MAIN_MAX = 65;
const ART_ICE_6F0_MAX = 16;
const ART_ICE_7C0_MAX = 32;
const ART_ICE_VRAM_MAP2 = 0xc000;
const ART_ICE_PLANE_W = 64;
const ART_ICE_CROWD = 1;
const ART_ICE_FULL = 2;
const ART_BANNER_W = 88;
const ART_BANNER_H = 32;
const ART_BANNER_SETUP = 64;
const ART_BANNER_COLOURS = 80;
const ART_CPHOTO_BYTES = 8 + 30 + 2 + 36 * 32;

const PIECE_SHARED = 0;
const PIECE_LOGO = 1;
const PIECE_ICE = 2;
const PIECE_PHOTO = 3;
const PIECE_BANNERS = 4;
const PIECE_BANNER_SLOTS = 5;
const PIECE_TEAM_BANNERS = 6;
const PIECE_ARENA = 7;
const PIECES = 8;

const BANNER_BLOCKS = 0;
const BANNER_BITMAPS = 1;
const BANNER_SETS = 2;

const LEAGUE_DIR_MAGIC = 'NHL94LEAGUEDIR';
const LEAGUE_DIR_VERSION = 1;

const RS_TEXT = 30;
const RS_ROSTER = 26;
const RS_PICTURES = 32;
const LR_RATINGS = 14;

const SF_TEAMS = 0;
const SF_LAST = 1;
const SF_DIVISIONS = 2;
const SF_CONFDIVS = 3;
const SF_SEEDING = 4;
const SF_SPOTS = 5;
const SF_WINNERS_FIRST = 6;
const SF_RESEED = 7;
const SF_GAMES = 8;
const SF_CONFERENCES = 9;
const SF_WINS = 0x0a;
const SF_GROUPS = 0x0e;
const SF_TITLES = 0x44;
const SF_TITLE_ROOM = 44;
const SF_OVERTIME = SF_TITLES + 6 * SF_TITLE_ROOM;
const SF_BYTES = SF_OVERTIME + 2;
const SF_MAX_DIVISIONS = 6;

const ROSTERS_PHOTO_BASE = 0xe00000;

const ROSTERS_FULL_ICE = 16 * 8 * 16 * 8;
const ROSTERS_LINE_W = 256;
const ROSTERS_LINE_H = 6;

/** Cartridge roster set (src/rosters.c RETAIL), built from symbols */
function makeRetailRosters() {
  const artTeams = new Array(ROSTERS_MAX).fill(0);
  for (let i = 0; i < 32; i++) artTeams[i] = i;
  return {
    table: [
      SYM.SYM_TeamList, SYM.SYM_TeamPalettes, SYM.SYM_TeamLogoBitmaps, SYM.SYM_TeamGfxList,
      SYM.SYM_TeamSongs, SYM.SYM_TeamRatings, SYM.SYM_TeamLogoPalettes, SYM.SYM_FeaturedPictures,
      SYM.SYM_playoffseats, SYM.SYM_PlayerRecordOffsets, SYM.SYM_Teamblocksmap, 0, 0,
    ],
    teams: SYM.SYM_NumTeams,
    playoff_teams: SYM.SYM_NumPlayoffTeams,
    playoff_rows: SYM.SYM_PlayoffRows,
    art: artTeams,
    block: artTeams.slice(),
    block_tiles: new Array(ROSTERS_MAX).fill(0),
    banner_tiles: new Array(ROSTERS_MAX).fill(0),
    asset: [
      SYM.SYM_GameSetUpMap, SYM.SYM_GameSetUpMap2, SYM.SYM_TitleScreenImg, SYM.SYM_NHLShieldImg,
      SYM.SYM_PAlogoImg, SYM.SYM_TitleImg, SYM.SYM_ScoutMap, SYM.SYM_FramerMap, SYM.SYM_FaceOffMap,
      SYM.SYM_Rinktilelist, SYM.SYM_Rinktiles, SYM.SYM_RefsMap, SYM.SYM_RefMap2, SYM.SYM_Sprites,
      SYM.SYM_Spritetiles, SYM.SYM_CrowdFrameList, SYM.SYM_FaceOffSprites, SYM.SYM_ZamFrameList,
      SYM.SYM_BigFontMap, SYM.SYM_SmallFontMap, SYM.SYM_EnergyBarMap, SYM.SYM_EASNmap,
      SYM.SYM_Arrowsmap, SYM.SYM_RonBarrMap, SYM.SYM_ScoresMap, SYM.SYM_EASportsMap,
      SYM.SYM_RevRinkTilelist, SYM.SYM_RevRinkTiles, SYM.SYM_ReplayMap, SYM.SYM_HorRinkMap,
      SYM.SYM_HorRinkTiles, SYM.SYM_PrintFont2Map, SYM.SYM_SetupMenuMap, SYM.SYM_SetupFramerMap,
      SYM.SYM_LogoBoxMap, SYM.SYM_PicturePalette, SYM.SYM_NoPicSkater1, SYM.SYM_NoPicSkater2,
      SYM.SYM_NoPicGoalie1, SYM.SYM_NoPicGoalie2, SYM.SYM_PlayerCardsScreenPic,
      SYM.SYM_CornerLogoMap, SYM.SYM_ArenaGfxBank, SYM.SYM_PlayoffSprite, SYM.SYM_HiScoreImg,
      SYM.SYM_HotIconMap, SYM.SYM_ColdIconMap, SYM.SYM_TeamBitmaps,
    ],
    hiscore_at: [[14, 3], [16, 16]],
    first_team: [0, 0],
  };
}

module.exports = {
  ROM_SIZE,
  N4W_PEN_FAR,
  TITLE_CREDITS_FAR,
  MDRT_RGB_LINEAR,
  MDRT_RGB_GPGX,
  MDRT_RGB_CONSOLE,
  MDRT_PNG_MAX_SIDE,
  MDRT_PNG_MAX_PIXELS,
  RS_TeamList,
  RS_TeamPalettes,
  RS_TeamLogoBitmaps,
  RS_TeamGfxList,
  RS_TeamSongs,
  RS_TeamRatings,
  RS_TeamLogoPalettes,
  RS_FeaturedPictures,
  RS_playoffseats,
  RS_PlayerRecordOffsets,
  RS_Teamblocksmap,
  RS_BannerSlotMap,
  RS_OptionTeamNames,
  RS_TABLES,
  ART_GameSetUpMap,
  ART_GameSetUpMap2,
  ART_TitleScreenImg,
  ART_NHLShieldImg,
  ART_PAlogoImg,
  ART_TitleImg,
  ART_ScoutMap,
  ART_FramerMap,
  ART_FaceOffMap,
  ART_Rinktilelist,
  ART_Rinktiles,
  ART_RefsMap,
  ART_RefMap2,
  ART_Sprites,
  ART_Spritetiles,
  ART_CrowdFrameList,
  ART_FaceOffSprites,
  ART_ZamFrameList,
  ART_BigFontMap,
  ART_SmallFontMap,
  ART_EnergyBarMap,
  ART_EASNmap,
  ART_Arrowsmap,
  ART_RonBarrMap,
  ART_ScoresMap,
  ART_EASportsMap,
  ART_RevRinkTilelist,
  ART_RevRinkTiles,
  ART_ReplayMap,
  ART_HorRinkMap,
  ART_HorRinkTiles,
  ART_PrintFont2Map,
  ART_SetupMenuMap,
  ART_SetupFramerMap,
  ART_LogoBoxMap,
  ART_PicturePalette,
  ART_NoPicSkater1,
  ART_NoPicSkater2,
  ART_NoPicGoalie1,
  ART_NoPicGoalie2,
  ART_PlayerCardsScreenPic,
  ART_CornerLogoMap,
  ART_ArenaGfxBank,
  ART_PlayoffSprite,
  ART_HiScoreImg,
  ART_HotIconMap,
  ART_ColdIconMap,
  ART_TeamBitmaps,
  ART_ASSETS,
  ROSTERS_MAX,
  ART_LOGO,
  ART_LOGO_BYTES,
  ART_PHOTO_BYTES,
  ART_ICE_BYTES,
  ART_ICE_BYTES_FULL,
  ART_ICE_MAIN_MAX,
  ART_ICE_6F0_MAX,
  ART_ICE_7C0_MAX,
  ART_ICE_VRAM_MAP2,
  ART_ICE_PLANE_W,
  ART_ICE_CROWD,
  ART_ICE_FULL,
  ART_BANNER_W,
  ART_BANNER_H,
  ART_BANNER_SETUP,
  ART_BANNER_COLOURS,
  ART_CPHOTO_BYTES,
  PIECE_SHARED,
  PIECE_LOGO,
  PIECE_ICE,
  PIECE_PHOTO,
  PIECE_BANNERS,
  PIECE_BANNER_SLOTS,
  PIECE_TEAM_BANNERS,
  PIECE_ARENA,
  PIECES,
  BANNER_BLOCKS,
  BANNER_BITMAPS,
  BANNER_SETS,
  LEAGUE_DIR_MAGIC,
  LEAGUE_DIR_VERSION,
  RS_TEXT,
  RS_ROSTER,
  RS_PICTURES,
  LR_RATINGS,
  SF_TEAMS,
  SF_LAST,
  SF_DIVISIONS,
  SF_CONFDIVS,
  SF_SEEDING,
  SF_SPOTS,
  SF_WINNERS_FIRST,
  SF_RESEED,
  SF_GAMES,
  SF_CONFERENCES,
  SF_WINS,
  SF_GROUPS,
  SF_TITLES,
  SF_TITLE_ROOM,
  SF_OVERTIME,
  SF_BYTES,
  SF_MAX_DIVISIONS,
  ROSTERS_PHOTO_BASE,
  ROSTERS_FULL_ICE,
  ROSTERS_LINE_W,
  ROSTERS_LINE_H,
  makeRetailRosters,
};