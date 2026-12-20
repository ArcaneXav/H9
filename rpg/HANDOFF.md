# Starfall Homeroom (H9 anime RPG) handoff

Updated 2026-12-20 06:00 UTC.

## Exact state
- Private artifact: https://claude.ai/artifact/Pi1UzGmxkPSeLz8HNQnxzG (slug b7e2d7ab-ea1a-4472-af4b-932a739b5bcd, version 1797746340-7963, stages 1 to 4 and the Castle Board live). Declares `db` and `downloads`.
- Source: /mnt/project-files/h9-rpg/ and github.com/ArcaneXav/H9 folder rpg/ (public repo: no student names or saves).
- Build sha256 (live files matched after upload): index.html 006db18878c7, app.css 683003545731, art.js 99191dab4264, game.js a8bd34308338, battle.js 99bcc5ccd14a, board.js 18609cb3ab8b.
- Roadmap doc: https://claude.ai/artifact/HrYkTiyjwrRFoj5N49qtn5
- Saves: browser localStorage key `h9rpg.v1`, plus cloud doc `classes/<CODE>` = {code, updatedAt, json}. Newer copy wins. A fight or dungeon in progress is not saved (lost on reload); the class is.

## What is built
- Stage 1: opens on class list; End class and save with day summary; Start over with 3 reset modes (points / job / all) and a confirm; delete class; 20 points = 3 compliments total.
- Stage 2 (battle.js): Teams, 1 to 4, click a student then a team, Shuffle evenly, Balance by power, saved with the class.
- Stage 3 (battle.js): Battle the Dragon. True-random roulette (68 / 15 / 9 / 5 / 3). Paste question, optional answer hidden until revealed, timer 5 s to 10 min or none. Mark each team right or wrong. Right teams attack, wrong teams get hit, all right = UNISON (x1.5, dragon skips), 2+ right = LINK. Dragon tricks: quake, ripple, gust (fast clock), flare, dark. Team items: Shield, +10 s, Priest Heal. Modes: work together / compete.
- Stage 4 (battle.js): Dungeon, 5 rooms, Attack / Magic / Guard / Potion, auto-attack after 6 s, loot with "who equips", deeper floor after each clear.
- Castle Board (board.js, built 2026-12-20 after James said "Do the castle board"): 13 x 13, 2 to 4 teams, five in a row wins. Teacher gives +1 castle per right answer (Battle the Dragon gives one automatically), clicks a team, clicks a square. Undo, New board (keeps wins and unused castles). Saved with the class as `c.board`; cleared by the two bigger resets, kept by a points-only reset. Winning team heroes get 5 XP (GUESS).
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
- Checked in headless Chrome at 1366x768: test scripts t3 (stage 1), t4 (stages 2 to 4) and t5 (castle board) pass with no page errors; both fail when a wrong expectation is planted. Roulette measured over 200,000 spins. Four fresh Sonnet checkers reviewed stills (13, 6, 15, 6); real findings fixed. No new stills were taken after the last small fixes of stage 2 to 4.
- Not checked: cloud save and file download in the live artifact, the real classroom PC, motion (checkers saw stills only), sound (none yet).

## Not built yet (roadmap "later")
Jeopardy import (jeopardylabs.com), music and sound, gold and shops, real art and background, more dragon specials (burn etc.), tower game (separate thread).

## Next three things
1. James tries teams, Battle the Dragon, the Dungeon and the Castle Board, and runs Settings > Speed test on the classroom PC.
2. Art: look at the Heroes Formation knight (read only) and show a side-by-side sample before changing anything.
3. Next roadmap stage he picks (question bank / Jeopardy import, or sound).

## Prompt for the next chat
"Continue Starfall Homeroom (H9 anime RPG). Read /channel_private/rules.md, /channel_private/james-working-rules.md and /mnt/project-files/h9-rpg/HANDOFF.md first. Source is in /mnt/project-files/h9-rpg/ (index.html, app.css, art.js, game.js, battle.js, board.js). Update artifact slug b7e2d7ab-ea1a-4472-af4b-932a739b5bcd after get_artifact for the base version."
