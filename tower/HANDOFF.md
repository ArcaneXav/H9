# Highrise Homeroom (H9 tower game) handoff

Updated 2026-12-20 11:10 UTC.

## Exact state
- Private artifact: https://claude.ai/artifact/JvvF8tihCAwxdckKbtbqqb (slug 913296f2-bc1c-4c79-b522-f34f2a616f82, version: see get_artifact; third build 11:10 UTC). Declares `db` and `downloads`. Stages 1 and 2 (money and seasons) live.
- Source: /mnt/project-files/h9-tower/ and github.com/ArcaneXav/H9 folder tower/ on branch claude/project-thread-qyauo1 (public repo: no student names or saves). Never touch rpg/.
- Build sha256 (live files matched after upload): index.html 1468244bf48c, tower.css f9c17e446a96, sim.js 992138a100ff, tower.js c1ae310982a2.
- Roadmap doc (5 stages, guesses to tick): https://claude.ai/artifact/99wuTbN1PAo8vTZUSqUBn5. Stages 3 to 5 NOT yet approved by James.
- Saves: browser localStorage key `h9tower.v1`, plus cloud doc `classes/<CODE>` = {code, updatedAt, json}. Newer copy wins. Stage-1 saves load: credits become $100 each.

## What is built
- sim.js: canvas drawing (tower 8 rooms wide with 3 lift cars, 9 room types + 3 landmarks, 3 levels, minor-update decorations, people, sky, season trees) and the day simulation. `econ` object holds every money number (ECON table: cost, pay per visitor, upkeep, noise, season factors), costs of updates, and `appeal()` (level, minors, season, noisy neighbour, street level, high floor, customers next door). Up to 130 visitors on screen (60 in Simple effects).
- tower.js: class list, roster, +1 (pays $100 salary plus bonus at 5/10/15/20), Build dialog (choose a room, then click a green space), minor ($100) and major updates, remove (half back), standings by money earned, day report, seasons (advance at End class, 1 or 2 classes long), resets, export / import, speed test.

## Third build (11:10 UTC), after James's 10:49 message
- His words: "When you click on the units ... see their names and stuff. So you should randomize a bunch of unit names"; people graphics "closer to the YOOT tower for greater inspiration"; click a store to see "the customer's reputation or thoughts about it, as well as how well it's doing so far on that day".
- Built and live: visitors have random names and a type; during a day click a visitor (name, activity, thought, mood, spending) or a room (customers and money today, mood, thoughts). Each visit gives a satisfaction score (level, minor updates, season, noisy neighbour, crowding, long lift wait); a room keeps a reputation 0 to 100 that moves halfway each day and changes its pull by 0.76x to 1.16x. The room dialog shows reputation and what customers said last day.
- 11:02 James chose "Option A: side-view walkers" on the card. Live since 11:05 as the default (`pStyle = 1`); sim.js sha256 is now 113d1a525bf8. Earlier state of this line: Sample sheet /mnt/project-files/h9-tower/samples/people-sample.png shows current, option A (slim side-view walkers with bags) and option B (one-colour silhouettes that turn red with waiting). Code is in sim.js behind `TowerView.setPeopleStyle(0|1|2)`, default 0. To go live, set the default `pStyle`.
- Checked: t7 (click a visitor and a room during a day, reputation after a day, room dialog), fails with a planted fault (noise raising satisfaction); t5 and t6 still pass. A third Sonnet checker saw 4 stills; fixed: bigger click marker, mood shown as a word, sharper sample.

## James's words that drive the design
- "a big sim tower like hotel building... students are able to design that floor with their own restaurants or shops... hotel room... arcade". Model on the tower-sim genre, "Obviously, don't copy it."
- "I'll probably press like a play button, and then it passes by within like a minute... 90 seconds"; people "walk around".
- Compliment at 10 points with "a very special illuminating effect"; "a VIP kind of walks around and then compliments them"; upgraded shop. 15 = extremely rare, 20 = ultra rare (3 compliments).
- 10:21 feedback: "it should be wider"; salary per point, "certain building units would cost more"; "the student should be able to choose where"; minor update (menu) vs major update (chef, interior) that shows in the graphics; "trying to make the most amount of money by the day's end"; "multiple days"; seasons; "many more people"; look up SimTower / Yoot Tower logic.
- 10:26 answers: "build anything on average at 5 points and maybe a very small shop at 3"; ranking by money earned: yes; "Season last a whole class, maybe two classes"; income goes back to the student: yes.
- Restart every class, every other class or every 3 classes must be his choice. Teams (1 to 4) are wanted in the tower game too (stage 2).

## Guesses still open (listed in the roadmap)
All price / pay / upkeep numbers; bonus money at 5/10/15/20; neon, landmark and crown rewards; half back on removal; a major update clears minors; placement percentages; 75 s day; two reset modes; name.

## Checked / not checked
- Checked in headless Chrome at 1366x768: t5 (old save loads, salary, prices, placing by click, debt on undo, minor and major updates, 10 students, full day, money adds up, removal, speed test 60 fps there) and t6 (season steps for 1 and 2 classes, 13 students with 56 rooms, full day, both resets). No page errors. t5 fails when a fault is planted (salary 200). Two fresh Sonnet checkers reviewed stills (9, then 12); fixed: bigger signs and tags, report Close button always visible, season badge, crown on the leader, whole-dollar pop-ups.
- Not checked: cloud save and file download in the live artifact, the real classroom PC, motion by a checker (stills only), sound (none). Balance is a first guess: on a 56 room tower level 1 rooms about break even. Old tests t1 to t3 are out of date (stage 1 rules).

## Next three things
1. James opens the link, tries a class, and runs Settings > Speed test on the classroom PC.
2. James ticks or changes the guesses in the roadmap; then build stage 3 (teams, question board) and stage 4 (tower life) in a row.
3. Art sample beside the Heroes Formation knight before any art change.

## Prompt for the next chat
"Continue Highrise Homeroom (H9 tower game). Read /channel_private/rules.md, /channel_private/james-working-rules.md, /channel_private/tower-app.md and /mnt/project-files/h9-tower/HANDOFF.md first. Source is in /mnt/project-files/h9-tower/ (index.html, tower.css, sim.js, tower.js). Update artifact slug 913296f2-bc1c-4c79-b522-f34f2a616f82 after get_artifact for the base version. Never touch rpg/."
