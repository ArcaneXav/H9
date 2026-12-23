# H9 Tower handoff

Release 1.2, 2026-12-23: season and weather. Release 1.1, 2026-12-23: classroom timer. Release 1.0, 2026-12-23, replaced Highrise Homeroom (last version: commit fb4483c, folder `tower/`).

## Files
- `index.html`, `tower.css`, `tower.js` (classes, points, money, windows), `sim.js` (drawing and the day simulation), `art.js` (pictures), `sound.js` and `sfx.js` (sound), `timer.js` (classroom timer, own storage key `h9tower.timer`, never touches a class). Plain files, no build step.
- `weather.js`: date in Korea, real Seoul weather from Open-Meteo (free, no key; only the position of Seoul is sent), usual weather for the month when offline, and the sky drawing. Each class keeps its own choice in `settings.wx` and `settings.sea` (`auto` by default). The weather of a running day is saved in `run.wx`, so a replay gives the same result.
- `?v=1.2` in `index.html` makes browsers fetch new files. Raise it with each release.
- `r3d/` and `samples/` belong to the earlier version's art tools.

## Saves
- Saves live in the browser: localStorage key `h9tower.v1`, the same key as before. Old saves are read and converted when the game opens.
- On the first start one untouched copy of the old save file is kept under `h9tower.v1.before-h9-tower`.
- Restore points: `h9tower.v1.restore`, the newest 4 of each class (Settings, Restore points).
- The RPG uses its own key (`h9rpg.v1`) and is not touched.

## Going back
Revert the release merge on `main`. In a browser that has already played H9 Tower, copy `h9tower.v1.before-h9-tower` over `h9tower.v1` first; play since the release is then lost.

This repo is public: never commit student names or exported class saves.
