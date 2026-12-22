# HABIT NINE KINGDOMS, STAGE 1 (2026-12-22, read this first)

Working title is now exactly "Habit Nine Kingdoms" (was Starfall Homeroom). Home city: The Ninth Kingdom. Save key stays `h9rpg.v1`.
James's go-ahead 2026-12-22 03:36 UTC: Imperial Indigo (#20254C frames, #F6F3FF light panels, #5A4098 active, #FFD16A gold), build the design brief in stages on the preview, starting with opening screen, town UI and character editor. No merge, no live change, no Tower changes. Credits: all Starfall / Habit Nine Kingdoms spend together, hard ceiling 40,000.

Done in stage 1 (preview version 1797912433-9fc6, all 337 checksums equal to this folder; live RPG still 1797758220-578a):
- Opening screen (crest, title, Continue · last class, Classes), title in the top bar, town place renamed The Ninth Kingdom.
- Imperial Indigo theme: block at the end of app.css. Light dialogs are `.modal:not(.arena)`; battle, dungeon, board and question board (`.modal.arena`) are still the old dark look.
- Day badge with a weather picture (weatherOf: fixed per class, day and season).
- Height: paint-data.js has landmarks per figure (fx, fy face centre, f0 hairline, f1 chin, ft feet, hk = factor that makes feet-to-face length equal). CSS sizes the town figure by --hk and the student's --hp (hero.height 95 / 100 / 105, default 100, old saves become 100). Dungeon and battle figures do not use this yet.
- Round portraits are placed from the face landmarks (dock, shop selector, roster, editor preview).
- Editor: Height row, face preview, hairstyle list comes from the pictures that exist for the chosen body (Paint.styles).
- Masks: artbuild/fixmasks.py rebuilt all 216 hair and skin masks and wrote the landmarks (free). Pink crown on pale hair is gone. Still there: small pink triangles of forehead between fringe strands (knight_f, priest_f), thin red slivers at some hair edges, rogue hands stay light, small remnants on mage_f_long cape.
- Tests: t14.js is new (opening screen, old save, heights at 1/8/12/14 with guests, portraits; plants --plant-height, --plant-face, --plant-save). t10's "one figure height" check became feet line + feet-to-face length, because picture boxes now differ on purpose. Tests that reopen a class click the Continue button.
- Paid proofs, NOT in the game, waiting for James: ten male hairstyles and eight expressions (project files h9-rpg-town-preview/proofs-hnk-1/, sheet-14). 328 credits. Ledger 7,900 of 40,000.

STAGE 2 (same day, preview version 1797913174-2e29, checksums equal): White Mage (wmage: party takes 8% less per White Mage in the dungeon, +6% team health against the dragon, up to three), Dark Mage (dmage), Red Mage (rmage). All numbers are guesses. The old `mage` job stays valid (legacy flag, not offered); such a student shows a "Mage path · free" button (openMagePath) and is never changed without a click. Pictures: the three paths use the mage picture with the purple cloth recoloured in paint.js (robe()), a free placeholder until James approves paid outfits; Red Mage has no sword yet. Test t15.js (plant: a build that maps mage to dmage on load, or with robe() off, must fail). Fixed in this stage: my stage 1 "Classes" button reused the action name pickClass and broke the Job buttons; it is now showClasses. Shop has no job filter yet.

STAGE 3 (same day, preview version 1797913663-7a7d, checksums equal): shop shows "Show gear for" job buttons first (starts on the student's job), then Clothes / Weapons / Armor / Accessories / Potions & Items / Misc. shopStock now carries every base as Simple and Polished (32 basic + 2 seasonal; the first eight keep their old order). SUITS in game.js only filters the list, there is no equip restriction and the screen says so. Misc lists the ten locked curios (CURIOS), no button, no effect. Clothes and Potions & Items say "not on sale yet". Tests: t16.js new (plant: --plant adds a Buy button to curios), t11.js follows the new layout (34 items over three groups).

STAGE 4 (same day, preview version 1797914252-d15b, 338 files, checksums equal): wheel.js = Wheel of Destiny, opened from the World Map only (WheelExt, chained from battle.js like board and quiz). Nothing is saved and the class is never touched. Wedges are roster ids; `gone` counts removed copies so Shuffle never brings them back; only "Put removed names back" does. Over 200 names shows a warning and blocks the spin (cannot happen with 14 students x 10, kept for safety). Roster rows carry the wedge colour and the winning row is marked, so two students with one name stay apart. No tick sound yet (sound is a later stage). Test t17.js (plant: --plant).

STAGE 5 (2026-12-22, town remarks): town.js. Town menu has "Walk Around Town"; it closes the menu and shows one remark (#remark) over the town with "Hear another" and "Close". Lines: James's five sample lines word for word (james:true), six draft lines of mine (not yet approved by him), and lines built from class facts (top score of 5 or more today, injured students, dragons beaten, level 3 or more, compliments). Nothing repeats until all are heard; speakers rotate; every second remark is class news when there is any. It saves nothing and never touches the clock, scene or season. No guard figure yet: needs paid art and his OK. Curio names now use his curly apostrophes. Test t18 (plant: --plant moves the clock, test fails).

STAGE 6 (2026-12-22 06:20 UTC, James's review answers): (1) Wheel: "Multiply all ticked names" row (act wheelMultAll; from mixed, + lifts all to the highest and - drops all to the lowest), new painted look (town picture behind, jewel wedges, gold rim, crest hub), buttons that have nothing to do are disabled, Shuffle always gives a new order. (2) Remarks are an RPG message window (.rpgbox: speaker picture art/npc-*.webp, name plate, typed text, Next/Close); a guard (#gateGuard, act guard) stands on a ledge by the tower and speaks first when clicked. The town picture has no gate: real fix is art. (3) James: "only levels from Special Training". addXp() now pays gold (FIGHT_GOLD 10 per old XP, GUESS) and never levels; points give no XP; every Special Training gives +1 level; XP bar removed; h.xp kept but unused. (4) Older merchant in the shop head. (5) His rule: "After I change a screen, a test clicks every button on that screen." = tests/t19.js (plants --plant-dead, --plant-level). NPC cut-outs made by artbuild/npc.py from concept-art-v1/villagers.png and proofs-hnk-2/villagers-2.png. Boys' expressions proof: proofs-hnk-2/boys-expressions-proof.png (not in the game). Ledger 8,228 of 40,000.

STAGE 7 (2026-12-22 09:10 UTC, James): guard moved (he said: move him if it looks good, else new image): #gateGuard is pinned to picture coordinates POST in town.js (1920 x 1084 town art, cover, center 30%) and clipped along the smithy roof ridge so he stands behind the roof beside the tower; holds at 1920 x 1080 and in all four season pictures (same composition). Speaker picture now fully inside .rpgbox. Wheel made "more mysterious, more mystical": night overlay, stars, slow magic circle (#wheelAura), jewel wedges with stars, crystal hub and pointer. He said boys' expressions OK and male hairstyles "generally okay"; the ten male styles are still only a proof, NOT in the game (the editor still offers boys the old six). Next: ten male hairstyles into the game, one outfit first (164), then ask.

STAGE 8 (2026-12-22 09:35 UTC): ten boys' hairstyles, FIRST OUTFIT ONLY (knight). Keys buzz, messy, sweep, spikeup, curly, slick, wild, shaggy, tail, bowl (BOY_STYLES in game.js). hairList(body, job, current): a boy whose outfit has all ten pictures gets exactly those ten, plus the old style he wears marked "(old)"; other boys and all girls keep the old six. Old saves untouched. A boy knight who changes job falls back to the Short picture of that job until it is painted (hair value kept). How made: one 16:9 picture of ten knights (2 rows of 5, pink hair, green), cut into top and bottom halves, each through artbuild/proc2.py (styles in left-to-right order), then fixmasks.py on a folder holding only the ten, entries merged into paint-data.js with hk taken from the existing reference (knight_m_short). Prompt text is in CREDITS.md. New knights are stockier with a bigger shield than the old knight pictures (bw 0.45 vs 0.36), so a row of many is drawn smaller. Test tests/t20.js (plant --plant). Remaining: eight male outfits (about 1,312 credits), then girls' ten-plus styles, expressions in the game. WAIT for James's OK on sheet 24 first.

Not started (later stages of his brief): painted outfits for the three mage paths, ten hairstyles per body and eight expressions in the game, level looks, town life remarks and guard at the gate, painted town and world maps, things to sell under Clothes and Potions & Items, older adult merchant picture, dragon gallery, 17 x 17 board with castle choice, dungeon staging, music and effects toggles, Special Training level rule (he wants to confirm battle XP first).

Next three things: 1. James's verdict on stages 1 and 2 and on the two proofs. 2. Town life remarks (guard at the gate needs art). 3. Sound toggles with wheel ticks.

# Starfall Homeroom (H9 anime RPG) handoff

## FIVE TASKS (2026-12-21 11:00 UTC, preview only, NOT live, NOT merged)
James 09:53 UTC approved: 1) spacing and weapon overlap without clipping or shrinking point targets (check 1, 8, 12, 14), 2) four seasonal versions of the same town square, keep day/night and light performance, 3) visible hairstyle choices on painted heroes, keep identities and saves, 4) simplified equipment shop, 5) test moving combat and classroom performance. Credits: up to 7,984 more, HARD cap 10,000 cumulative for Starfall. "Keep live and main unchanged, no merge, no Tower changes."

- Preview artifact version 1797850515-2184 (337 files, all sha256 equal to the build). Live game still 1797758220-578a.
- Build sha256 (first 12): index.html e4bd9c5812f7, app.css 361453098df9, game.js 952a011c982b, battle.js 302580376532, paint.js ea9dfe56a7f6, paint-data.js 1970671989a1; art.js, board.js, quiz.js unchanged.
- Spend: 5,932 of 10,000 (this round 3,916: spring background 164, 2 hairstyle tests 328 (second kept as the ranger_m sheet), 3 season edits x 212 = 636, 17 hairstyle sheets x 164 = 2,788). No failed or repeated paid pictures. Account counter was read at 2,604 before the 17 sheets (matched); not read again after.
- Spacing: layout() in game.js reads each painted figure's body centre and body width (paint-data.js bc, bw) and sizes the row so bodies keep a gap; plates stack ("tight") below 130 px card width. Measured at 1366x768: figure height 285/276/188/158 px for 1/8/12/14; body gap 43.6/26.5/23.2 px; hair or gear crossing at most 0/3/1.7 px; buttons 59.9x40, 45.1x40, 49.5x38, 41x38 (previous build 42.7x39.8 at 8, 27.2x26.3 at 12, 39x38 at 14). Figures at 14 are smaller than before (158 vs about 177 px): that is the trade for no overlap.
- Seasons: art/town-spring|summer|autumn|winter.jpg (1920x1084). Spring was generated to match the approved picture, the other three are edits of spring. Summer: forge fire and sword sign patched back from spring by script. Season comes from lessonInfo (odd session Spring then Summer, even session Autumn then Winter); #tint still does day/night; next picture is preloaded.
- Hairstyles: 108 painted figures = 9 looks (8 jobs + beginner) x 2 bodies x 6 styles (short, spiky, bob, long, twintails, ponytail), files art/<job>_<m|f>_<style>.webp + .hair.webp + .skin.webp. Saves keep the same `hair` value as before; unknown values fall back to short. All 18 job/body figures were redrawn for this (same outfit descriptions), so they differ a little from the 18 approved in the asset pass. Eye colour still not shown in painted art.
- Art build: rpg/artbuild/proc2.py (sheet of six figures on green, rangers on blue). Options used: mages hair_join=40 hair_grow=5; rogues skin_near=40 skin_rows=0.62; rangers skin_near=40; monks skin_rows=0.6; beginners skin_grow=3.
- Shop (Town > Shop, or Equipment): 6 basic items + 2 seasonal deals for this lesson, automatic prices (SHOP_PRICE 60/150/400/900/2000 by rarity, GUESS), buy puts the item on and trades in the old one, sell gives about half, +50 / -50 gold teacher buttons, Undo works, Settings > Shop Open/Closed. Rare and better only from monsters.
- Speed work: score click replaces only the changed card (partyKey / partyHTML quick path); figures pause behind dialogs; dungeon with 14 now fits (was cut off in the previous build too); Simple effects stops all town animation.
- Tests (rpg/tests, Playwright; TOWN_DIR = folder to test, BASE_DIR = previous build for comparisons): t4 t5 t6 t8 t9 t10 (spacing) t11 (shop) t12 (seasons, quick update, Simple effects, save round trip with the previous build) t13 (dungeon fit) all pass; planted faults caught: t8_fault, t9 --plant, t9 --plant-hair, t10 --plant, t11 --plant, t12 --plant, t13 on the previous build. perf.js = frame rate and click delay at CPU 1x / 4x / 6x slowdown.
- Measured in headless Chrome on a cloud machine with 14 students at 1366x768 (NOT the classroom PC): 1x town 60 fps, score click 30 ms, fights 58-60 fps. 4x slowed: town 59, click 61 ms (worst 98), 30 fast clicks all counted, shop opens 220 ms, battle 50, dungeon 33. 6x slowed: town 49 (Simple 59), click 86 ms (worst 155), battle 29-32, dungeon 22-24 (choppy).
- Known gaps: crusader_m short/spiky no shield; crusader_f short/bob/long forehead guard; ranger_f hood up on short/bob/long, no hat on twintails/ponytail; mage_m hat hides most short hair; bard_m ponytail no beret; rogue hands keep a light tone; monsters and dragon still drawn; text small in shop, dungeon names and 14-row; characters small at 14; dungeon slow on a very slow PC; "-139" damage number can overlap HP text in the dragon panel; classroom PC never measured; cloud save and downloads inside the artifact not checked; sheets seen as stills only (two fresh Sonnet checks).
- Next three: 1) James plays the preview and runs Settings > Speed test on the classroom PC. 2) His yes or no on going live (publish over live slug, compare checksums, merge). 3) His pick among the gaps (gear differences in hairstyles, bigger text, dungeon speed).

## ASSET PASS (2026-12-21 09:45 UTC, preview only, NOT live)
James 09:14 UTC: "Starfall Town preview art direction approved. Proceed with matching painted artwork for the other seven jobs using existing ElevenLabs credits. HARD cumulative cap 10,000 credits total for Starfall including all prior spend ... check one additional job before scaling, fix the clipped leftmost knight and improve the tiny +/- targets at 14 students on 1366px. Keep signed scores, with gentle condition cues. ... No live replacement, merge to main, or Tower changes. This approval is for the asset pass in the preview only."
- Preview artifact now version 1797846093-1b8e (64 files). Live game still 1797758220-578a.
- Spend: 2,016 credits total for Starfall (540 before + 9 pictures x 164 = 1,476, confirmed by the account counter). Cap 10,000. Flow e7Z9gjQ9gjM6bFfP5wWN.
- 18 painted figures: 8 jobs + beginner (no job), male and female. art/<job>_<m|f>.webp + .hair.webp + .skin.webp masks. paint.js lays the student's hair colour and skin tone over the picture on a canvas (blend modes only, no pixel reads). paint-data.js = sizes and reference colours, written by the build.
- Build: rpg/artbuild/proc.py (needs numpy, scipy, Pillow). Pictures were made with magenta hair on green (rangers on blue because they wear green) so hair can be masked by hue. Per-sprite options used: knight_m "350 30 hair_sat=0.62 hair_rows=0.36 skin_sat=0.61 skin_rows=0.45 skin_min=0.003" (older picture with red hair); rangers "key=blue skin_near=40"; monks "skin_rows=0.6"; priest_f, crusader_f "hair_join=70"; bard_f "hair_join=70 skin_grow=4"; bard_m "skin_grow=4". Pairs are split at x 0 to 0.5 and 0.5 to 1.
- Not reflected in painted art: hairstyle and eye colour (hidden in the editor while painted art is on; values are kept). Settings > Character art switches back to the drawn figures.
- Also: end figures no longer cut by the screen edge; narrow plates (14 students) stack score over 38 px minus and plus; tired and injured are small icon bubbles, no grey; minus scores lavender, not red; fights and the look editor use the painted figures.
- Tests: t9.js painted art (serves the folder on 127.0.0.1:8765), `--plant` must fail.

## TOWN UPDATE (branch claude/starfall-town, NOT live) updated 2026-12-21 09:10 UTC
James approved the picture Starfall-Town-v1.png on 2026-12-21 and asked for "a working playable classroom screen matching this composition, using separate original art and live controls", with a preview "before replacing the live version". His design notes: Starfall-design-notes.md (uploaded to the project).

- Preview (private, separate storage, live saves untouched): https://claude.ai/artifact/FYh2PWCuwsYXTMTPeJoRL8 (slug 75cca9ea-72bb-4e70-b988-c5961beb7395, version 1797844048-3b6a, db + downloads).
- Live game is unchanged: slug b7e2d7ab-ea1a-4472-af4b-932a739b5bcd, version 1797758220-578a = main rpg/ before this branch.
- Working copy: /mnt/project-files/h9-rpg-town/ = this branch's rpg/. Comparison sheets: /mnt/project-files/h9-rpg-town-preview/.
- Build sha256: index.html 375b69c9943e, app.css 9a1fad04756b, game.js 62dc17d27b3d, battle.js 55e9e9ea4ab1, art/town.jpg 48e301dd0e56, art/knight.png 38eb7f1750be; art.js, board.js, quiz.js unchanged. (The artifact rewrites the <title> in index.html, so its checksum differs there only.)
- To go live after James says yes: publish these 9 files over the live slug, compare checksums, merge this branch into main.
- Rollback: the first time the new version opens an old save it copies it untouched to localStorage `h9rpg.v1.before-town`; the new save still mirrors day/points/tokens, so the old version can open it.

What changed
- One screen: top bar (class, Teams, Standings, Town, World Map, Arena, save status, End class, settings, full screen), day badge (Day, season, time of day over a 150 minute lesson), Undo, one row of up to 14 (12 students + 2 guests), name plate with minus / signed score / plus, strip for the selected student (to spend, gold, Train, Special 5, Exchange, Equipment, more).
- Two ledgers per lesson: score (signed) and spending. to spend = max(0, highest score reached - spent). Spending never lowers the score.
- Below 0 = Tired (85% power), at -5 = Injured once (60% power, 75% HP), back to 0 clears both and costs 1 point of the highest stat. Teacher can heal any time (more menu, or Town > Inn for all).
- Five stats STR, MAG, DEF, AGI, HP. Train 1 point = +2 to one stat. Special 5 points = +6 and +2 to two random others. Exchange 1 point = 47 to 54 gold by season. Equipment > look for an item, 1 point.
- End class: last chance to spend, then final score gives compliments 10-11 = 1, 12-14 = 2, 15+ = 3. Warnings (-5 to -9) and strikes (-10 or lower) only on the Teacher review page, never in the summary.
- Older activities kept: World Map = Battle the Dragon, Dungeon; Arena = Castle Board, Questions. Town = Guild (roster), Inn, Shop (later).
- Painted art: art/town.jpg and art/knight.png (Seedream 5.5 through ElevenLabs, about 540 credits for 3 pictures: background 164, knight 164, one edit 212 to remove a helmet the model added). Every other hero is still the drawn SVG. Settings has a "Painted art test" switch.

Checked (tests in rpg/tests, need Playwright; paths inside point at the working copy): t8 town rules and layout at 1366x768, 1024x768, 1280x720, 1920x1080 with 14, save compatibility both ways; t4, t5, t6 older activities; t8_fault planted fault fails as it should. Fresh Sonnet checker on stills.
Not checked: cloud save and downloads inside the preview artifact, the classroom PC, motion, t7 (real JeopardyLabs pages) on this copy.

All numbers above are GUESS until James confirms. Not built: shop, abilities, job lock per week, drag to group, seasonal backgrounds (tint only), more painted characters. DEF and AGI are trained and saved but not yet used in fights.

---
(Below: the live version, as of 2026-12-20.)

Updated 2026-12-20 09:20 UTC.

## Exact state
- Private artifact: https://claude.ai/artifact/Pi1UzGmxkPSeLz8HNQnxzG (slug b7e2d7ab-ea1a-4472-af4b-932a739b5bcd, version 1797758220-578a, stages 1 to 4, the Castle Board and the Jeopardy import live). Declares `db` and `downloads`.
- Source: /mnt/project-files/h9-rpg/ and github.com/ArcaneXav/H9 folder rpg/ (public repo: no student names or saves).
- Build sha256 (live files matched after upload): index.html 519b6ceb37cd, app.css 04ab57ee8a68, art.js 99191dab4264, game.js f9b9085227e1, battle.js 9b2e6808a0f7, board.js 5b2e38375c67, quiz.js 7893a172042a.
- Roadmap doc: https://claude.ai/artifact/HrYkTiyjwrRFoj5N49qtn5
- Saves: browser localStorage key `h9rpg.v1`, plus cloud doc `classes/<CODE>` = {code, updatedAt, json}. Newer copy wins. A fight or dungeon in progress is not saved (lost on reload); the class is.

## What is built
- Stage 1: opens on class list; End class and save with day summary; Start over with 3 reset modes (points / job / all) and a confirm; delete class; 20 points = 3 compliments total.
- Stage 2 (battle.js): Teams, 1 to 4, click a student then a team, Shuffle evenly, Balance by power, saved with the class.
- Stage 3 (battle.js): Battle the Dragon. True-random roulette (68 / 15 / 9 / 5 / 3). Paste question, optional answer hidden until revealed, timer 5 s to 10 min or none. Mark each team right or wrong. Right teams attack, wrong teams get hit, all right = UNISON (x1.5, dragon skips), 2+ right = LINK. Dragon tricks: quake, ripple, gust (fast clock), flare, dark. Team items: Shield, +10 s, Priest Heal. Modes: work together / compete.
- Stage 4 (battle.js): Dungeon, 5 rooms, Attack / Magic / Guard / Potion, auto-attack after 6 s, loot with "who equips", deeper floor after each clear.
- Castle Board (board.js, built 2026-12-20 after James said "Do the castle board"): 13 x 13, 2 to 4 teams, five in a row wins. Teacher gives +1 castle per right answer (Battle the Dragon gives one automatically), clicks a team, clicks a square. Undo, New board (keeps wins and unused castles). Saved with the class as `c.board`; cleared by the two bigger resets, kept by a points-only reset. Winning team heroes get 5 XP (GUESS).
- Questions / Jeopardy import (quiz.js, built 2026-12-20 after James said "Okay let's do jeopardy import."): top bar Questions. Import = paste a copy of the JeopardyLabs Print page (jeopardylabs.com/print/<game>), or choose the game's Download file, or type lines "Category | 100 | Question | Answer". The app never goes online. JeopardyLabs markup: `.grid-cell[data-col]` with `.points` (or `.cell-inner[data-category]`), `.answer` = clue, `.question` = response, `.cat-cell` = category. A paste uses the clipboard's HTML when present; plain text is a fallback that can mix up category names that sit on two lines (names are editable on the check screen). Sets are saved with the class as `c.qsets` (max 8) and survive every reset. Question board: click a square, show answer, mark right teams (points for the set's scoreboard and +1 castle each). Battle the Dragon has "From the question board" to fill the question and hidden answer.
- The old dragon ladder and auto battle were removed.

## James's words that drive the design
- Points: 10 = rare + compliment with special glowing effect, 15 = extremely rare, 20 = ultra rare, "20 point give 3 compliments in total". Above 20 nearly improbable.
- He types names per class code (5B4Q, 5B2Q); separate save per class; import roster.
- The fight is called "Battle the Dragon"; the roulette only picks the dragon. Teams can compete or work together.
- "Didn't I already give my suggestions? Why don't you fully work and develop?" Rule he approved: once a roadmap is approved, build every stage in a row; pause only for paid art, art direction or deleting.
- Art: current art is placeholder; full graphics and background update later. Style reference is the Heroes Formation human knight (repo ArcaneXav/heroes-formation, branch alpha1, art/look1/units/, read only). Show a sample and wait for OK.

## Guesses still open (marked GUESS in the code)
- 5 points = uncommon item. Class choice unlocks after the first point. Unspent action tokens survive a points-only reset.
- Middle reset mode ("points and abilities, keep class") is my reading.
- All balance numbers: dragon health and hits, XP and gear rewards, item counts (Shield 1, +10 s 1, Heal 1 per team), dungeon monsters, 6 s auto-attack.
- In compete mode only the top-damage team gets the extra item.
- Name "Starfall Homeroom".

## Checked / not checked
- Checked in headless Chrome at 1366x768: test scripts t3 (stage 1), t4 (stages 2 to 4), t5 (castle board), t6 (import, made-up data) and t7 (import from real JeopardyLabs pages of the public sample game "weather": print, play and download files, plus a real Ctrl+A / Ctrl+C / Ctrl+V in headless Chrome) pass with no page errors; both fail when a wrong expectation is planted. Roulette measured over 200,000 spins. Five fresh Sonnet checkers reviewed stills (13, 6, 15, 6, 9); real findings fixed. No new stills were taken after the last small fixes of stage 2 to 4.
- Not checked: cloud save and file download in the live artifact, the real classroom PC, motion (checkers saw stills only), sound (none yet).

- Not checked for the import: a game with pictures in its clues (pictures are dropped), Firefox or Edge copies, his own game.

## Not built yet (roadmap "later")
music and sound, gold and shops, real art and background, more dragon specials (burn etc.), tower game (separate thread).

## Next three things
1. James tries teams, Battle the Dragon, the Dungeon, the Castle Board and imports one of his own JeopardyLabs games, and runs Settings > Speed test on the classroom PC.
2. Art: look at the Heroes Formation knight (read only) and show a side-by-side sample before changing anything.
3. Next roadmap stage he picks (sound, or gold and shops).

## Prompt for the next chat
"Continue Starfall Homeroom (H9 anime RPG). Read /channel_private/rules.md, /channel_private/james-working-rules.md and /mnt/project-files/h9-rpg/HANDOFF.md first. Source is in /mnt/project-files/h9-rpg/ (index.html, app.css, art.js, game.js, battle.js, board.js, quiz.js). Update artifact slug b7e2d7ab-ea1a-4472-af4b-932a739b5bcd after get_artifact for the base version."
