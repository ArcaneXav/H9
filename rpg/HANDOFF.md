# Starfall Homeroom (H9 anime RPG) handoff

Updated 2026-12-20 04:15 UTC.

## Exact state
- Private artifact: https://claude.ai/artifact/Pi1UzGmxkPSeLz8HNQnxzG (slug b7e2d7ab-ea1a-4472-af4b-932a739b5bcd, version 1797740035-f9b7). Declares `db` and `downloads`.
- Source: /mnt/project-files/h9-rpg/ (index.html, app.css, art.js, game.js). Live sha256 matched the build:
  - index.html ca4239605dd9…d500, app.css 21b508694198…f182, art.js 9bc3b5858773…657d, game.js a2acfb2724a1…ea75
- Saves: browser localStorage key `h9rpg.v1`, plus cloud doc `classes/<CODE>` = {code, updatedAt, json}. Newer copy wins.

## James's words that drive the design
- Points: 10 = rare + compliment with special glowing effect, 15 = extremely rare, 20 = ultra rare "(unlocking 3 compliments)". Above 20 nearly improbable.
- He types names per class code (5B4Q, 5B2Q); separate save per class; import roster.
- Reset every 1, 2 or 3 classes, his choice. Each game keeps its own points.
- Art: original; style reference is the Heroes Formation human knight (repo ArcaneXav/heroes-formation, branch alpha1, art/look1/units/). Show a sample and wait for OK before art changes.

## Guesses still open (marked GUESS in game.js)
- 5 points = uncommon item. 20 points = 3 more compliments (4 total). Each compliment = +10% power.
- A reset clears everything by default (option: points only). Default cadence 2.
- Class choice unlocks after the first point. 8 classes and their bonuses.
- All dragon numbers. Death and Ultima are out of reach in a 3-session adventure on Normal.

## Checked / not checked
- Checked in headless Chrome at 1600x900 and 1366x768: create class, bulk add 13, award, milestones, compliment, class pick, train/study/quest, lair, battle, editor, export/import roster only, end session reset, reload keeps data. No page errors. A fresh Sonnet checker reviewed 13 stills; its real findings were fixed.
- Not checked: cloud save in the live artifact, file download, the real classroom PC, sound (none yet).

## Next three things
1. James runs Settings > Speed test on the classroom PC and reports the number.
2. James answers the open guesses above.
3. Look at the HF knight sprite, then show a side-by-side art sample before changing the hero look.

## Prompt for the next chat
"Continue Starfall Homeroom (H9 anime RPG). Read /channel_private/rules.md, /channel_private/james-working-rules.md and /mnt/project-files/h9-rpg/HANDOFF.md first. Source is in /mnt/project-files/h9-rpg/. Republish to artifact slug b7e2d7ab-ea1a-4472-af4b-932a739b5bcd after get_artifact for the base version."
