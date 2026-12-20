# Highrise Homeroom (H9 tower game) handoff

Updated 2026-12-20 09:45 UTC.

## Exact state
- Private artifact: https://claude.ai/artifact/JvvF8tihCAwxdckKbtbqqb (slug 913296f2-bc1c-4c79-b522-f34f2a616f82, version 1797759795-331b). Declares `db` and `downloads`. Stage 1 only.
- Source: /mnt/project-files/h9-tower/ and github.com/ArcaneXav/H9 folder tower/ (public repo: no student names or saves). Never touch rpg/.
- Build sha256 (live files matched after upload): index.html 888ea25a6595, tower.css a2ec95b4b3a1, sim.js 5844e11ad52d, tower.js a1caceb5f236.
- Roadmap doc (4 stages, guesses to tick): https://claude.ai/artifact/99wuTbN1PAo8vTZUSqUBn5. NOT yet approved by James.
- Saves: browser localStorage key `h9tower.v1`, plus cloud doc `classes/<CODE>` = {code, updatedAt, json}. Newer copy wins. Same method as Starfall Homeroom, separate data.

## What is built (stage 1)
- sim.js: canvas drawing (tower, 9 room types + 3 landmarks, 3 levels each, people, sky) and the day simulation (two lift cars, visitors choose rooms by time of day and level, VIP visitors, night lighting). Static tower is one cached layer; only sky, lifts and people redraw per frame. Idle screen does not animate.
- tower.js: class list and codes, roster (paste names), +1 / minus, credits, Build dialog, upgrade, remove room, standings, day report, End class and save, Start over (points only / new tower), automatic reset every 1, 2 or 3 classes, day length 60 / 75 / 90 s, Simple effects, speed test, export / import (also takes a Starfall Homeroom export for names only).
- Rewards: each point = 1 credit; 5 = bonus credit + neon sign; 10 = VIP compliment overlay + gold room; 15 = free landmark room; 20 = crown on roof + 3 compliments in total; each 5 above 20 = roof star.

## James's words that drive the design
- "a big sim tower like hotel building... students are able to design that floor with their own restaurants or shops... hotel room... arcade". Model on the tower-sim genre, "Obviously, don't copy it."
- "I'll probably press like a play button, and then it passes by within like a minute... 90 seconds"; people "walk around".
- Compliment at 10 points with "a very special illuminating effect"; "a VIP kind of walks around and then compliments them"; upgraded shop. 15 = extremely rare, 20 = ultra rare (3 compliments).
- Restart every class, every other class or every 3 classes must be his choice. Teams (1 to 4) are wanted in the tower game too (stage 2).

## Guesses still open (marked GUESS in code or listed in the roadmap)
One point = one credit; the 5 / 15 / 20 rewards; 75 s day; 4 rooms per floor beside one lift; two reset modes; name "Highrise Homeroom"; all visitor numbers.

## Checked / not checked
- Checked in headless Chrome at 1366x768: t1 (12 students, 52 rooms, full day, reload, resets), t2 (8 students, typical class, day, report, speed test = 60 fps there), t3 (rules, VIP, export / import, name escaping). No page errors. t3 fails when a fault is planted (2 credits per point). One fresh Sonnet checker reviewed 9 stills; fixed: bigger room signs and name tags, toasts moved off the tower, 13 students fit the side list. Not fixed: people can overlap in one spot; flat placeholder art.
- Not checked: cloud save and file download in the live artifact, the real classroom PC, motion by a checker (stills only), sound (none), towers above about 13 floors (wheel scroll exists, lightly tested).

## Next three things
1. James opens the link, tries a class, and runs Settings > Speed test on the classroom PC.
2. James ticks or changes the guesses in the roadmap; then build stage 2 (teams, question board) and stage 3 (tower life) in a row.
3. Art sample beside the Heroes Formation knight before any art change.

## Prompt for the next chat
"Continue Highrise Homeroom (H9 tower game). Read /channel_private/rules.md, /channel_private/james-working-rules.md, /channel_private/tower-app.md and /mnt/project-files/h9-tower/HANDOFF.md first. Source is in /mnt/project-files/h9-tower/ (index.html, tower.css, sim.js, tower.js). Update artifact slug 913296f2-bc1c-4c79-b522-f34f2a616f82 after get_artifact for the base version. Never touch rpg/."
