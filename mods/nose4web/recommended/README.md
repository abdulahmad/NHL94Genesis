# NOSE4Web recommended fixes (`nose4web`)

Not all of NOSE4Web: a switch that ticks only the fixes NOSE4Web's "recommended fixes" button turns on that are built here: bugs in the cartridge's own code, mostly found by the NHL94 Match Viewer project. Each one is also a mod of its own (mods/nose4web/<folder>/, named nose4web<folder>), so you can pick only some. NOSE4Web's options that are not recommended are separate mods marked "not recommended" and are never ticked by this. Our own code, written from the bug descriptions; credit to Tickenest (NOSE4Web) and each fix's finders (docs/NOSE4WEB.md).

Credits: NOSE4Web by Tickenest; fixes found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer), smozoma, CoachMac and others (docs/NOSE4WEB.md).

## How it works

A parent: it only ticks the recommended fixes (`needs`). Each fix is a mod of its own (`nose4web<name>`), so you can
pick only some; the not-recommended ones are never ticked by it. [docs/NOSE4WEB.md](../../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it.

All the nose4web mods are our own code, written from the bug descriptions (NOSE4Web is GPL-3.0, the NHL94 Match Viewer
project MIT): none of NOSE4Web's bytes or code is copied. They are written by a generator, kept in [../tools/](../tools/): [../README.md](../README.md) has its steps.

## Build

```
npm run build -- --mods nose4web
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- A parent: it ticks `nose4webaggression`, `nose4webassist`, `nose4webawareness`, `nose4webbcheck`, `nose4webbenchhop`, `nose4webcomeback`, `nose4webonetimerassist`, `nose4webpenaltyshot`, `nose4webpowerplay`, `nose4webpstable`, `nose4webregainassist`, `nose4webrepeatcheck`, `nose4webrocketpass`, `nose4webshorthanded`, `nose4webstickshots`, `nose4webweightfix`.

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json"): `"name": "nose4web"`, `"parent": true` and the fixes it ticks (`needs`) |

The generator that writes it and every other NOSE4Web mod is in [../tools/](../tools/) ([../README.md](../README.md)).

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): -86 bytes in the first MB, 394 after it, 0 of high data; +7.4 raster lines a game loop; missed frames [8.0, 6.1, 7.7] % against the stock game's [7.2, 6.6, 5.7] %.
