# Sega CD mods

Every NHL '94 Sega CD difference that can live on a cartridge is a mod in this folder, one folder each.
[docs/segacd_differences.md](../../docs/segacd_differences.md) lists every difference between the disc and the cartridge,
with the code in both builds; docs/MODS.md "Sega CD" says what each mod does and costs. Disc files are read at build
time from `SEGACD_DIR` (or `cdbin/`) and never committed.

- A mod's name is `segacd-` + its folder: `skating/` is the mod `segacd-skating`. Builds, presets, `mods.config.json`,
  the NHL9X Studio and the native port pick mods by that name, never by folder (`group.json` holds the prefix).
- [recommended/](recommended/) is the mod named `segacd`: a switch that ticks every difference that suits a cartridge
  (the last column). `periodend` (a sound can carry into the intermission), `sounds` and `songs` (not recommended) are
  left out of it; `rosters` comes with it and with `script`. The CD music is the `msu` mod (MSU-MD), not here.

| Folder | Mod | What | Ticked by `segacd` |
| --- | --- | --- | --- |
| [colours/](colours/) | `segacd-colours` | Sega CD team colours | yes |
| [corners/](corners/) | `segacd-corners` | Sega CD corner bounces | yes |
| [ealogo/](ealogo/) | `segacd-ealogo` | Sega CD EA SPORTS logo and voice | yes |
| [fourway-play-fix/](fourway-play-fix/) | `segacd-fourway-play-fix` | 4-way play bug fix | yes |
| [periodend/](periodend/) | `segacd-periodend` | Sega CD period end | no |
| [photos/](photos/) | `segacd-photos` | Sega CD player photos | yes |
| [psbox/](psbox/) | `segacd-psbox` | Sega CD penalty-shot box | yes |
| [rosters/](rosters/) | `segacd-rosters` | Sega CD rosters | yes |
| [screens/](screens/) | `segacd-screens` | Sega CD opening pages | yes |
| [script/](script/) | `segacd-script` | Sega CD Ron Barr script (text) | yes |
| [settings-fix/](settings-fix/) | `segacd-settings-fix` | Settings bug fix | yes |
| [skating/](skating/) | `segacd-skating` | Sega CD skating | yes |
| [songs/](songs/) | `segacd-songs` | Sega CD song timing | no |
| [sounds/](sounds/) | `segacd-sounds` | Sega CD sound choices | no |

## Files here

| File | What |
| --- | --- |
| `group.json` | the family: its title and the prefix of its mods' names (`segacd-`) |
