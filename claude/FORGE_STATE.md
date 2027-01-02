# FORGE: current state (v0.73)

Read this first. It is what is true right now. Update it in the same pull request as every release; keep it short enough to read in one sitting.

Last updated: January 1, 2027 (v0.73, cache v114). The function notes per release are further down; sections that name an older version were true then and are kept as the record.

The feature freeze of December 21 ended on January 1, 2027: two outside testers have used the app. Exceptions made while it held: the web testers' feedback button (v0.61.4), the new logo and pinned exercise notes (v0.62, December 23), any workout on any program (v0.64) and EZ View (v0.65, December 25: he wants to hear which view people like) and Change order (v0.66, December 25) and Settings in folders (v0.67, December 28) and the new tips with the How to breathe page (v0.68, December 28) and the new figures (v0.69, December 28) and swap a move (v0.70, December 29). Open work lives in Jonny's backlog, outside the repo, and nowhere else.

A big redesign is coming (Jonny, December 16): much of the layout and many features will change. Don't spend time polishing, documenting or fixing things on the current screens unless they hurt someone now.

## How the docs fit together

This file lives in the Forge repo at `claude/FORGE_STATE.md` since December 16. The other docs below are still Claude Project docs until they are moved here too.

| Doc | What it holds | Changes |
|---|---|---|
| `claude/FORGE_BRIEF.md` | Short read-first page for Neon consults and fresh sessions: phase, decisions, open questions, file map | Every release and every decision Jonny makes |
| `claude/REVIEW_LEDGER.md` | Every outside review point, Claude's take and Jonny's ruling | After each review, and when Jonny rules |
| `claude/FORGE_CHARTER.md` | Copy of Jonny's charter. Only Jonny changes it; his master wins | When Jonny changes the master |
| `claude/FORGE_STATE.md` | This page: current state, rules, quirks, what was closed. Open work is in Jonny's backlog, not here | Every release, in the release's pull request |
| `claude/FORGE_HISTORY.md` | Release history from v0.33 on, newest first | One new entry at the top per release |
| `claude/FORGE_LOG.md` | Frozen archive, v0.1 to v0.32. Its Part 2 is the full early history. Its Part 1 is superseded by this page, but still the deep reference for the figure engine, the function list and platform learnings | Never edited again |
| `claude/STYLE_RULES.md` | The style rules for Classic View and EZ View, and the check before any screen change (v0.65) | With every styling ruling, in the same pull request |
| `claude/PROGRAM.md` | The program day by day, generated from `js/data.js` (no tips) | Regenerate after any program change |
| `claude/FIGURE_GUIDE.md` | How to build or change a figure | Rarely |
| `claude/FIGURE_SPEC.md` | Pose research, figures up to v0.31 | Frozen |
| `claude/FIGURE_SPEC_2.md` | Pose research, figures from v0.33 on | Append per new figure |
| `claude/figures-src/` | Figure source and generator (`build.py`, `src/`, `tools/`, `README.md`), in the repo since v0.50. `round3/` keeps the approved round 3 patch and pilot notes | Change `src/`, rebuild, copy `dist/` over `js/` and `css/`, in the release's pull request |

Figure source (v0.50): `claude/figures-src/` is the source of truth. It was unpacked from the old project docs (`FIGURES_SRC_BACKUP.txt` plus the V037 to V041 add-ons) and proven to rebuild main's `figures.js`, `moves.js` and `figures.css` byte for byte at v0.49. Those project docs are an old backup now; no more add-ons. Build: `cd claude/figures-src && python3 build.py ../../js/data.js`, then copy `dist/js/figures.js`, `dist/js/moves.js`, `dist/css/figures.css` over the app's. Prove a no-op build with `cmp` before changing anything (README).

Why the split (November 13): project docs can only be replaced whole and can't be downloaded, so a 110 KB log could not be edited without retyping it. Keep every project doc small enough to rewrite safely. Uploading a file from disk needs it read in full in one go first (around 40 KB is the comfortable limit per doc). Docs in the repo don't have this limit: they are edited line by line like code.

## Copies: retired, do not touch

One app, one link, since December 25, 2026 (Jonny: "We are no longer updating the other copies. They are all using the web tester link now so they get every update when it's pushed. Mark those as untouched going forward."). Everyone, testers included, opens `lumen-drogulus.github.io/Forge/`. A merge into main reaches all of them, so there is no second release step and no separate go.

- Never update, sync, edit or test Forge-Uncle or Forge-JonnyBo. Don't attach those repos to a session. Any older line, here or in another doc, that says to update a copy is history.
- Forge-Uncle stopped at v0.57.2, Forge-JonnyBo at v0.41. Their links still open. Their `guide.html` pages describe old versions.
- Because a merge now reaches everyone at once, a What's new entry is the only warning people get before a change. Write one for anything they would notice.

Shared origin. Every repo on the account is served from lumen-drogulus.github.io, and browser storage is per address. A phone that used an old copy finds the same history at the main link in the same browser. It also means an old copy opened there still reads and writes the same `forge_*` keys, with old code. Old home screen icons should be removed.

Data lives on each phone. One phone, one person.

## Working rules

Main is protected (ruleset "main-protection", since December 16). Changes reach it only through a pull request that Jonny merges. Nobody pushes to main directly, Claude included.

How a change ships:

1. Claude pulls main, works on a `claude/...` branch, tests, and pushes the branch.
2. Claude opens a pull request with a short plain-language summary and tells Jonny it is ready to merge.
3. Jonny reviews and merges. Until he merges, nothing reaches main or the live app. Once he does, everyone on the link gets it.
4. After the merge, Jonny checks it on his phone. There are no copies to update (see Copies).

One pull request per job. When two jobs touch the same file, the second waits for the first to merge, or is built on top of it and says so.

Repo access in a cloud session: attach each repo with push access first (one at a time; clone each before adding the next). The attach tool names the clone folder in lower case (`/home/claude/forge`); a plain clone into `Forge` is a different folder on Linux.

Field checks: v0.32 to v0.41 are all verified (Jonny, December 16: everything shipped works, the small-phone layout is fine, the cardio labels are good).

Two-release cap: no more than two releases may be out without Jonny confirming them on his phone. A third waits until he has checked at least the oldest one. The count starts fresh at v0.42. v0.43 and v0.44 passed checks on Jonny's phone (December 16). v0.45 was checked and failed (units did not show on an open exercise; the rower stayed in meters); v0.46 is its fix. On December 17 Jonny accepted a headless Playwright pass in place of his phone check for v0.46 and v0.46.1 (rower mi/km, bench lb/kg mid-exercise, history and records unchanged after toggles, a fresh-user run; one failure, a typed 135 saving as 134.9, is the v0.47 fix). v0.47 is out unchecked; v0.48 is the second, so a third waits for Jonny's check. v0.48.1 (the demo figure label shows just the move, and Squat Restart; asked for in #33 but pushed after it merged) is a finish of v0.48, not a new feature; whether it counts against the cap is Jonny's call. v0.48.2 (the label shows just the move) is the same kind of finish. v0.49 (the signed number on bodyweight moves) is a fix for a bug hit on the second copy, but it changes a screen, so it counts unless Jonny says otherwise. December 17: Jonny's phone check of v0.48.2 and v0.49 passed 7 of 8, which clears the cap for two more. The one miss (step 5, the + / − buttons hard to tap with the keyboard up) is v0.49.1. Forge-Uncle waits for v0.49.1 (Jonny: the first look there shouldn't be the awkward version). v0.49.1 and v0.50 (round 3 figures) are the two releases that check cleared; a third waits for Jonny's next phone check, which should include smooth figure animation. December 25: Jonny's phone check of v0.65 passed, every step, which clears the count.

Merging needs the smoke tests to pass (the ruleset requires the "smoke" check, December 16).

Bump `CACHE_VERSION` in `sw.js`, the `?v=` on every css and js line of `index.html` to the same number (since v0.61.1), and `APP_VERSION` in `app.js` (the version line at the bottom of Settings, v0.51) on every release, and `APP_VERSION` in `sw.js` to the same words (since v0.70.4: a phone refuses a release whose `app.js` doesn't say what `sw.js` expects, so a miss here would stop every phone; `tests/v0611-sw.spec.js` fails first). Any new file in the precache list must be in the same pull request, or `cache.addAll()` fails and the offline copy stops updating.

Never hand-edit `js/figures.js`, `js/moves.js` or `css/figures.css`. Change `claude/figures-src/src/`, rebuild, ship (see `claude/figures-src/README.md` and `FIGURE_GUIDE.md`).

What's new card: add a new entry at the top of `RELEASES` in `app.js` for each release with notes. List only what a user would notice or act on. A small fix can ship without one (v0.35.1, v0.38.1, v0.38.2).

Smoke tests (since December 16): `tests/smoke.spec.js` runs five checks on every pull request (GitHub Action "Smoke tests"): app loads, start a workout, log a set, end and see the recap, offline reload. A red X on the pull request means one broke; don't ask Jonny to merge until it is green. Run them by hand with `npm install` then `npm test`. They cover the core path only, so the manual checks below still apply.

How the tests run (since December 22): four parts on four machines, four tests at a time on each (`fullyParallel`, so a test must never lean on another one's data). A last job named `smoke` passes only if all four parts did; that is the check main requires, so never rename it or drop its `if: always()`. A new spec file takes `test` from `./no-splash`, which runs out the opening logo's timers at once in the test browser only; nothing in the app knows about it. The real splash still runs in `smoke.spec.js`, `v0611-sw.spec.js` and the opening logo tests in `v0612.spec.js`.

Test in headless Chrome at 390 × 844 before opening the pull request, and at 360 wide (the narrowest phone in use). To seed test data, write `forge_*` keys from another page on the same address (README.md), then load `index.html`; seeding on the app page itself gets overwritten on reload. To reach a move fast: `FORGE.pickDay('push-a')`, `FORGE.startWorkout()`, `FORGE.goToExercise(i)`. End asks for confirmation on FORGE's own pop-up: a test must answer it (`sayYes(page)` from `tests/ask.js`) or the recap never shows. The What's new card appears 2 s after load (behind the splash): wait for it.

The cloud session can't reach lumen-drogulus.github.io (shell or fetch) or the Pages API. Confirm deploys on the phones.

Jonny's collaboration notes: confirm intent before building; plain language; no em dashes; brief explanation per change; nothing reaches main until he merges the pull request. He dictates, so expect sound-alikes ("Wispr" was Wrist Curl).

## Files

| File | What it is |
|---|---|
| `index.html` | Shell: splash, PR overlay, info and plate panels. Loads `config.js`, `data.js`, `tips.js`, `programs.js`, `coach-text.js`, `figlist.js`, `figplay.js`, `logo.js`, `app.js` |
| `js/config.js` | Whose copy: `FORGE_CONFIG = { owner, halveDumbbellHistory?, feedbackEmail? (main only, v0.61.4) }` |
| `js/data.js` | `MOVES`, attachments, the library, cardio (shape below), about 1,000 lines |
| `js/tips.js` | `MOVE_TIPS`, one tip per move, and `BREATHING`, the How to breathe page (v0.68) |
| `js/programs.js` | The program format, `GOALS`, `QUIZ_GOALS`, `WARMUPS`, all six programs, `buildProgram()` and `applyProgram()` (v0.42, presets v0.43), about 880 lines |
| `js/swaps.js` | Which moves stand in for which, the line beside each one, and the order of the swap list's pictures (v0.70) |
| `js/own.js` | Your own moves (backlog 139): what a saved one holds, how it becomes a move like the ones in `data.js`, what FORGE fills in from a name, which of its moves are the same one, and distances |
| `js/sample.json` | The tour's made-up lifter (v0.73): `{ settings, logs, prs, notes, coachNo }`, as FORGE saved them |
| `js/app.js` | Everything the app does, about 9,300 lines |
| `figs/` | The figures since v0.69: an mp4 and a webp of its first frame per move, body (m, f), theme (dark, light) and day color (power, hyper, cal, core, kb); holds are the webp alone |
| `js/figplay.js` | The figure player (v0.69), `window.ForgeFigures`: `mount`, `stopAll`, `has`, `fetchDay` |
| `js/figlist.js` | What to write around each figure. Built by `claude/figs-src/list.py` |
| `js/figures.js`, `js/moves.js` | The drawn figures and their engine. Built files, not loaded since v0.69; they go once Jonny has passed the new ones on his phone |
| `js/logo.js` | The logo's amber piece at every angle of the hammer swing (v0.62). Built by `claude/logo-src/build.py` |
| `css/styles.css` | Styles, with the `@font-face` rules at the top, about 1,770 lines |
| `css/ez.css` | EZ View (v0.65): its size list and shapes. Loaded last |
| `css/figures.css` | Figure styles |
| `css/icons.css` | The Tabler outline icons the app uses, as CSS masks (v0.34; grip and up and down arrows since v0.66) |
| `fonts/` | Eleven woff2 files: Barlow Condensed 500/600/700, Barlow 400/500/600, JetBrains Mono 400/500/700/800, Latin set (v0.34); Rubik, one variable file, Latin (EZ View, v0.65; SIL Open Font License) |
| `sw.js` | Service worker. Opens the app from the release's own cache; see v0.61.1 |
| `manifest.json` | Theme colour #0E0F11 since v0.34; maskable icon `icon-maskable-v4-512.png` |
| Icons | `icon-v4-192.png`, `icon-v4-512.png`, `icon-maskable-v4-512.png`, `apple-touch-icon-v4.png`, `favicon-v4-32.png`. Built by `claude/logo-src/build.py` |
| `claude/` | Claude's docs (this file) |

## Program

Cycle: Heavy Push (P1), Heavy Pull (B1), Heavy Legs (L1), Volume Push (P2), Volume Pull (B2), Volume Legs (L2); until v0.48 they were Push A to Legs B (ids push-a … legs-b unchanged). Heavy = power, Volume = hypertrophy. Older notes below use the old names. Rest is a calendar mark, not a slot.

Alternates: Calisthenics Push (CP), Pull (CB), Legs (CL), Full Body (CF) count as the scheduled slot by default. Back & Core (C) and Kettlebell Full Body (KB, v0.37) are bonuses. The "Counts as" toggle overrides any of them. Since v0.64 the picker offers these and every other program's days on every program (see v0.64 below); `alternates` still lists them for PH-PPL only.

Kettlebell Full Body: done at the gym with a full rack of bells. Light 5 moves (swings, goblet squat, single-arm press, row, floor press), Normal adds clean, front-rack reverse lunge, suitcase carry, Extended adds Turkish get-up and windmill. ~35 / 60 / 80 min. Log one bell.

No neck work on any day (v0.38). Each neck slot got a move that fits its day: DB lateral raises on Push A (Overhead Tricep Extension took their old Extended slot), Cable Lateral Raise on Push B, dead bug on Pull A, Pallof press on Pull B, Tibialis Raise on Legs A, reverse crunch on Legs B, dead bug / bird dog / hollow hold on Calisthenics Push / Pull / Full, rear delt flyes and hip thrust on Back & Core. Push days are push-only by Jonny's call (face pulls were considered for Push A and turned down). The four neck moves are in the library (Add exercise, More moves).

Dead bug is off every day (v0.57.3, Jonny doesn't like it): Plank 3 × 30-60s on Pull A and Back & Core, Side Plank 2 × 20-40s each on Calisthenics Push, all tier 1. Dead bug is in the library, so it stays in Add exercise.

Wrist curl is a barbell move (Pull B Extended). The tip says so since v0.38.1 and the figure shows the bar across both hands.

Sizes (v0.33): cumulative tiers. On the six cycle days, Light ~60 min (22 sets; Legs A 24, Legs B 27), Normal ~85 (28 / 30 / 33), Extended ~105 (34 / 36 / 39). Alternates ~30 / 55 / 80 (KB 35 / 60 / 80; Back & Core 32 / 57 / 80). The estimates read long for Jonny. The size locks at start; the last size picked becomes the default.

Added moves (v0.32): any move, or a cardio machine, can be added to the session in progress. It goes on the end of the list, lasts that session only, and can be removed until it has a set. Since v0.38 the list ends with More moves (the library).

Cardio (v0.32): Treadmill (time, distance, incline %), Stair Stepper (time, floors, level), Bike and Elliptical (time, distance, resistance), Rowing Machine (v0.41: time, distance in m, damper). One entry per machine per session.

The library (More moves) since v0.41: the four neck moves plus 20 common gym moves on no day: Conventional Deadlift, Single-Arm DB Row, Neutral-Grip Lat Pulldown, T-Bar / Machine Row, Straight-Arm Pulldown, DB Bench Press, Machine Chest Press, Pec Deck, Seated DB Shoulder Press, Machine Shoulder Press, Reverse Pec Deck, DB Curls, Cable Curl, Front Squat, Hack Squat, DB Reverse Lunge, Cable Glute Kickback, Leg Press Calf Raise, Plank, Side Plank. All have figures. Two names were close: the bodyweight `bw-lunge` is "Bodyweight Walking Lunges" since v0.41 (the dumbbell `walking-lunges` keeps "Walking Lunges").

Calendar (v0.48): no codes in the cells. One marker: a check in the day's colour for a day worked out; nothing for any other day, rest marks included (the projected schedule is gone from the cells; Home says what's next). Same on the Home week strip. Day codes (P1, F1…) still exist in the data but no longer show anywhere a user reads them (v0.48, Jonny: Home card, day picker and history sheet too). The demo figure's top label shows just the move, e.g. "BB-BACK-SQUAT" (Jonny: "drop it"). v0.48.2 set it from `app.js` after mounting (`mountFigure()`); since v0.50 the rebuilt `mount()` prints only the move id, and `mountFigure()` is gone. `codeFor()` and `CODE_FALLBACK` are gone; `code` stays in the data, unused on screen. Old What's new cards (v0.40 and earlier) still say Push A and so on: they are past the five a phone can be shown.

Day-by-day detail: `claude/PROGRAM.md`.

## Programs as data (v0.42)

Phase 1, first slice. Every program, preset or (later) built by someone, uses one format in `js/programs.js`. It is plain JSON-able data, so a custom program can be saved next to the logs.

```
PROGRAMS = { [programId]: { id, name, cycle: [dayId], alternates: [dayId], days: { [dayId]: day } } }
day  = { name, code, goal, label?, color?, summary?, bonus?, minutes: { light, normal, extended },
         warmup: { name, duration, movements: [ { name, fig, text } ] }, exercises: [ slot ] }
slot = { move, tier, role, sets?, reps?, rpe?, rest?, tip?, finisherProgression? }
GOALS = { power | hypertrophy | calisthenics | kettlebell: { type, label, color, summary, roles: { [role]: { sets, reps, rpe, rest } } } }
ROLES = primer, main, secondary, accessory, core, finisher
EQUIPMENT = barbell, ez-bar, dumbbell, kettlebell, cable, machine, bench, rack, pullup-bar, dip-bars, plate
```

- Rep ranges come from the goal: a slot's role (main, accessory...) looks up sets, reps, RPE and rest in its day's goal. Anything written on the slot wins. PH-PPL was hand-tuned, so most of its slots carry overrides (90 of 123, mostly reps); a program built from scratch would take the goal's numbers as they are.
- `primer` and `finisher` roles set `isPrimer` / `isFinisher`. Back & Core is goal power with its own label, colour and summary. `bonus: true` on an alternate = `advancesByDefault: false`.
- Equipment is on the move (`MOVES[id].equip`, every move tagged), not the slot. `[]` means nothing but the floor or a wall. The tag lists what the common setup needs (bench dips: a bench; inverted rows: bar in a rack). Nothing reads it yet; it is there for home-gym versions.
- `buildProgram(p)` turns a program into the old shapes (`programName`, `cycleDays`, `alternates`, `workouts`), so `app.js` did not change. `ACTIVE_PROGRAM` picks which one; there is one.
- Built exercise objects gain `role` (and `equip` from the move). Logs never store exercise objects, so saved data is untouched.
- Guard: `tests/program.spec.js` checks the built FORGE_DATA equals a v0.41 snapshot (`tests/fixtures/ph-ppl-v041.json`), ignoring only `role` and `equip`, and that every program, goal and move tag is valid. Changing PH-PPL on purpose means rebuilding that snapshot in the same pull request and saying so.
- Not yet: custom programs, any equipment filter, home-gym versions. Which moves are one-sided is `MOVES[id].each` since v0.66.2; the "ea" in reps is still typed per slot.

## Presets and the quiz (v0.43)

Eight programs, all gym only. Day ids are unique across every program (logs and the calendar key on them; the test checks).

| Program | id | Days (code) | For |
|---|---|---|---|
| Full Body Restart | `fb-restart` | Restart A (R1), Restart B (R2) | 2 days; or 3 days and new, which is also what Skip gives on its own (v0.67.1). Machines and cables, trimmed sets |
| Full Body 3 | `fb3` | Full Body A, B, C (F1 F2 F3) | 3 days, coming back |
| Upper/Lower/Full | `ulf` | Upper (UP), Lower (LO), Full Body (FB) | 3 days, experienced. Barbell lifts |
| Upper/Lower | `ul4` | Upper A, Lower A, Upper B, Lower B (UA LA UB LB) | 4 days; or 5 to 6 days and new |
| Rolling PPL | `rppl` | Push (P), Pull (B), Legs (L) | 5 to 6 days, coming back or experienced. Rolls on, no fixed week |
| Power/Hypertrophy PPL | `ph-ppl` | unchanged | Jonny's. Never offered by the quiz; pickable in Settings |
| Arnold Split (v0.61) | `arnold` | Chest & Back (A1), Shoulders & Arms (A2), Legs (A3) | Pick my own only. 3 days that roll at the days answer |
| Bro Split (v0.61) | `bro` | Chest, Back, Shoulders, Arms, Legs (S1 to S5) | Pick my own only. Muscle reps on every goal |

- Preset days have `goal: "$goal"`: the goal picked in the quiz fills it (power, hypertrophy, or the new `general`: type hypertrophy, cyan, label General, 3 × 8-10 mains). Slots never set reps except holds (plank 20-40s); a few trim sets. No primers or finishers, no alternates, no kettlebell moves. Warm-ups are shared (`WARMUPS.upper / lower / full`). Minutes are estimated (`estimateMinutes()`, fitted to PH-PPL: 2.4 min a set plus half the rest).
- The choice is `settings.program = { id, goal, days, experience }` and `settings.figure = 'male' | 'female'`, so backups carry them. `programs.js` reads settings itself before `app.js` loads (sandbox first) and builds that program; no choice = PH-PPL.
- `FORGE_DATA.workouts` holds the active program's days first, then every other program's; `FORGE_DATA.allDays` holds every day's calendar entry; `dayById()` falls back to it. So a program you left still shows on the calendar, in recaps and history. `cycleDays` and `alternates` are the active program's only. Moves only on another program's days join the library, so Add exercise keeps every move.
- Boot: `isFreshPhone()` = no program, no logs, no calendar marks, no workout in progress. A phone with history and no program is stamped `{ id: 'ph-ppl' }` (`stampLegacyProgram()`), so phones already in use never see the quiz and nothing changes for them except the new Settings cards. A fresh phone gets the quiz after the splash, and its release is stamped silently.
- Quiz (five taps): figure, days a week (2 to 6), experience (new / coming back / experienced), goal (stronger / muscle / general), Start. Skip on every screen keeps the answers given and fills the rest from `SKIP_ANSWERS` (3 days, new, general; v0.67.1). Mapping (`quizProgram()`): 2 days Restart; 3 days new Restart, coming back FB3 (since v0.52), experienced ULF; 4 days UL; 5 to 6 days new UL, otherwise Rolling PPL.
- Result screen (v0.44): two ways out. Start <suggested program>, or Pick my own: the six programs in a list, the suggestion tagged, the quiz goal still setting the reps (`quizPickOwn()`, `quizPick(id)`; Back returns to the suggestion). When the quiz gives fewer days than picked, one amber line says why (`quizReason()`): 3 days and coming back, "Starting at 2 days to rebuild."; 5 or 6 days and new, "Starting at 4 days while you learn the lifts."
- Done in v0.48: A/B day names replaced (see Calendar and day names), calendar codes replaced by two markers.
- Settings: Program card (name, days, goal) with Change program (goal buttons, the six programs, Retake the quiz; refused while a workout runs; asks first; keeps history). Form figures card: Male / Female. Only the male figure exists; both draw it, and the card says so. Charter wording for the quiz wasn't available to Claude; the questions are Claude's, approved by Jonny on December 16.
- Restore keeps the phone's program and figure when the backup has none. Clear all data rebuilds PH-PPL in memory and shows the quiz.
- Switching rebuilds in place (`applyProgram()` then `migrateCompletedDays()`, `refreshCycle()`), no reload. The new program starts at its first day unless its days were done before.
- Tests: `tests/quiz.spec.js` (fresh phone and the five taps, the mapping, Skip, a v0.42 phone keeps PH-PPL with no quiz, switching keeps the calendar). The smoke tests now start as a PH-PPL phone (settings seeded, What's new suppressed).
- The Calendar key hides empty Alternates sections (the picker did too until v0.64, when it began to list every workout). The key's size minutes still describe PH-PPL (redesign coming).

## data.js shape (v0.34, kb added v0.37, library v0.38, days moved out v0.42)

```
MOVES = { [id]: { name, cats, equip, weightMode, video, pair?, trackMode?, kb? } }   every move once
MOVE_TIPS = { [id]: { setup: [], move: [], mistakes: [ { name, fix } ], notes: [ { label, text } ] } }   js/tips.js (v0.68)
FORGE_DATA = {
  programName,                                    (built from programs.js, v0.42)
  cycleDays: [ { id, name, type, label, color, code } ],
  alternates: { [id]: { ...same, advancesByDefault } },
  attachments: { [id]: { kind, why, count? } },   cable attachment per move (v0.30)
  workouts: { [dayId]: { id, name, type, label, code?, goal,      (cycleDays, alternates, workouts built from programs.js, v0.42)
    minutesBySize: { light, normal, extended },
    warmup: { name, duration, movements: [ { name, fig, text } ] },
    exercises: [ [id, { tier, sets, reps, rpe, rest, role, isPrimer?, isFinisher?, finisherProgression? }] ] } },
  library: [ [id, { tier, sets, reps, rpe, rest }] ],   moves on no day (v0.38)
  cardio: [ { id, name, trackMode: "cardio", dist: { label, unit }, level: { label, unit }, tip, ... } ],
  calculateE1RM(weight, reps)
}
```

At load, each day's list and the library are turned into full exercise objects by `expandMoves()`: `{ id }` + `MOVES[id]` + the day's fields + `restLabel` ("70 sec", made from rest). One object per day, so the rest of the app sees the same shape as before.

The library (v0.38): moves on no day's list but still in Add exercise (as More moves) and still readable in history and records. The numbers are what an added copy starts with. Holds the four neck moves. In `app.js`, `allMoveDefs()` returns every day's exercises then the library; every move lookup goes through it. A move removed from every day must go in the library, or it vanishes from Add and its history loses its definition.

Edit a video in `MOVES`, or a tip in `MOVE_TIPS`, and every day follows. A day can't carry its own tip since v0.68; the four that did are gone.

Same id, different numbers by day is normal: lateral raises 3 sets on Push A, 4 on Push B; swings 3 × 15 primer on Legs A, 4 × 15 main work on KB; dead bug 3 sets on Pull A and Back & Core, 2 on Calisthenics Push (until v0.57.3). An added move takes the first day's numbers.

Ids never change. They key records, history, figures, attachments and saved toggles.

`kb: true` (v0.37) marks a kettlebell move: the Plates button is off. On kb-swings and the eight KB-day moves.

Day types and colours. `type` drives logic (only power compares the top set in the recap; everything else compares volume); `color` drives the tone. Back & Core is type power but violet. Kettlebell Full Body is type kettlebell, colour rose.

`version`, `rpeGuide`, `progressionRules`, `estimatedMinutes` and every `image:` field were removed in v0.34 (unused). The RPE guide and progression rules live in `PROGRAM.md`.

Fourteen moves carry `pair: true` (two dumbbells, log one): DB incline press, DB lateral raise, DB shrugs, DB hammer curls, farmer carry, Bulgarian split squat, walking lunges, rear delt flyes, chest-supported row, incline DB curl, and since v0.41 DB bench press, seated DB shoulder press, DB curls, DB reverse lunge. The single-arm DB row is not paired (one bell, logged per side). Check what the figure draws in `moves.js` to decide a new one, not the name or tip. No kettlebell move is paired (one bell); the cable lateral raise is one arm, not paired.

`reps` with no digit in it ("to failure", "max time", "max each leg", "max ea") means no rep target. Since v0.36 that decides whether the reps box resets each set (see Exercise screen).

## Exercise screen

Weight box: first set opens on last time's heaviest set (`getPreviousExerciseData()`), later sets on the last set's weight.

Reps box (v0.36): every new set opens on `getDefaultReps(ex.reps)`, the bottom of the target. Moves with no rep target carry the last set's count (their default of 8 is a placeholder). Editing a set shows its own reps. Timed moves open with no time (v0.62.2).

Plates (v0.36): opens loaded for the number in the weight box, heaviest first (45, 35, 25, 15, 10, 5 per side) on the bar already picked. `state.plateCalc.target` holds that number; a bar switch re-solves for it; tapping plates or Clear drops it. A weight the plates can't make shows "No exact match for X. Closest: A or B" in the day accent with A loaded; under the bar shows "lighter than the bar". USE writes the total back to the box. Plate sizes and bar labels are lb only. The bar is an SVG from `plateArt(plates, bar, all)`: round plates seen from the end, a number on each, drawn again on every tap; `slidePlates()` slides it to its new middle (not with Reduce Motion). Tests: `tests/plates.spec.js`. Hidden on `kb: true` moves (v0.37), as on bodyweight and timed moves.

Add a set (v0.39): on the Next exercise screen (all planned sets done), under the button. Not on cardio. Tap: one more slot for this move today, input mode with a "Set N · now" tile, Save "N / N", weight and reps prefill by the usual rules, rest timer starts. No cap; each tap adds one. Cancel extra set (under Save, only while the extra slot is empty) removes the slot and stops the timer; without it an open slot hides Next exercise. The count is `moreSets` on the move's entry in the active log (not the log's extras list of added moves); `slotCount(ex, log) = ex.sets + moreSets`. `saveWorkoutToStorage()` strips it, so saved logs hold just the sets done. Only the latest `MAX_SET_TILES` (4) tiles show, so a 4-set move with one extra shows sets 2 to 5. The header and overview rows keep the planned count.

## Add exercise sheet (v0.40)

Under the search box, two dropdowns (muscle group, workout) in one sticky header (`.add-head`), each with counts. Defaults "All muscle groups" / "All workouts" show the old grouped list (by the first workout that uses each move). Any dropdown set makes the list flat: by workout, in the workout's own order with every move at every size; by muscle group alone, A to Z; both, the intersection in the workout's order. Search combines with either. Filters reset on every open. `renderAddList()` redraws only the list, so the keyboard stays up.

Muscle groups come from `cats` on each move in `MOVES` (`data.js`): chest, back, shoulders, arms, quads, glutes ("Hips, glutes & hams"), calves ("Calves & shins"), core, neck, fullbody. A move can carry two (dips Chest and Arms). Cardio is made in code. A new move needs a `cats` line; with none it falls into an "Other" group (shown in the dropdown only if one exists) so it can't hide. The group list and labels are `CAT_LABELS` in `app.js`.

Workout options: the ten cycle and alternate days, Back & Core, Kettlebell Full Body, and More moves (the library): `addDays()`.

Rows show what an added copy starts with (`exDef()`, the first day's numbers), not the filtered workout's numbers (lateral raises read 3 sets under Push B though Push B runs 4).

Declined: an equipment filter (Jonny, December 15).

## Your own moves (backlog 139)

A move FORGE doesn't have, added by name, no limit. Rules in `js/own.js`, screens in `js/app.js` under YOUR OWN MOVES, words in `COACH_TEXT.own`.

- `ownRegister()` puts every saved one into `MOVES` and the library, so anything that looks a move up by id works on it. A program change builds a new library, so call `useProgram()`, never `applyProgram()`, from the app.
- Always read them through `ownAll()`, which checks each one. A name or a link from a file is printed inside markup, and `ownTidy()` is what keeps it harmless.
- Nine ways to log. The way is locked once there are sets, so a number never changes meaning. Two dumbbells is locked the same way, because its sets count double.
- From now on is `days` on the move itself, not a swap: `dayMoves(workout)` is the program's moves and then these. Every workout size shows them.
- Distance sets carry `far` (meters), `long` and maybe `secs`; `display` is stored in yards or miles, as weights are in pounds. The number box keeps the exact value behind the rounded one. A distance record is `{ mode: 'far', weight, entered, far, long, secs?, perHand?, date, prVersion: 3 }`: heavier first, then farther, then faster.
- Removing one that was ever logged only hides it (`off`). Its swaps go, the plan's own moves come back, and Add exercise and Settings can bring it back.
- `ownHeal()` makes a move again from its logged sets when only the sets are there: an older backup, or a phone that ran an older FORGE. An older FORGE shows such a move by the name in the log and leaves its sets alone.
- Not there: a figure, form steps, a swap match, going-up advice for time and distance, records for cardio, photos (they wait for the store app).

## Sheets and the phone keyboard (v0.38.2)

Android's keyboard slides over the page without shrinking it, so anything pinned to the bottom of the screen ends up under the keys. The Add exercise sheet did exactly that once a search narrowed the list.

`trackKeyboard()` (called at the end of `setupNavigation()`) listens to `window.visualViewport` resize and scroll, and sets the CSS variable `--kb` on `<html>` to the height the keyboard covers (`innerHeight - vv.height - vv.offsetTop`; under 80 px counts as 0, so toolbar wobble is ignored).

`.info-panel.open` uses `bottom: var(--kb)` and `max-height: calc((100vh - var(--kb)) * 0.82)`. Every open sheet, and the plate panel (same class), sits on top of the keyboard. Closed sheets stay at bottom 0. No change when no keyboard is up.

The Add exercise search box is `position: sticky` (top −10 px, the panel's top padding) with a panel-coloured shadow around it, so it stays at the top of the sheet while the list scrolls.

## Calendar and day names (v0.48)

Jonny's call (December 17): markers on the calendar instead of codes, tap a marked day for its stats, keep the lists below for detail. He first asked for a rest marker too (the cell crossed out) and "add a rest day" on blank days, then dropped rest days from the calendar entirely: "No rest marker, no crossed-out cells, and no add a rest day. An empty day stays blank and tapping it does nothing."

- Marker (`dayMark(entries)`): a day with any workout entry gets `.worked` and `.day-mark <tone>`, a check in the day's colour. Rest entries are skipped (`workEntries()`); any stored from before stay in `forge_completedDays`, untouched, and still keep the cycle logic as it was. Month grid and Home week strip. Until v0.71 only marked cells were tappable; now today and every past day are (see v0.71).
- Day sheet (`openDaySheet()`): a day with nothing on it opens the activities (v0.71). Shows name, size, minutes, sets, each move's sets (`showSet`, so units apply) and Full recap. A workout can't be deleted or added here.
- Gone from the calendar: adding a workout or rest day by hand, deleting a logged workout (Settings → Clear today's workout still deletes today's). Old hand-added workout marks still show, as "added by hand". Settings' Next up help now points at Swap instead of the calendar.
- Home's REST button is gone (Jonny, December 17), with `logRestToday()`, `markDay()`, `addDayEntry()`, `clearDayEntry()` and `refreshView()`, which nothing calls any more. Rest entries already in people's data stay as they are: hidden on the calendar, still read by the cycle logic as before, and still shown by name in Home's "Already logged today" if one is dated today.
- Names must tell days apart on their own (Jonny: the recap and the choose-your-workout screen): `program.spec.js` fails if two days in a program share a name or a name ends in a bare A/B/C; `calendar.spec.js` checks the picker and a recap.
- Codes off Home (`.ro-code`), the Swap button (`.dp-code`) and the picker rows (a colour swatch, `.pick-tone`, instead); the history sheet's session rows show the day name.
- Recent workouts rows: the code chip became the same check marker. "Already logged today" on Home and the Clear today confirm use day names.
- Day names (Claude's defaults, by emphasis or lead lift; Jonny said he'd rather replace A/B than explain them): PH-PPL Heavy / Volume Push, Pull, Legs; Restart: Leg Press Restart, Squat Restart (lead lift the hack squat; "Hack Squat Restart" overflowed the demo figure label when it carried the day name; since v0.48.2 the label shows only the move, so the longer name would fit again, Jonny's call); Full Body 3: Squat Day, Deadlift Day (lead lift is the Romanian deadlift), Leg Press Day; Upper/Lower: Bench Upper, Squat Lower, Incline Upper, Hack Squat Lower. ULF and Rolling PPL had no letters. Ids and codes unchanged, so history, calendar and records are untouched; the golden fixture changed in the six PH-PPL names.
- Removed: `labelFor()`, `SIZE_SUFFIX`. Added: `dayMark()`, `workEntries()`, `entryName()`. Tests: `tests/calendar.spec.js` (one marker and no codes, a stored rest mark hidden but kept; a workout day's stats with no edit; blank, rest-marked and future days do nothing and change nothing).

## Timed carries (v0.48)

Farmer Carry and Suitcase Carry (`timed: true` in `MOVES`) log a timed walk: weight plus seconds, no reps. Jonny's reason: "40" reps (or yards, or steps) can't be counted mid-carry and every gym's route differs; he walks 4 laps of a set route per set, and a stopwatch covers any route.

- Program text: "40 yd" became "30-60s" (farmer, PH-PPL Legs A) and "30-60s ea" (suitcase, PH-PPL Legs B, Back & Core, KB Full Body). The golden fixture changed in exactly those four `reps` fields plus `timed`.
- Screen: the weight box (per hand on the farmer carry), then the same stopwatch and seconds box as dead hangs (`timeRows` in `renderExercise()`). Since v0.62.2 there are no seconds until the stopwatch has run (see that release).
- A set: `{ weight, entered, reps: 0, repsDisplay: '45s', display: '2×50 · 45s', secs: 45, perHand? }`. reps 0 so seconds stay out of rep totals and Load moved. `readSetLb()` reads the text as before (pair or free load), so history charts and trends rank carries by load across old and new sets; on kg the " · 45s" tail is kept.
- Records: heavier wins; at the same load a longer walk wins, but only against another timed record, so an old rep-logged record ("2×50 × 40") holds until a heavier walk. Timed records carry `secs`, `reps: 0`, `e1rm: null`; `prSetDisplay()` reads them "2×50 · 45s".
- Old history logged as reps is untouched and still reads "2×50 × 40". Editing an old rep set turns it into a timed set (its seconds box opens empty, v0.62.2).
- Also fixed: `recordOfSet()` read sets through `readSet()`, which on kg (v0.45) converted the load, so a record rebuilt after an edit on kg stored kg numbers. It now reads `readSetLb()`.
- Since v0.50 the carry demos say "Walk for time" with a seconds counter (`0:12 / 0:40`), from the round 3 source.
- No other move uses distance as reps. Other non-rep targets are already time ("30s", "20-40s ea", "max time") or reps per side ("ea", "each leg"); the warm-up line "Lateral band walks, 10 steps each direction" is untracked text.
- Tests: `tests/carry.spec.js` (a timed set with the stopwatch, stored shape, record, kg; old rep-logged carries read, rank and store exactly as before, including after a unit switch).

## Bodyweight moves: one signed number (v0.49)

The bug (on Forge-Uncle, now retired): tapping Free on Pull-Ups set the mode to `free`, `hasBWModes` went false, and the BW / BW+ / BW− / Free toggle never drew again (saved in `settings.bwModes`). Jonny's fix: no toggle at all on bodyweight moves.

- Which moves: any with a `bw`, `bw-plus` or `bw-minus` weightMode in data.js (32), except timed holds (`trackMode: 'time'`), which have no load box. `ex.baseMode` keeps the data's mode (set in `applyBwModes()`), since `ex.weightMode` follows the saved pick.
- The box holds the size, `state.bw = { sign, pending }` holds the side. 0 reads "Body Weight"; + / − step through zero ("BW + 25 lb", "BW − 40 lb"); the label reads Load, Added or Assist.
- Typing a number sets `pending`: "Added or assist?" and a full-width row of + Added and − Assist right under the weight box (56 px tall, lit and pulsing), and Save does nothing (the prompt shakes red) until one is tapped. While pending, the steppers change the size only.
- v0.49.1 (Jonny's phone check, step 5: hard to tap with the keyboard up): the row moved out from beside the number to under the whole load row, bigger, scrolled into view when it appears. The buttons act on `pointerdown` (with `preventDefault`, so the box keeps focus and nothing shifts first), then close the keyboard. After a pick the row stays with the pick filled (`state.bw.picked`) until the number goes back to 0 or is retyped; hiding it moved the reps row up under the finger and the same tap hit +1 (seen in the headless run).
- At save, `bwCommit(ex)` turns the sign into the mode (BW+ above 0, BW− below, at 0 `bwZeroMode()`: plain BW on moves that start there, BW+0 on the rest) and saves it in `bwModes` as the toggle did. After that the old save path runs, so sets, records and history keep their shape.
- Prefill: the set being edited, else the last set today, else last time's heaviest signed set (`prevData.add`), else 0. An old Free set comes back with its number and pending, so an edit can't silently save it as BW+.
- Old data: a `bwModes` pick of `free` on a bodyweight move is dropped on load and that move's record is rebuilt from the log (a Free 100 × 6 had ranked as 100 lb added). Sets logged as Free stay as typed in the log and history.
- The draft (tab switch, units switch) keeps the sign and the pending state.

## Figures, round 3 look (v0.50)

Jonny approved the round 3 look on December 17 ("Perfect! Lock it in."), built in phases. Phase 1 (v0.50): every figure gets shading (highlight, core shadow, reflected light), muscle-shaped limbs with no seam at the joints, closed fists, a trainer shoe with a rounder toe and a thicker front half, no hair and no face on the male figure, the head outline drawn over the neck, three thin torso lines. Carries say "Walk for time" with a seconds counter. The label is the move id alone. Applied from `claude/figures-src/round3/round3-source.patch`.

Phase 2, only on Jonny's go: the female figure. It is in the engine (`setSex("f")`, narrower shoulders, wider hips, crop top, flat ponytail) but nothing calls it. It uses male limb lengths and has no front view. The quiz's "Who's training?" answer and the Settings switch are already stored in `settings.figure`; wiring means calling `setSex` from that.

Frame cost (headless Chromium, 360×800, 4× CPU throttle, 4 s per move): main-thread time per frame went from 7.2 to 8.7 ms to 7.8 to 11.0 ms (about +30%), all 60 fps. At 6× the new figures take 12 to 16 ms per frame against 16.7 ms, and farmer carry and dips dip to 57 fps. The phone check is the real test.

## Backup (v0.51, moved to the top of Settings in v0.67)

Jonny, December 17: export "should be hidden behind advance settings or something like that". Replaced on December 28 (v0.67): Back up, Restore and the last backup date are always open at the top. Phase 3 is Capacitor for both stores, so the phone's own backup will restore data; export stays for moving between Android and iPhone.

- Settings, top to bottom: the sandbox box (sandbox only), Your data, the folders, Start over. The version line (from `APP_VERSION`) is in Help and privacy. See v0.67 under Function list changes.
- What a backup holds: `logs`, `prs`, `settings` (body weight, units, program, figure and the rest), `completedDays`, since v0.62 `notes`, then `dayOrder` (v0.66), `swaps` (v0.70), `ownMoves` (your own moves), `answers` (v0.70.3) and `activities` (v0.71). There is no separate body data; a weight log over time is Phase 2 and must be added to the backup when it lands.
- Restore: a backup without body weight or units keeps this phone's (before v0.51 it fell back to 180 lb), as program and figure already did. A backup holding only the old 180 lb default counts as having none (v0.67.1).
- The Home nudge ("Not backed up yet" / "No backup in N days", Back up now) still shows when a backup is overdue. Its future is a call for when the phone backup arrives with Capacitor.

## Progression and small lifts (v0.52, v0.53; suggest-only since v0.55)

`progressionPlan(ex, dayId)` in `app.js` picks the first set's weight and reps and what to offer. Every number is in `PROGRESSION`. Since v0.55 FORGE never changes a number on its own (Jonny, Dec 19): it opens on last time and suggests on a pop-up; the lifter taps to accept.

- Working weight (`workingLoad()`): the weight most sets used, the heavier on a tie. 15, 15, 15, 10 is 15; warm-ups before three sets of 185 leave 185. `readSession()` reads one session: working weight, reps at it, `changed` (another range) and `inRange` (for the 2-for-2 and stall checks).
- Top set (v0.60, `topSetPlan()`): when any of the last 3 sessions (same range, any day) wasn't straight sets (it backed off by a loadable step after its heaviest set, or most sets were lighter than the heaviest), set 1 opens on the heaviest weight that got the bottom of the range or more in at least 2 of those 3. Never lighter than a weight most of last time's sets used, with 2 or more of them at the target reps. `plan.work` is that weight and `plan.backOff` the usual weight after it (needs 2 sessions with as many back-off sets as top sets). Straight-set history returns null and everything below reads as in v0.55. `readTopSet()` reads one session, `backOffSets()` ignores lighter sets before the top set (warm-ups).
  - `upReady()` also takes a session on its top sets alone when back-off sets follow them: all at the top of the range, or any one when there are at least as many back-off sets. `plan.up.topSet` picks the wording.
  - `stallDeload()` counts total reps at the top weight for these lifters, so a second set there is a gain.
  - `coachAfterSecondSet()` offers the `backOff` weight in place of one step lighter (v0.66.2; until then it was checked after every set).
  - An accepted new weight is saved on the logged move as `coached: { kind: 'up' | 'deload' | 'back' | 'fewer', w }` (lb, signed; `back` since v0.68.1). A hit step up opens there next time; a rebuild restarts the 3-session window.
1. Last time ran another rep range (`target` on the log, or the best set's reps far outside it on old logs): Epley from last time's working weight, rounded down to a loadable weight (`loadFloor()`), reps at the bottom. Nothing offered that session.
2. Otherwise: the working weight exactly as typed, reps from last time's first set at it (inside today's range). "Beat it".
3. Suggest up (`upReady()`, ACSM 2009 2-for-2): the move's last 2 sessions anywhere, in range, at this working weight, each with at least today's set count, every set at the top. `plan.up` = one loadable step (`loadUp()`), reps at the bottom. Held on the first time back (v0.69.3): no step up and no nudge when `WELCOME_DAYS` or more went by without any workout since the move's newest session, so one session at the old weight comes first. Known limit: someone whose workouts are always 10 days or more apart is never asked.
4. Suggest a rebuild (`stallDeload()`, v0.66.2; v0.69.3: only when a set of the last session is under the range): the last 3 sessions at the same working weight, range and rest preset (`lastThree()`), with fewer reps from one to the next, twice. Reps are counted over the sets all three have, so a cut-short workout is not a drop. `plan.deload` = nearest loadable to 90% (`loadNearest()`), else `loadDown()`, with `totals` and `sets` for the pop-up. Not for bodyweight moves.
   When that is more than `PROGRESSION.bigDrop` (15%) lighter, the offer is the same weight for fewer reps (v0.69.3): `plan.deload.next` holds the weight it passed over and `reps` the aim, which is the shortest set of the last session, never under 70% of the bottom of the range (`PROGRESSION.fewer`). Taken, it is logged as `coached.kind: 'fewer'`: the next session opens on those reps, and `lastThree()` starts its count there.
   Else a nudge up (`steadyNudge()`, v0.66.2): the same three sessions with every set in range, no gain over the three and the last no worse than the one before. `plan.steady` = `aim` (one more than set 1 got, or the top on every set) and `to` (`loadUp()`). A rep taken is kept as `coach.kind: 'reps'`; it and a Stay both hold the nudge back for `PROGRESSION.noSessions` workouts. The weight taken counts as an `up`.
5. Suggest down (`coachAfterSecondSet()`, v0.66.2): once, right after working set 2, when both working sets were `EASE_SHORT` (2) or more reps under the bottom of the range at the planned weight. Lighter warm-ups (`warmUpLighter()`) don't count; heavier and missed gets nothing. Offers the usual back-off weight, else one loadable step lighter; the bottom of the range when the plan is above it; one less set, only while a set is still left after that; or keep.
6. After an easy day (`backAfterEasy()`, v0.68.1, Jonny Dec 27): "Last time was lighter. Back to 185 lb?" before set 1. `plan.back` = `{ to, reps, hi }`, the weight and reps set 1 would have opened on had the easy session not been logged (so a top-set lifter gets the top set). Easy: even its heaviest set was 10% (`PROGRESSION.easy`) and a loadable step under the session before it at the same rep range, on any day; on dips and pull-ups the 10% is of body weight plus added weight. Set 1 itself still opens on last time's weight. Quiet after an accepted rebuild, when the heavier session missed the bottom of the range (that is a step back, not an easy day), when the last two sessions were each lighter (an accepted rebuild doesn't count as one), when the reps changed on the same workout day since (a new goal), after `WELCOME_DAYS` without any workout since the heavier session (`awaySince()`), when the two sessions are more than `easyDays` (28) apart, and whenever rules 3 or 4 have something to offer. Known limit: a small move done twice in a light week stays quiet, because two lighter sessions in a row read as a choice.
- Gone in v0.55: the time-off cut (-10% at 14 days, -20% at 28), the automatic +5 after one top session, the automatic stall deload.
- Loadable (`loadGrid()`): a barbell (`MOVES[id].equip` has `barbell`, free mode, not paired) is the bar (45 lb / 20 kg, `PLATE_SETS`) plus pairs of `smallestPlate()` (Settings `smallestPlate: { lb, kg }`, choices `SMALL_PLATES`, default 5 lb / 2.5 kg). Everything else (dumbbells, machines, cables, an EZ bar with no weight saved, v0.72) moves 5 lb / 2.5 kg, and so does a barbell move now under the bar's own weight (v0.69.3: `loadGrid(ex, v)` takes the weight it is on). The plate calculator offers plates from the smallest plate up (2.5 lb only when picked).
- Dips and pull-ups (`isAddedMove()`: bodyweight moves starting on BW+): the same rules on the signed added weight (`signedLoadOf()`, assist negative, `signedUp()` / `signedDown()`), no rebuild, no lighter below body weight. At body weight, the step up is one more rep, except on a power day with a range topping out at `bwAddMaxReps` (8) or under, where it is the first 5 lb (2.5 kg) of added weight (Jonny, Dec 19). Other bodyweight moves get reps only.
- Choices live on the move's entry in the active log: `coach` (`{ kind, take, w, reps, hi, bwReps }`), `coachDown` (`{ choice, take, w, reps }`), `fewerSets` (lowers `slotCount()`). Each pop-up shows once per move per workout. `saveWorkoutToStorage()` drops all three, with `moreSets`; since v0.60 an accepted new weight stays as `coached` (above).
- Wording: every pop-up and welcome word is in `js/coach-text.js` (`COACH_TEXT`), approved by Jonny Dec 19 from the mockup (project file `forge/coaching-copy.md`). The strength-day dip/pull-up wording follows that copy; Jonny approved the rule, not yet those exact words.
- Welcome back (`maybeShowWelcome()`): on app open, after What's new and never with the quiz, when `WELCOME_DAYS` (10) or more have passed since the last logged workout (rest marks don't count). Once per gap: `forge_welcomedFor` holds that workout's time. Also on returning to a backgrounded app.
- Last time card (`getPreviousExerciseData()`, backlog 17): the working weight, sets x reps at it only, and lighter sets after the first working set as a drop line (`+ drop: 10 × 12`, or `+ 2 drops`).

Small lifts (v0.53): `MOVES[id].small` is `isolation` (curls, raises, flyes, tricep work, face pulls, straight-arm pulldown, cable kickback) or `dumbbell` (dumbbell presses and rows, chest-supported row). `smallLiftReps()` in `programs.js` sets their range from `SMALL_LIFT_REPS` (12-15 and 8-12) on every program and goal, over goal and slot reps alike, and on library copies in `applyProgram()`. Kept as written: ranges starting at 15 or more (wrist curls 15-20) and anything that isn't reps. Left out on purpose: leg curls and leg extensions (heavy machine stacks, where 5 lb is a small jump), calves, hip abduction and adduction, shrugs, neck work, kettlebell moves, lunges and split squats.

A workout in progress across an update that changed its day (v0.53): the active log is positional, so `activeExercises()` checks the log's ids against the plan and, if they differ, runs the log's own moves in the log's order.

## Units (v0.45)

Settings has a Units card: Weight lb / kg, Distance mi / km, two separate switches (plenty of people lift in kg and run in miles). Each saves at once.

- **One canonical unit, converted for display.** Weights are stored in lb, cardio distance in the machine's own unit (mi for treadmill, bike, elliptical; m for the rower; floors for the stair stepper), exactly as before v0.45. Records, history, recaps and comparisons all run on those numbers; nothing is ever rewritten by a switch. Storing each entry with its own unit was turned down: every comparison, record and volume sum would need a conversion, and a mixed history could rank wrong.
- Defaults: existing phones keep `settings.weightUnit: 'lbs'` (it always existed, nothing could change it) and have no `distUnit`, which reads as mi. So every current phone stays lb and miles.
- In lb nothing is recomputed: a set shows its stored display text, numbers pass through `shownW()` untouched. The old-vs-new comparison showed every screen identical except Settings.
- In kg: `readSet()` converts every load and rebuilds the label (reps part kept as logged), so the history sheet, chart, trend, recap and deltas all read kg. `showSet(set, ex)` is the one place set text is drawn (set tiles, tracker detail, overview cardio, recap). `prSetDisplay()` converts records. Shown to 0.1 kg.
- Typing: `storedW()` turns a kg entry into lb, unrounded (100 kg stores 220.46226…, reads back 100). The stored display text stays lb, rounded to 0.1 (`lbText()`, "220.5 × 5"), so lb shows it sensibly. Body weight in Settings converts both ways.
- Increments: the ± buttons step 5 lb or 2.5 kg (`wStep()`).
- Plates (`PLATE_SETS`): lb as before (45 35 25 15 10 5, bars 45 / 35 / 10, no 2.5s); kg 25 20 15 10 5 2.5 1.25, bars 20 / 15 / 10. A bar or plates from the other unit reset when the calculator opens. kg plates borrow the lb size classes by rank; the seven-plate row is `.plate-btn-row.kg7`.
- Distance (`distOf()`): miles convert to km for treadmill, bike and elliptical. From v0.46 the rower follows the switch too (Jonny asked for it by name): yards on mi, meters on km. Yards over miles because rows are short pieces (500 m, 2000 m) that read badly as 0.31 mi; meters and yards show as whole numbers (`distNum()`). The stair stepper stays in floors. A km or yard entry is stored in the machine unit unrounded; its stored text reads the machine unit (whole meters for the rower). Default mi means existing phones now see the rower in yards; their stored meters are untouched and the v0.46 card tells them km gives meters back. Carry targets ("40 yd") are prescription text, not tracked distance, and don't convert.
- Mid-exercise switch (v0.46, Jonny's v0.45 check): every tab change runs `captureDraft()`, which keeps what's typed on an open exercise in stored units (lb, machine distance) in `state.inputDraft`. The next render of the same exercise and set takes it once (`takeDraft()`) and shows it in the current units, so 135 lb typed, switched to kg, reads 61.2. Before v0.46 a typed value was wiped by any tab change, in any unit.
- Exact round trip (v0.47): the restored box shows a rounded number, and `state.carried` remembers the exact stored value behind it. `carriedValue(id)` returns that value while the box still holds exactly the shown text; `typedW()` (weight) and `saveCardio()` (distance) use it, so 135 lb, to kg, back, saved, is 135, and saved while on kg it is still 135 lb. Any edit drops it and what was typed counts. `lbText()` also rounds a long fraction to 0.1 on lb, so a carried kg value saved on lb doesn't print 135.1427….
- Tests: `tests/units.spec.js` (an lb phone reads as before; kg and km show converted and storage is byte-identical after switching both ways; a kg set stores lb and reads back exactly, with +2.5 and kg plates; treadmill km stores miles; the rower in yards stores meters; a mid-exercise switch converts the open screen and what was typed).

## Data and records

Every read and write goes through `Store` (the sandbox depends on it). `forge_logs` is the source of truth; the calendar is rebuilt from it on every boot and the rotation is derived from the calendar.

Boot order: `migrateSizeShift()`, then `migrateCompletedDays()`, `applyBwModes()`, `migratePRs()`, `rebuildBwPRs()`, `migratePerHand()`, `refreshCycle()`. The same run after a restore or import.

`migrateSizeShift()` (v0.33): once per phone, moves a saved size down one step (Extended to Normal, Normal to Light) and stamps `settings.sizeShift = 33`. Since v0.34 the default settings carry the stamp, so a new or cleared phone never runs it.

Records: the best set actually done. Weight records rank on one scale (BW-80 < BW-60 < BW+0 < BW+25 < free load), then reps. Bodyweight-only moves rank by reps, holds by seconds. A set with no load (0 lb back extension) never makes a record. The first log of a move records silently.

Records rebuilt from the log (v0.34): `rebuildRecords(ids)` works out each listed move's record again from every logged set plus the session in progress. Runs after a set edit, a deleted workout (calendar), and Clear today's workout. Only the moves touched are rebuilt. A move with no sets left loses its record. An edit that beats the old record still celebrates.

e1RM is off every screen (v0.34). Records still store an e1rm number; nothing shows it.

Recap (v0.35): the finish screen, reached by Complete workout or by End when anything was logged (End with nothing logged goes Home). Built by `recapData(entry)` from `forge_logs` only; nothing new is stored.

- Each move is compared with its last session at the same reps (v0.70.1), on the same day id, or on any day if this day never had it. With none at those reps the row says "first at 5 reps" and stays out of the score. Power days compare the top set; every other day (hypertrophy, calisthenics, Back & Core, kettlebell) compares volume. Both go through `histDelta()`.
- PRs are `exerciseHistory()`'s `isPR`, so a first log never counts and a 0 lb load set never counts. The count is moves, not sets.
- Ended early = any planned move with no sets: title "Logged", moves shown done / planned, a Not done list.
- Load moved shows on non-power days only (Jonny's call), with the % change over the same moves as last time. It counts both hands on paired moves and bodyweight minus assist on BW± moves.
- Time compares with the last session of the same day id, only when not ended early.
- Calendar: day sheet rows backed by a log get a Recap › link (`openRecap(uid)`); manual marks and rest days don't. It opens in the info panel with Back to the day, no Next up, no Done.

Per-hand dumbbells (v0.28): paired moves store one dumbbell's weight and show 2×45 × 10. Forge-Uncle's `config.js` (retired) listed the nine ids its old totals were halved for. Main has no such list, and must never set the switch to true: it would halve any move flagged later.

Google Sheets: gone from the code since v0.61.9 (unused since v0.34). Lines for it still in a copy's `config.js` do nothing. The spreadsheet itself keeps its history. Jonny to do: archive the Apps Script deployment (Extensions > Apps Script > Deploy > Manage deployments > Archive); the old address is still in git history.

Backups: Settings → Back up data opens the share menu with a .txt (Android won't share .json); Restore from backup reads .txt or .json. The Home nudge shows for everyone: 7 days after the first workout with no backup, then every 14 days.

Erase everything and start over (Clear all data until v0.67): removes only `forge_*` keys, then marks the current release as seen, so a cleared phone set up from scratch gets no What's new card.

What's new card: a phone shows one card listing every release newer than its `seenRelease`, newest first, up to `RELEASE_SHOW_MAX = 5` (v0.37; was 3), plus the v0.65 one that asks for a view, however far back it is (v0.67.1). One Got it stamps the newest. A sixth missed release drops silently. A phone with no data stamps silently and shows nothing. The card scrolls inside itself; Got it sits at the bottom.

## State shape (localStorage, forge_ prefix)

```
logs           { [dayId]: [ { dayId, slotId, size, date, exercises: [ { id, name, sets, completed, added?, skipped? (v0.61.3), swap?: { slot, from, sets? }, cut?, asked? (v0.70) } ], completedAt, durationMin, extras? (until v0.65, read by nothing) } ] }
prs            { [id]: { name, mode: 'weight', weight, entered, weightMode, reps, e1rm, date, prVersion: 3, perHand? }
                     | { name, mode: 'reps', bestReps, date, prVersion: 3 }
                     | { name, mode: 'time', bestTime, isTime, date, prVersion: 2 } }
               push-ups and other plain body weight moves may also carry other: the record of the other kind, weight or reps (v0.61.3)
settings       { bodyWeight? (lb; absent = not set, v0.67.1), bwSet? (typed by the lifter, v0.57), age?, weightUnit ('lbs' | 'kg', v0.45 switchable), distUnit? ('mi' | 'km', v0.45), workoutSize, sizeShift, bwModes, restVolume, restVibrate, program: { id, goal?, days?, experience? }, figure?, view? ('classic' | 'ez', v0.65; none = classic) }   (program, figure v0.43)
completedDays  [ { date, type, dayId, size, completedAt, slotId, manual? } ]   rebuilt every boot
activeWorkout  { dayId, workoutPhase, currentExerciseIndex, currentSetIndex, activeWorkoutLog (away: [[from, to]] = hours left open, v0.61.3), workoutStartTime, saved (when this version was written, v0.69.3) } | null   cleared on the recap screen (v0.34). Until v0.65 also skippedExercises (positions)
endedWorkout   the start time of the last workout finished, ended or thrown away, so another open copy lets go of it (v0.69.3). Not in backups
preRestore     what was on the phone before the last restore, for Undo; gone once a workout is finished (v0.69.3). unfinished: true after a restore that broke halfway
dayOrder       { [dayId]: [slot key] }   the lifter's own order for a workout (v0.66). Only days that differ from the program
swaps          { [dayId]: { [slot key]: { id, from } } }   moves swapped from now on (v0.70). from = the program's move there; id null = taken off the plan. In backups
activities     { done: [ { id, on: 'YYYY-MM-DD', at (ms, last saved), src ('hand'), kind, name?, secs?, dist? (m), up? (m), effort? (1 to 3), note? } ], own: [ { id, at, name, has: ['time' | 'dist' | 'up' | 'effort' | 'note'] } ] }   (v0.71) kind = a key of ACT_KINDS or an id in own. In backups
todaySwaps     { date, days: { [dayId]: { [slot key]: { id, from } } } }   Just today from Home, for that date only (v0.70). Not in backups
ownMoves       { [own-id]: { id, name, way, cat, load, each, big, sets, lo, hi, far (METERS), long, boxes, video, days: [dayId], off? } }   moves the lifter added; days = the workouts each comes up in every time; off = removed, its history kept. In backups
tour           'seen' once "show you around?" was answered or the tour was left (v0.73). Not in backups
lastBackup     ISO time of the last share or download
seenRelease    "v0.43"   (v0.38.1, v0.38.2 and v0.42 had no card)
```

Set: `{ weight, entered, reps, repsDisplay, display, timestamp, perHand? }`. `weight` is total load on BW± moves and one hand on paired moves. Timed moves keep seconds in `reps`. Cardio sets: `{ weight: 0, reps: 0, display, cardio: { min, dist, level } }`.

A log keeps every planned move, empty ones included (`sets: []`); the recap's Not done list depends on it.

While a session runs, a move's entry may carry `moreSets` (extra slots from Add a set, v0.39). It is stripped on save, so `forge_logs` never has it.

A slot's key (v0.66) is its move's id, or `id#2` for a second copy of a move on the same day, counted over the whole day at every size. While a session runs, each entry of the log has its `key`, `added` and `skipped` on itself, and the order of `exercises` is the order of the list: nothing is matched by position any more. `key` is stripped on save; `skipped` is kept only on a move with no sets.

A bonus workout (Back & Core, Kettlebell) is saved with `slotId: null`, so the rotation doesn't move.

In memory only: `state.recapEntry` holds the log entry just saved, for the recap; cleared by `resetWorkoutState()`. `state.plateCalc = { bar, plates, target }`, reset on reload.

Sandbox: a copy of every `forge_*` key in sessionStorage `forge_sandbox`.

Two doors into the sandbox: five fast taps on the header logo (asks first), or opening `index.html?sandbox` (v0.46.1, no confirm). The second is what the home screen shortcut in `manifest.json` opens: long-press the FORGE icon, Sandbox. `Sandbox.fromLink()` runs at boot inside `Sandbox.load()`, before anything reads storage, so it copies straight from localStorage (a live workout included) with no reload, then strips `?sandbox` from the address. Already in the sandbox, the link keeps the copy. `programs.js` reads settings before `app.js` runs, so on a link launch it reads the real settings, which are the same as the copy.

## Design

Two views since v0.65: Classic View ("Machined", below) and EZ View. The rules for both are in `claude/STYLE_RULES.md`; it wins over this section.

"Machined": background #0E0F11, surfaces #121417 / #16181B / #1D2025, rules #23262B / #2B2F35, 2px corners. Day colours amber #F5A524 power, cyan #22C3E6 hypertrophy, green #4ADE80 calisthenics, violet #A78BFA Back & Core, rose #F472B6 kettlebell (v0.37), grey #8A9099 rest. Colour only where something is happening. Trend colours: green up, red #F87171 down, grey level.

Tone names. `toneOf()` gives the short name (pwr, hyp, cal, core, kb, rest; used by `.cal-code` and `.sheet-add`); `toneClass()` gives the long one (power, hypertrophy, calisthenics, core, kettlebell; sets `--acc`). A new day colour needs both, the four `classList.remove` lists, `HIST_TONE`, the calendar legend, the Key sheet, and the gallery's TONE / LABEL and CSS.

Fonts: Barlow Condensed (display), Barlow (body), JetBrains Mono (numbers, labels), all from `fonts/` since v0.34.

Icons (v0.34): `<i class="ti ti-NAME">` as before. `css/icons.css` draws each as a mask filled with the text colour, so size and colour follow the surrounding text like the old icon font. To add one, copy its SVG from tabler.io/icons (outline) into a new `.ti-NAME { --ti: url("data:image/svg+xml,...") }` line. Dynamic names in use: square, square-check, player-play, player-stop, check, plus.

Logo: split square, amber over cyan, black cross-peen hammer on the seam; no hammer at 32 px and below.

Recap mockup: Design canvas "FORGE post-workout recap mockup" (two screens). The shipped screen differs: the date sits in the subtitle on calendar recaps only, the arrows say "vol" on volume days, Load moved is off on power days.

Figure gallery artifacts: "FORGE Kettlebell Figures" (v0.37, the last full gallery), "FORGE Camera Angles" (v0.30), "FORGE Figure Pilot" (v0.20). v0.38's two figures were reviewed as a contact sheet in chat (publishing the gallery was refused in that session). v0.38.1's wrist curl was reviewed as an in-app screenshot at 360 wide.

## Pending

Open work lives in GitHub Issues: https://github.com/lumen-drogulus/Forge/issues (moved there December 16, #2 to #22).

Labels: `high`, `medium`, `low` for priority; `jonny` for things only Jonny can do; `idea` for things offered but not approved. Add new work as an issue, not here. Close the issue in the pull request that fixes it ("Closes #N" in the description).

What was finished stays below, as a record.

### Closed on December 16 (v0.46.1)

Home screen shortcut into the sandbox (Jonny's ask): a Sandbox app shortcut (long-press the icon, or drag it to the home screen) opens straight into the sandbox with no confirm. No What's new card. A phone picks up the new shortcut only when Chrome refreshes the installed app (can take a day); removing and re-adding the app forces it.

### Closed on December 16

Field checks for v0.32 to v0.41 verified by Jonny: everything shipped works, the small-phone layout is fine, the cardio labels are good (Treadmill Incline %, Stair Stepper Floors). The gym checks are settled too: figures against the real machines (hack squat, T-bar row, leg press calf raise, kettlebell, cable lateral raise, tibialis raise, hip thrust), muscle group tags, Extended getting finished, forearm moves and pulls.

### Closed on December 15 (v0.41)

Add exercise short on common gym moves: 20 added with figures and 8 second angles, plus the rowing machine. The cardio question ("the one where you're skiing") answered: Elliptical.

### Closed on December 11 (v0.38.2)

Add exercise search results hid under the keyboard once the list got short (Jonny had to press Back to see and tap them): open sheets now sit on top of the keyboard; the search box stays put while the list scrolls.

### Closed on December 7 (v0.38.1)

Wrist curl figure read as a dumbbell (side camera put the bar end-on): turned to 3/4 front with the bar across both hands; tip names the barbell. Also answers the v0.33 question "wrist curl with a bar or dumbbells": a bar.

### Closed on November 20 (v0.38)

Neck work off every pre-made day with a replacement in each slot (push days push-only); neck moves kept in Add exercise through the new library; Cable Lateral Raise and Tibialis Raise with figures.

### Closed on November 20 (v0.37)

Kettlebell Full Body day with eight new moves and figures; Plates hidden on kettlebell moves; What's new shows up to five missed releases.

### Closed on November 20 (v0.36)

Plate calculator opens loaded for the suggested weight; reps reset to the target after every set.

### Closed on November 20 (v0.35.1)

Recent Workouts rows on the Tracker crushed and overlapping (broken on every copy since v0.29).

### Closed on November 19 (v0.35)

Post-workout recap; End reaching the finish screen; reopening a recap from the calendar.

## Known quirks

Sizes mean different lengths on different days: cycle days ~60 / 85 / 105, alternates ~30 / 55 / 80 (KB 35 / 60 / 80). Intended.

Size locks at start. Workarounds: skip and End, or add missing moves with Add exercise. Picking a size on the start sheet also saves it as the default.

A workout in progress at the old Light on a cycle day when a phone took v0.33 was not remapped. Nobody runs Light; moot now.

A workout in progress when a phone takes v0.38 keeps its neck move (the log holds the plan it started with). Finish it or End; the next one is the new list.

Records rebuild only the moves touched. Other records keep whatever they were.

On a move that starts on plain BW (push-ups, bench dips), saving at 0 logs plain BW and saving with a sign logs BW+ or BW−; the move's mode follows, so its record switches between a reps record and a weight record, as the old toggle did. Moves that start on BW+ (dips, pull-ups) log BW+0 at 0, so they stay weight records.

e1RM on records is still stored and still moves with bodyweight on BW− moves. Hidden.

Recap:

- Power-day arrows follow the top set, so a heavier set for fewer reps reads up and a lighter set for more reps reads down. Volume days are the reverse case: more weight for far fewer reps can read down.
- A move's first log shows "first log" with no arrow; a phone with no history shows no scoreboard and 0 PRs.
- Load moved on BW± moves includes bodyweight, so it drifts with body weight (same as the history sheet).
- Calendar recaps tag a PR that was a record at the time, even if beaten since.
- The recap's "Next up" reads the rotation after the save, so a bonus workout (Back & Core, Kettlebell) shows the same next day as before it.
- Done sits at the bottom of the list; on Extended it needs a scroll.

Bonus day on the calendar: after a Back & Core or Kettlebell session, today shows the bonus code and the projection carries on from today's scheduled slot (tomorrow shows the slot after it). Same since Back & Core became a bonus.

Kettlebell exercise header reads "Kettlebell Full Body · Kettlebell" (name, then label), like "Back & Core · Posterior & Core".

Swings history is shared between Legs A (3 × 15 primer) and the KB day (4 × 15 main work); the recap compares with the last session on the same day first, so the primer doesn't drag the KB-day arrow.

Toggle memory is per id. The same move under two ids (weighted-dips-a vs bench-dip) is picked separately.

Two workouts on one day both show; three or more show the first plus "+n". A manual rest mark sits at noon.

Partial workouts ended early show on the calendar.

The rest timer does not survive a tab kill, or entering or leaving the sandbox. The plate calculator resets on reload.

Rest countdown: the buzz only fires with the screen on and goes out 3.6 s before the end. Volume 0 with vibration off means a silent rest end.

Splash is silent (no sound before the first tap) and was tuned on Jonny's phone; another phone may show a small jump at the handoff.

Changing the app icon needs a new filename in `manifest.json`. Chrome 144 and later on Android can then offer the new icon to an installed app; otherwise, and on iPhone, it takes a remove-and-add. Removing FORGE from an iPhone's home screen can take its data with it: back up first.

Plates is hidden on bodyweight moves since v0.49 (it showed on BW± moves before). On paired moves its total is one dumbbell. Since v0.36 it auto-loads those numbers too (an added 25 on a 45 lb bar reads "lighter than the bar"). With no 2.5s, a +5 on a 45 lb bar often lands on a weight it can't make; the no-match line says so. It also shows on the cable lateral raise (a stack, not plates).

Reps reset only to the bottom of a range (8 on "8-10"), never to what was done last session.

Added moves last one session, don't change the calendar code, and can't be added twice.

Keyboard lift (v0.38.2): the sheet jumps up with the keyboard rather than sliding (no transition on bottom). With the keyboard up a sheet is at most 82% of what's left above the keys, so a long list is a short scroll. Tested only with a simulated keyboard in headless Chrome.

Cardio is one entry per machine per session, minutes typed, a level of 0 left off the line.

Last time reads the most recent session of the move on any day when today's day doesn't have it.

Figures: the left side works on one-sided moves; holds run fast-forwarded; the angle pick resets when the app closes; the 2D figures' second views are separate 3D drawings; reverse curl can't draw palms down; hip thrust is a generic machine. The cable lateral raise works the left arm with the stack on the body's right. The wrist curl (v0.38.1) is the only figure with no floor line; it sits on a shadow, because from 30° up a floor line read as a wall seam.

Kettlebell figures: one bell, always in the left hand. The get-up skips the back-shin windshield wiper and keeps the head facing forward; one loop is about 14 s. The windmill's free hand reaches mid-shin. The clean's hip snap is the fastest motion of any figure but the explosive push-up.

Warm-up figures: "Wrist circles and rocks" shows only the rocks; "Knee hugs and ankle rolls" only the hugs.

v0.41 figures: the planks are static poses with a live timer (the Brace phase only ramps the muscle colour). The front squat's elbows sit about level at the top and drop a little with the torso lean at the bottom. The hack squat and leg press calf raise draw simplified machines. The single-arm DB row reuses the warm-up figure.

History sheet: BW− volume drops as bodyweight drops; 0 lb sets count as zero load.

Sandbox: survives a reload but not a full close; the hazard tape is the only reliable sign.

A shared copy can't tell who holds the phone. One phone, one person. To re-sync two phones after a missed session, the one behind adds the missed workout on the calendar.

Old-fork data under the shared origin shows odd records and an instant backup nudge until Clear all data.

## Function list changes since the archive

The archive's function reference (`FORGE_LOG.md` Part 1) still holds, with these changes:

### v0.34

Added: `recBetter(a, b)`, `recordOfSet(set, ex, mode)`, `rebuildRecords(ids)` (records from the log); `repsText(r)` ("10-12 reps", "12-15 reps each").

Removed: `renderCycleBar()`, `closeDaySheet()`, the image fallback in `showInfo()`, the `estimatedMinutes` fallback in `minutesFor()`.

Changed: `persistWorkoutState()` clears the active workout once the phase is complete; `finishExercise()`, `skipExercise()` and `warmupDone()` set `currentSetIndex` from the sets already logged; `logRestToday()` adds at most one rest per day; `clearData()` removes only `forge_*` keys and stamps `seenRelease`; `updateSet()`, `clearDayEntry()` and `clearToday()` call `rebuildRecords()`; `state.sheetsUrl` comes from `config.js` only.

### v0.35

Added: `recapData(entry)` (the numbers), `recapHtml(entry, past)` (the screen; past = opened from the calendar), `logForEntry(c)` (calendar entry to its log, or null), `openRecap(uid)` (exported on FORGE).

Changed: `renderComplete(el)` renders `recapHtml(state.recapEntry, false)`; `completeWorkout()` stops the rest timer and stopwatch; `endWorkout()` calls `completeWorkout()` when anything was logged; `saveWorkoutToStorage()` sets `state.recapEntry`; `resetWorkoutState()` clears it; `openDaySheet()` rows backed by a log are a Recap button; `histDelta()` says "1 rep".

CSS: the `.complete-screen` / `.complete-*` rules were replaced by `.recap` / `.rc-*`; `.complete-btn`, `.cs-v` and `.cs-l` are kept. New `.sheet-recap`, `.sheet-recap-go`, `.rc-back`.

### v0.35.1

CSS: the exercise history sheet's row rule is now `.hist-list .hist-row` (was bare `.hist-row`, which also styled the Tracker's Recent Workouts rows). Two classes share the name `hist-row`: Recent Workouts (`renderHistory`, flex, two lines) and the history sheet's session list (grid, 44px).

### v0.36

Added: `solvePlates()` (fills `state.plateCalc.plates` for target on the current bar, greedy heaviest first), `plateMissNote(pc, total, unit)` (the no-match line, or '').

Changed: `openPlateCalc()` reads `#weight-input` into `state.plateCalc.target` and solves; `plateBar()` re-solves while a target is set; `plateAdd()`, `plateRemoveAt()` and `plateClear()` drop the target; `renderPlateCalc()` swaps the hint for the no-match line. `renderExercise()` sets the reps box from `getDefaultReps()` on every new set, carrying the last count only when `ex.reps` has no digit.

CSS: new `.plate-hint.plate-miss` (accent colour).

### v0.37

Changed: `COLOR_TONE` gains `rose: 'kb'`; `toneOf()` maps type kettlebell to kb; `toneClass()` maps kb to kettlebell; the four tone `classList.remove` lists include kettlebell; `HIST_TONE` gains kettlebell; `renderExercise()` hides Plates when `ex.kb`; `RELEASE_SHOW_MAX` 3 → 5. Calendar legend, Key sheet and picker note text updated.

CSS: `--rose`, `--rose-glow`, `.kettlebell`, `.cal-code.kb`, `.sheet-add.kb`.

Figures: `src/moves_97_kettlebell.js` with shared helpers `kbAt`, `kbItem`, `rackGrip`, `RACK_DIR`. New test tools `jtrace.js` (a joint per frame), `jdist.js` (distance between two joints), `spread.js` (how far a planted joint wanders in a time window).

### v0.38

Added: `allMoveDefs()` (every day's exercise objects, then the library). In `data.js`: `expandMoves(list)` and `FORGE_DATA.library`.

Changed: `exDef()`, `PAIRED_IDS`, `migratePRs()`, `applyBwModes()` and `renderPRs()` read `allMoveDefs()` instead of looping over `FORGE_DATA.workouts`; `addCatalog()` ends with a "More moves" group from the library.

Figures: `src/moves_98_v038.js` (cable-lateral-raise, tibialis-raise); the shins muscle in `src/_engine_3d.js` (front of the shin, side-on only).

### v0.38.1

No app code changed. `data.js`: the wrist curl tip only.

Figures: `src/moves_99_v039.js` holds wrist-curl, now a hand-built 3D figure (camera `camera3(30, 150, FLOOR_C, -30)`, frame from `autoFrame`), and a new helper `discZ(cam, c, r, th, cls)` (a round plate in the x-y plane, any camera). Its old `sideMove` block is gone from `src/moves_93_size_shift.js`. Being last in the build, wrist-curl is now the last entry in `FIGS`.

### v0.38.2

Added: `trackKeyboard()` (sets `--kb` from visualViewport), called at the end of `setupNavigation()`.

CSS: `.info-panel.open` gains `bottom: var(--kb, 0px)` and a max-height that subtracts it; `.add-search` is sticky with a panel-coloured shadow.

### v0.39

Added: `slotCount(ex, log)` and `MAX_SET_TILES` (above `renderExercise`), `addSet()`, `cancelExtraSet()`; both on FORGE.

Changed: `renderExercise()` takes `numSets` from `slotCount()`, draws only the latest `MAX_SET_TILES` tiles, shows Add a set on the Next exercise screen and Cancel extra set while an extra slot is open and empty; `saveSet()` starts the rest timer while `currentSetIndex < slotCount()`; `saveWorkoutToStorage()` strips `moreSets` from the saved entries; `RELEASES` gains v0.39.

CSS: `.add-set-btn` (full width, 10 px top margin; on a `.skip-btn`).

### v0.40

Added (in `app.js`, in place of the old `openAddSheet()` / `filterAdd()` block): `CAT_LABELS`, `LIBRARY_DAY`, `addFilter`, `catsOf(ex)`, `allAddMoves()`, `addDays()`, `addEsc()`, `addRowHtml(ex, inPlan)`, `renderAddList()`, `setAddFilter()` (on FORGE). `data.js`: `cats` on every `MOVES` entry.

Changed: `openAddSheet()` builds the header (search, two dropdowns), an empty list and the empty note, then calls `renderAddList()`; `filterAdd(q)` stores the text and redraws. `RELEASES` gains v0.40.

CSS: `.add-head` (the sticky header, replacing the sticky `.add-search`), `.add-filters`, `.add-select`.

### v0.51

Added: `APP_VERSION`. Changed: `renderSettings()` (Advanced section, version line), `renderBackupStatus()` (what a backup holds), `importData()` (keeps this phone's body weight and units when a backup has none). CSS: `.settings-advanced`, `.app-version`.

### v0.50

Removed: `mountFigure()` (the rebuilt figures print the move id alone). Figures: `figures.js`, `moves.js`, `figures.css` rebuilt from `claude/figures-src/` with the round 3 patch (engine helpers in `LIB` grew from 83 to 119 names).

### v0.49

Added: `isBwBase(ex)`, `isBwMove(ex)`, `bwZeroMode(ex)`, `bwStartOf(set)`, `bwTexts(b, shown)`, `bwRefresh(flash)`, `bwTyped()`, `bwPickSign(sign)` (both on FORGE), `bwCommit(ex)`. Removed: `setBWMode()` and the `.bw-toggle` (`.bw-btn` stays for the plate bar picker). Changed: `applyBwModes()` sets `baseMode` and drops Free picks on bodyweight moves; `adjWeight()` steps through zero on them; `saveSet()` and `updateSet()` call `bwCommit()` first; `captureDraft()` keeps `state.bw`. CSS: `.bw-readout`, `.bw-sign`, `.bw-sign-btn`.

### v0.73 (the tour)

Backlog 26b, 31, 68, 155c. The section THE TOUR in `js/app.js`; its words are `COACH_TEXT.tour`.

- **It runs in the sandbox.** `startTour()` loads `js/sample.json`, slides its dates so the last workout was yesterday (`slideSample()`), puts it in `forge_sandbox` and opens FORGE again. So nothing of it can reach the phone's own keys; the tests compare them before and after. Only `tour` is written on the phone.
- **`sample`** in the copy is `{ own, at, picked }` and tells it from a plain sandbox (`inSample()`): own = there is a plan to go back to, at = the beat the tour is on (a reload picks it up; null once it is over), picked = the look was offered.
- **sessionStorage:** `forge_tour_back` keeps a plain sandbox that was open before, so Start as a new user shows the whole first run and ends in that sandbox. `forge_tour_after` tells the next open it comes from the tour, with the look picked; `backFromTour()` reads it once. Setup then starts after its view step.
- **No second logo.** The line in `index.html` that paints light mode also sets `data-quiet` on the way in and out of the sample, and `init()` skips the strike.
- **The strip.** `BEATS` is the whole tour: stop, line, what glows, when it is done. `watchTour()` looks at the screen five times a second, so no other code knows about the tour and a sheet closed by a swipe or Back counts too. `tourTo()` puts the app where a beat starts, whatever was tapped before. Next after wandering off comes back to the same stop.
- **Add a set** only shows after the last planned set, so `fillSets()` puts the others in, also after a Next. No record is claimed for those. Stop 5 is on the next move for the same reason.
- **Places kept** for different reps per side (161) and "My gym doesn't have this" (122): the comment above `BEATS`. Add the line in the release that ships each one.
- **After any release that changes coaching:** `tests/v073.spec.js` fails if the sample no longer offers 145. The sample is then typed again with build.js and next.js (project files, forge/mockups/try-it).
- In the sample there is no back up, restore, Start over or feedback email, and a workout left open never asks.
- `?try` on the address asks the question on any phone, for a link in a post.
- **Draft PR #84 (store app storage):** `tour` joins its list of saved keys. The sample has to stay out of the native store, like the sandbox.
- Tests: `tests/v073.spec.js`. Every other file says No to the question by itself (`tests/no-splash.js`, `tourAsks`).

### v0.72.1 (an icon for each activity)

Jonny, January 1: "What about different calendar logos for the different activities?" Every activity was the same walking figure.

- `ACT_KINDS[kind].icon`: hike mountain, walk footprints, run a sprinter with speed lines, bike, swim, yoga someone sitting cross-legged (`.ti-sitting`, drawn for FORGE), sport a jersey. One they typed is a star. `ACT_ICONS` gives basketball, tennis, soccer, football, pickleball (and table tennis) and golf their own, by the name typed, under Sport or Something else. Volleyball and baseball share the jersey: at 15 px they look like a basketball.
- `actIcon(a)` picks it, `actMarkOf(icon, label)` draws it. On the calendar its label is the activity's name; `actMark(a)`, for rows that show the name beside it, says Activity. Week, month, day sheet, picker, key and Tracker list all use them. `.ti-walk` is gone.
- `actMarks(list, worked)`: two marks at most in a day. The same icon twice is one mark. Three or more: the first and "+2"; beside a workout, the check and "+2". The number counts activities, not icons ("9+" past nine).
- Key: a row for each kind, two to a line, and what +2 means.
- Saved data didn't change: the icon is worked out from `kind` and `name`.
- Tests: `tests/v0721.spec.js`.

### v0.72 (round plates in the plate calculator, and your EZ bar)

Backlog 144, the look Jonny locked in on December 28 ("Lock it in") and asked for next on January 1 ("Yes, plates next").

- **Drawing:** `plateArt(plates, bar, all)` returns one SVG, the same in both views. The rules are in STYLE_RULES.md, the four looks' colors are `--pa-*` in `css/styles.css` and `css/ez.css`.
- **Long stacks:** plates get thinner until a 15 px number just fits. Past sixteen 45s a side, a run shares one number.
- **Taps:** `.pa-hit` is the outline of each run of plates, in the order they lie, so the face of a 45 around a smaller plate is still the 45. `.pa-near` is the strip above and below, for thumbs.
- **Every tap draws the sheet again:** `slidePlates()` slides the drawing from where it is at that moment (`platesAt()`), not with Reduce Motion. `plateFocus()` keeps a keyboard or screen reader on its button.
- **Gone:** the `.plate-viz*` styles and the `cls` lists in `PLATE_SETS`.
- Reviewed by Gemini: two of eight points were real (the tap area above, the focus), two small ones were taken too.
- Tests: `tests/plates.spec.js`.

The EZ bar, added to the same release on January 1 (backlog 144 and 163, his words in the backlog). The calculator had a fixed list of bar weights and no EZ bar on it, so people took the closest number and logged a wrong one.

- **Row:** 45, 35, EZ bar, 10, No bar (kilos 20, 15, EZ bar, 10, No bar). `'ez'` in `PLATE_SETS[unit].bars` is the button. 10 is a loadable dumbbell's handle. `light` (35 or 15) is left out of the row while the saved EZ bar weighs the same; if it was the bar in use, the EZ bar is, with the same plates. Clear is in the title line (`#plate-clear`).
- **Saved as** `settings.ezBar = { w: 21, unit: 'lb' }`, as typed, one decimal, 5 to 60 lb or 2.5 to 27 kg (`EZ_LIMITS`). `ezBar()` gives it in the shown unit, worked out from the typed one each time, or null. Saving the number already shown writes nothing. It is in the backup (settings), the restore list, undo and erase.
- **The sheet:** `openEzBar(fromPlates)`, `saveEzBar()`, words in `COACH_TEXT.ez`, picture `ezBarArt()`. Nothing is filled in the first time. The range in its text has a source (see `js/coach-text.js`). Also opened by Change under the row and by Settings, Units and plates.
- **A sheet over a sheet:** `showOver()` gives the second one its own history entry; `popstate` brings the first back through `backUnder()`. Use it for any sheet opened from another that has to come back.
- **Which bar is on:** `state.plateCalc.ez` and `.move`. A move with `ez-bar` in `equip` opens on the EZ bar once it has a weight, a bar picked by hand stays for that move, and the next move starts without the EZ bar.
- **Loads:** `sideLoads(want)` gives the plates at or under a side's load and the next load over it (`exactPlates()` is gone). `loadGrid()` steps an EZ bar move from the saved bar, only when the weight it is on can be made with that bar. Fixed-weight EZ bars and preacher machines keep 5 lb (2.5 kg).
- Tests: `tests/ezbar.spec.js`.

### v0.71.1 (activities in the Tracker's list)

Jonny, January 1: "Shouldn't the activity show in the tracker too?" v0.71 put activities on the calendar and missed the list under it.

- `renderRecent()` (was `renderRecentWorkouts()`): the 10 newest workouts as before, with activities between them by day. Within a day: the workout, then activities in the order they were added, as in the day sheet. An activity never takes a workout's place. With more than 10 workouts the list ends at the oldest one shown; with fewer, older activities follow, up to 60 in all.
- `histAct(a)`: one row, a tap opens its day (`openDaySheet()`), where Change is.
- `redrawMarks()` draws the list again too (`#history`), and a workout open in it stays open.
- A new kind of record has to be looked for on every screen that lists the past: week, month, day sheet, Tracker list, recap, PRs, move history, backup, erase, privacy.
- Tests: `tests/v0711.spec.js`. One fails if two functions in app.js share a name: JavaScript keeps the last without a word, and this list nearly broke the move history that way.

### v0.71 (activities on the calendar)

Backlog 164. A tap on today or a past day adds a hike, walk, run, bike, swim, yoga or stretching, a sport, or one the lifter types. This replaces the part of the December 17 ruling that said a blank day does nothing; rest days still stay blank.

- **Apart from the training.** Everything is in `forge_activities`, and only the calendar and the Tracker's list read it (`renderWeekStrip()`, `renderCalendar()`, `openDaySheet()`, `renderRecent()`). Never put an activity in `completedDays` or `logs`: both are read by the plan's place, records, weights, recaps, the welcome back and the backup nudge. The tests compare all of those with and without activities, on PH-PPL and a preset.
- **Streaks** (backlog 149) aren't built. Whether an activity keeps one alive is Jonny's call then.
- **Kinds.** `ACT_KINDS` says what each one asks for. A new kind is one line there. Every box is optional, and only what was filled in is saved and shown. Pace on a run is worked out, never saved.
- **Their own.** Typed once, kept in `own` with what it tracks (up to 20), one tap after that. Renaming it renames it on the days too. Off the list, the days keep it: each one carries its name.
- **Units.** Distance and height are saved in meters and shown by the Distance setting: mi and ft, or km and m; a swim is in yd or m. A box nobody touched keeps the exact stored number.
- **Ready for a watch** (Jonny, January 1: "This could be great data to track when we integrate smart watch connections later."). Each line has its own id, a fixed `kind` that isn't the label, seconds and meters, and `src`, 'hand' for now. Fields FORGE doesn't know stay on the line through a change, a backup and a restore. Nothing reads `src` yet.
- **Mark.** `.act-mark`, a walking figure in the text color with no fill (an icon for each kind since v0.72.1). On Home a blank day that can be tapped has a faint plus (`.day-add`); the month has one line under it instead (`.cal-hint`).
- **Reading and writing.** `Store.getActivities()` only hands out whole lines (`cleanActivities()`; ids go into the page, so they are letters, digits, - and _). `saveActivities(change)` reads afresh first, so two open copies add to one list. `redrawMarks()` draws only the calendar that is on screen.
- **Undo last restore** keeps activities saved since the restore (`keepNewActivities()`).
- `sheetGone`: what to say once a sheet has closed. Going back answers No to any question that is up, so a message after `dismissPanel()` has to wait for it.
- **Draft PR #84 (store app storage):** `activities` must join its typed list of saved keys, like `answers` and `swaps`. **Draft PR #95 (own moves):** it adds to the same backup, restore, erase and privacy lines; keep both sides.
- Tests: `tests/v071.spec.js`.

### v0.70.9 (fix release: the logo on the PR screen)

On an Android phone the PR screen came up three times in one workout with its text and sparks and no logo. A brightened screenshot shows nothing of `#pr-mark`: no black tile, no glow. The box had its size, since the sparks and the title sit where it puts them. It could not be made to happen anywhere else, so the cause is a best guess: the mark's own fade in (opacity 0 to 1), the only thing done to that box as a whole.

- `showPRCelebration()`: that fade is gone. The screen's own fade covers it. Don't animate the opacity of a whole `.fx-mark`; animate the pieces in it.
- `css/styles.css`: `.pr-mark` and `.rc-mark` have the still logo (`icon-v4-192.png`, saved with every release) as their background, at 92%. The moving logo's black tile covers it, also through the strike's jolt. It shows only when the moving one isn't drawn.
- The recap's mark never had a fade of its own. It has the still logo behind it too.
- Tests: `tests/v0709.spec.js`.

### v0.70.8 (fix release: the last step of an update)

On an Android phone v0.70.7 was downloaded and saved, but coming back to FORGE stayed on v0.70.5. Run again with the real files of v0.70.5 to v0.70.7 on a real server, `openNewer()` stayed put in three everyday places: any tab but Home, What's new not tapped away yet, and a download that took over 5 seconds.

- `atRest()`: any tab, after `AWAY` (a minute) in the background; Home after any time. FORGE opens again on the same tab (`forge_tab` in sessionStorage, read once by `tabToOpen()`).
- What's new and Welcome back no longer block: both come back until their button is tapped. A What's new that asks for a view (`#view-slider`) still blocks, and so does every other card.
- `JUST_BACK` is 15 seconds (was 5). Any touch still ends it.
- Settings: a typed body weight or age that isn't saved blocks, and so does the file picker of Restore (`pickBackup()` sets `handedOff` until it is cancelled or Settings is left).
- Not changed: when the phone itself closed FORGE in the background, coming back is a fresh open. That shows the saved release and downloads the new one behind it, as always.
- The rules that run are those of the release already open. v0.70.8 itself arrives by the old rules; the release after it is the first to arrive by these.
- Tests: the end of `tests/v0704.spec.js`.

### v0.70.7 (fix release: fairer ups and downs)

Backlog 155c.

- **Recap:** on a volume day, when the top set went up in weight and the volume fell by `STEP_UP_ROOM` (20%) or less, the row is up and says the weight ("↑ 5 lb"), not "↓ 4% vol" beside a PR. A bigger drop is a shorter workout and still says the volume. Load moved shows no red % when steps up are all that took it down. Claude's number: 3 x 10 to 10, 9, 9 with 5 lb more is 4% less, and losing one set of four is about 23%.
- **Trend card:** `historyTrend(ex, easyAt)`. When `progressionPlan()` has `back` (an easy day, `backAfterEasy()`), the card stops before that day: "↑ 10 lb, + easy day". With one real day left it says "Easy day, last time" and no arrow. A second light day in a row is a drop, as before. The history sheet, its lines and the recap of the easy day itself still show every session.
- Not done: an easy day that is the first of the three sessions still flatters the ones after it.
- Tests: `tests/v0707.spec.js`.

### v0.70.6 (fix release: three small wrong answers)

Fable's points 142, 144 and 147.

- **Plates** shows only where `loadsPlates(ex)` is true: barbells and `PLATE_MOVES` (EZ bars and machines with plate pegs; the chest and shoulder press machines are in because gyms have both kinds). It used to show on dumbbells and cables, and Use this weight put a whole barbell in the box for one hand. A new plate-loaded machine goes on that list.
- **`workoutDay(log)`** is the moment that says which day a workout belongs to: its start, unless it ran over 6 hours or has none, then its end. The calendar (`completedDays.date`, rebuilt at every open, so old late workouts move too), Recent workouts, recap dates and exercise history all use it. Order, time away and coaching still go by `completedAt`. Clear today's workout goes by when it ended, so one finished just after midnight can still be cleared.
- Settings, Rest and sound: the iPhone's silent switch can mute the rest sound too, and there is no vibration there. Not confirmed on a phone (one rest with the switch on silent settles it); the real fix is a notification in the store app.
- Tests: `tests/v0706.spec.js`, `tests/v0623.spec.js`.

### v0.70.5 (fix release: safer starting weights)

Fable's points 135, 136, 138 and 148. Jonny, December 29: the opening weight "should be based off the data from all combined sets from the previous workout, not just the starter set".

- **`heldLoad(sets, range, load, w)`**: 185, 205, 225 for 5 and then 245 for 3 is a four-way tie in `workingLoad()`, and the tie went to 245, the missed one. When the heaviest of a tie came up 2 or more reps short, set 1 opens on the heaviest of the others that got the reps. One rep short is an ordinary day (his ease-in rule, v0.66.2). It changes the opening weight and its note only (`COACH_TEXT.note.held`); step ups, plateaus and easy days still read the session as it was, and the Last time card still shows 245 x 3.
- **More reps than last time** open 10% under the Epley number (`PROGRESSION.moreReps`): 225 x 5 to 10-12 opens on 175, not 195. Fewer reps are worked out as before. This also covers another day's reps and a swapped move.
- **Explosive push-ups** on Heavy Push are 2 x 5 (were "to failure", against their own tip). `SPEED_MOVES` get the note "Keep every one fast" in place of "Beat it". Pike push-ups and inverted rows stay "to failure".
- **Tips:** no hold time in plank, no rep count in dips: plans differ.
- Tests: `tests/v0705.spec.js`.

### v0.70.4 (fix release: updates reach a phone that keeps FORGE open)

Fable's points 140 and 146. A phone keeps an installed app alive for days, and FORGE looked for a release only when it opened, so a tester told "fixed" could go on seeing the bug. And a release was checked by its `index.html` alone: one old `app.js`, sent in the minute after a release, would have been saved for the whole release.

- **Looking:** `lookForRelease()` runs at every open and every time FORGE comes back on screen, at most once a minute (`LOOK_EVERY`). It only fetches `sw.js`; no signal means the next time.
- **Opening it:** `openNewer()` runs on coming back, and when a release takes over within 5 seconds of that (`JUST_BACK`). It asks the worker for `index.html`, compares its `?v=` with this page's, checks the release's files are saved (`caches.match`), and reloads. A cold open is left alone (the opening logo would play twice): there it is still the second open.
- **When it may:** `atRest()`: Home, on screen, nothing picked, no workout open or on its recap, no rest, quiz, pop-up, sheet or record, nothing typed, nothing unsaved, no backup in the phone's share menu (`handedOff`), not the practice copy. And nothing touched since coming back. Anything new that must not be cut off by a reload belongs in `atRest()` and in the `PLACES` list in `tests/v0704.spec.js`.
- **No loops:** once per release, kept in `sessionStorage` as `forge_opened`; if that can't be written there is no reload. Only ever to a higher number.
- **sw.js:** css and js are asked for with `?v=` (past any copy a server on the way kept) and `app.js` must carry `APP_VERSION`, or the install fails, the phone keeps the release it has, and the next look tries again.
- This release itself still arrives the old way, on the second open after a merge.
- Tests: `tests/v0704.spec.js` (a made-up worker, every bad moment) and the last test of `tests/v0611-sw.spec.js` (the real one, on a real server, without ever opening the page).

### v0.70.3 (answers are kept)

Jonny, December 29: FORGE starts saving what people answer, for the coach that learns (backlog 157). Nothing reads it yet. New on screen: a line in What's new, in the privacy page's list of what is saved, and in the restore question when there are answers to replace.

- **`forge_answers`** = `{ offers: [], plans: [] }`, written by `keepAnswer()`, read through `Store.getAnswers()`. The fields are listed above `ANSWERS_MAX` in `app.js`.
- `offers`: each answer to the pop-up before set 1 (`coachAnswer`) and after set 2 (`coachDownAnswer`): the move, why it was asked, the weight it was at and the one offered in lb, reps, what was picked, when. `plans`: each change of program, goal, days or experience, dated (`setProgram`). Picking the same plan again adds nothing.
- `forge_coachNo` still decides when a No is asked again. It keeps the last No per move only, so don't read history from it.
- Limits: the newest 600 answers and 60 plan changes, about 80 KB. The workout is saved first. On a full phone the older half goes; if that still doesn't fit, the list stays as it was, with no warning, because nothing logged is missing. Uses `Store.write()`, not `set()`, for that reason.
- Two open copies: read afresh and added to each time, so neither erases the other's.
- Backup: in the file, in `RESTORE_KEYS` and so in Undo last restore. An older backup has none, and the phone's stay. A damaged line in a file is left out and never stops a restore.
- Store app (draft PR #84): goes with the history file there, like every key but the open workout. `exportData()`, `restoreFrom()` and `RESTORE_KEYS` will conflict when that branch takes main in: keep both sides.
- Not saved: a pop-up left unanswered, and swaps, order and size (already in their own keys or in the log). Clear today leaves the day's answers.
- Tests: `tests/v0703.spec.js`.

### v0.70.2 (fix release: a step up on mixed days)

100 x 5 on every set twice with a 10-12 day in between never got "Time to add weight": `upReady()` read the move's last two sessions of any kind.

- **`upSessionsOf(ex, dayId, range, load, added)`** picks the sessions a step up is read from: the last two at today's reps (`ranSameReps()`, the v0.70.1 rule, or a top set `readTopSet()` can read on a log with no target). Everything `upReady()` asks of those two is unchanged. Every offer made before is still made.
- `firstBack`: one session at the old weight comes before a step up. 10 days or more without a workout since the last session at these reps (a light day back doesn't stand in for a heavy one); or, with only other reps since, more than `PROGRESSION.mixedDays` (28), or this workout day itself ran other reps last time (a goal switched and switched back).
- The pop-up says "Your last two sessions at 5 reps, you hit..." when the move ran at other reps in between or since (`COACH_TEXT.up.lead`); "Two sessions in a row" otherwise.
- A No still counts every workout of the move, light days included (`saidNo()`, unchanged).
- Checked, no change: `lastThree()` (plateau and steady nudge) needs three sessions running at the same reps, so mixed days never cause a wrong one, and never get one either. `backAfterEasy()` already reads same-rep sessions only. The lighter offer after set 2 reads today's sets.
- Tests: `tests/v0702.spec.js`.

### v0.70.1 (fix release: up and down compare like with like)

Backlog 5 and 155b. The Trend card took a move's last three sessions from any day and compared top weights, so 75 x 5 then 65 x 10 read "down 10 lb".

- **The rule.** Whatever says up or down compares only sessions of a move that ran the same reps. The logged `target` says which; the wording is evened out by `repsName()` ("10 ea" is "10"). It is the rule `ranSameReps()` already uses for Last time and coaching. Not the same day (the same reps on two days are one trend), not overlapping ranges (100 x 8 and 95 x 10 would read as a drop), not an estimated max (unreliable past 12 reps, and nobody can check it at a glance).
- It is also rule 2 of the approved progress review (backlog 124), except which weight is read: the review goes by the weight most sets used, this by the top set, because the card opens the history sheet, whose chart, records and words are all about the top set. Settle that when the review is built.
- The card's "Need 2+ sessions" was cut short in EZ View, and in Classic View at 390 wide. It says "Need 2+ logs" now.
- `nameReps(ex, sessions)` puts `ran` on every session in `exerciseHistory()`. A log from before v0.52 has no target: it takes the first of these its reps fit: that workout day's reps, reps logged later, the move's reps on other days. Failing all, its own reps. Anything new that compares sessions filters on `s.ran`.
- Trend card: `historyTrend(ex)` takes the exercise as it is today, not its id. Its second line (`#trend-reps`, `atReps()`) says which reps, only when the move has been run at others too.
- History sheet: up or down is about the reps of the session picked, and starts with them ("At 5 reps:") when the sheet holds more than one kind. From a workout it opens on the last session at today's reps (`state.hist.ran`). The chart draws one line for each rep range.
- PR rows: the small line follows the record's reps while they are still being run, else the latest.
- Checked, no change: mixed rep ranges can't cause a stall, a lighter offer or "back after an easy day", all of those read `readSession()`. They do hold back a step up: `upReady()` wants the move's last two sessions, of any kind, at today's reps (fixed in v0.70.2).
- Inside one built-in plan only pike push-ups and inverted rows run at two rep ranges. The mix comes from Change workout, swaps, added moves and a change of plan.
- Swap sheet: a move left halfway today says "1 set done today", and its weight is the last set's (`halfDone()`).
- The testers' question 2 also asks which workout app they used before.
- Tests: `tests/v0701.spec.js`.

### v0.70 (swap a move)

Jonny opened the freeze for it on December 29. Rulings (December 28): Swap is where Demo was, the video stays in Tips; Just today or From now on is asked at every swap; the closest moves are suggested.

- **The slot stays, the move changes.** A slot keeps its key, so the kept order, the size and the sets fit whatever stands in it. `daySlots(workout)` gives every slot as `{ key, base, ex }`: `base` is the program's move, `ex` the lifter's (the same object when nothing was swapped, null when it was taken off). `planFor()` never returns an empty workout, and never the same move twice: a swap that would double a move gives way to `base`.
- **Where a swap is kept.** In a workout on the log's entry: `swap: { slot, from, sets? }`. From now on: `forge_swaps`. Just today from Home: `forge_todaySwaps`, cleared when that workout is saved. If `from` isn't what the program has in the slot any more (an update), the swap is over. Read a slot with `slotNow()`, write with `keepSwap()` and `saveToday()`; both read the storage first, so two open copies don't undo each other, and both keys are in `Store.look()`.
- **Halfway.** The sets that were done stay on their move, which is closed with `cut: true`; the new entry comes right after it with `swap.sets` = what is left. Going back opens the old entry again. A cut entry isn't compared in the recap, and is passed over when a later full session looks for its last time by volume.
- **`swapEx(base, id, sets)`** is the one place that says what the new move looks like in the slot: sets, effort, role, tier and tag from the plan; the plan's reps through `smallLiftReps()`, except the move's own when either is a hold or plain body weight, or when the plan has 6 or fewer and the new move isn't a barbell, dip or pull-up. It carries `swapFor`, which `lastExLog()` needs: without it a swapped move reads its last time at the reps of the first place FORGE knows it from.
- **From now on** leaves out a day that has the new move already (`hasMove()`, which reads the plan and not a Just today), and isn't offered when that day is the one on screen. Putting a move back ends a swap that held it in another place (`freeMove()`).
- **Closing a sheet twice** before the browser had gone back went back twice, out of the app. `dismissPanel()` waits for the first one (`panelLeaving`).
- **A move is in a workout once.** History, records and the recap read one entry per move id in a workout. The sheet greys out what is already there, and `addExercise()` gives a second key when a slot still holds the old one.
- **Skipped again (backlog 14).** `skipAsk()` before a skip: two on purpose in a row, three if one of them was a workout that ended early. `asked: true` on the entry keeps it quiet for the next 3 of that workout.
- **Which moves.** `js/swaps.js`: `FAMILY`, `SWAP` (every move: its family and its line), `swapsFor()`. Muscle groups in data.js are too broad for this (arms holds biceps and triceps). A new move needs a line there and a picture: `claude/figs-src/thumbs.py`, which writes `figs/swap-1-*.webp`, one sheet per look. A changed sheet gets a new name.
- **The store app (draft PR #84):** its list of saved keys in `js/disk.js` is typed by hand. `swaps` and `todaySwaps` must join it when that branch is brought up to date.
- Not in it, on purpose: adding your own moves (139), an equipment list (122), holds (28a).
- Tests: `tests/v070.spec.js`. The ones with "(browser)" in the title need a real browser.

### v0.69.4 (fix release, five small leftovers)

- `showPanel(panelId, day)`: `day` is the workout the sheet belongs to, and the sheet takes its color on every open. With no day it has none (the default amber). There is one sheet box for every sheet, and before this it kept the last color Tips had given it: the check mark in Today's workout could be blue on an amber day. `openHistory(id, true)` is the one from an exercise. A new sheet that belongs to a workout passes its day; don't set a color class on the panel by hand.
- `.info-panel .release-btn` is `var(--acc)`: Done in Home's Change order, and Save note, were amber on every day in Classic View. The coaching pop-ups and What's new keep amber.
- Both sheets carry `inert` in index.html. `showPanel()` takes it off and `hidePanels()` puts it back, so a closed sheet, which is only slid off the screen, is out of reach for a screen reader and the Tab key. Put the cursor in a box only after `showPanel()`: focus does nothing in an inert sheet. An iPhone before iOS 15.5 ignores `inert` and stays as it was.
- `.coach-card > *` doesn't shrink: at 320 x 568 the buttons of the longest pop-up were squeezed to about 35 px in EZ View. Now the card scrolls.
- The goal lines of Power and Hypertrophy days have a colon, no em dash. A dash alone in a stat card or a table still means "nothing yet". The install name in `manifest.json` has an em dash too and was left alone: since Chrome 144 a changed name shows up as an app update to review on phones that have FORGE installed.
- Tests: `tests/v0694.spec.js`. The ones with "(browser)" in the title need a real browser.

### v0.69.3 (fix release, the five worst finds of an outside review)

Ledger 124 to 126, 129 to 131 and 150. Jonny, December 28: "all 5".

- Two open copies of FORGE (the installed app and a tab, or two tabs) share one storage. `Store.seen` keeps the text of `activeWorkout` and `settings` as this copy last read or wrote it; `Store.changed(key)` says another copy has written since. `persistWorkoutState()` never writes over or clears another copy's version (`workoutMovedOn()`), and writes nothing when nothing changed. `takeNewer()` runs when the page is shown, focused or touched: if the other copy changed the workout or the settings, this one reloads, and the tap that got there does nothing.
- "Newer" is `activeWorkout.saved`, or the newest set's time on one written by an older FORGE. A workout that is simply gone counts as over only when it is in the log or named by `endedWorkout`: an older FORGE in another tab still clears workouts it doesn't have.
- Any new code that writes `activeWorkout` goes through `persistWorkoutState()`. Any new code that ends a workout goes through `resetWorkoutState()`.
- `restoreActiveWorkout()` drops an open workout that is already in the log (`loggedAt()`), unless sets were done after it was finished. Then it stays open, and Complete adds those sets to the logged one (`addLaterSets()`); before, they were lost without a word.
- `undoableRestore()` decides whether Undo last restore shows. Saving a workout removes `preRestore`. After a restore that broke halfway the copy stays, since it is the only whole one, and undo keeps the workouts finished since.
- Coaching: rules 3 and 4 and Loadable under Progression. Words: `COACH_TEXT.deload.fewer` and `COACH_TEXT.plates.help`. The words of the fewer-reps offer are new and Jonny hasn't seen them yet.
- For the store app's branch, which has its own storage code: the same undo fix; the finished-workout check at launch is there already (`dropFinished`), but its Complete needs `addLaterSets()`; the two-copies part matters only for the web version, so keep `Store.seen` working or switched off there on purpose.
- Tests: `tests/v0693.spec.js`. All but the guards failed on v0.69.2.

### v0.69.2 (fix release, the wrong phone in the feedback email)

- Why: the feedback email from an iPhone said "your phone is an iPad". `phoneKind()` took every Mac with a touch screen for an iPad, and an iPhone in Safari sends the same when it asks for the desktop site. Proven by test: that input gave that sentence. Inferred: that the phone was asking for the desktop site.
- Now the short side of the screen decides, but only for a "Mac" with touch: 744 or more is an iPad (the iPad mini is the smallest), 500 or less is an iPhone (the widest are 440, and 466 for the iPhone Duo's outside screen). Anything between, or no size, says "iPhone or iPad". The Duo's inside screen is about 669 (WebKit's table for Safari 27.1), and with fingerprinting protection on an iPad can give its window's size as its screen.
- Known limit: an iPad in a very narrow window with that protection on would be called an iPhone.
- No other code asks which phone it is by the browser's name. The What's new note is one line, shown only while the feedback button is on, like v0.61.4's. A version always needs a note (`tests/backup.spec.js`).
- Tests: `tests/v0692.spec.js`, and the iPad test in `tests/v0614.spec.js` has an iPad's screen now.

### v0.69.1 (fix release, second iPhone check)

- Why: on an iPhone the opening strike looked rushed, with Low Power Mode on and off, and choppy with it on; Tips was checked in Safari's Reader by accident, which shows the page's text and a video it can't load; and on the home screen there was a gap under the tabs.
- `fxClock()` in js/app.js runs the opening strike: the animations stand paused and are moved on by hand each frame, 66 ms at most, so a slow frame never skips a part. The same clock ends the splash, 2 s after the first frame (`endSplash()`); the 6 s timer in `hideSplash()` is only for a page that draws nothing. On an iPhone the first picture is held until frames come steadily for 350 ms. The PR screen and the recap banner still use `fxDrive()`: their sounds run on the phone's clock.
- Proven by test: before this, a late frame ate the start of the strike and the splash left on time all the same. Inferred: that this is what the iPhone did. WebKit draws 30 frames a second in Low Power Mode on purpose (bug 215745), so it stays less smooth there.
- js/figplay.js: `video.load()` inside the tap that opens the sheet, so an iPhone in Low Power Mode may start the video (inferred from how Safari counts taps, unproven until a phone shows it). `watch()` goes by what the video does: one that should run and stands still for 1.2 s says TAP TO PLAY. The words are bigger and in the day color.
- Home screen on an iPhone: `data-app="ios"` on `<html>` (index.html) makes the page 100vh tall, because 100% there stops short by the status bar (WebKit bug 254868). `fitInstalled()` sets `data-short` when iOS keeps the end of the screen anyway (reported on iOS 26 and 27, bug 301994) and takes the room for the swipe-up bar out. `--sab` is that room: use it for anything at the bottom, never `env(safe-area-inset-bottom)`.
- Reader can't be turned off by a page. It isn't there on the home screen.
- Tests: `tests/v0691.spec.js`.

### v0.69 (the new figures)

- Every move and warm-up plays a small looping video of him or her (`settings.figure`), in the day's color and the theme. 113 loops and 8 holds. No drawn figure is left on screen.
- `js/figplay.js` takes the place of the drawn runtime under the same name, `window.ForgeFigures`. A `<video muted loop playsinline>` with a picture of its first frame on top; the picture goes once the first video frame is on screen (`.ffig-box.live`). If the phone refuses to start it (Low Power Mode) the picture stays with TAP TO PLAY, and a tap starts it. If the video can't be shown at all, the picture stays for good.
- The rep is timed inside the file: `currentTime` drives the tempo bar, rep count and cue words. Never set `playbackRate` or seek.
- Reduce Motion doesn't stop them: Jonny's ruling of v0.61.2 stands.
- Files come from `figs/` through `get()`, which keeps them in the cache `forge-figs`. The page does this itself; `sw.js` leaves `figs/` alone and never deletes that cache. Videos play from a blob URL, so Safari's range requests never come up. A redone figure needs a new file name (`file` in the list), or phones keep the old one.
- `startWorkout()` calls `saveDayFigures()`: the day's figures, warm-up included, one at a time; skipped when the phone is set to save data. Any other figure loads when its tip opens. With no signal and nothing saved the tip stands alone.
- `stop()` pauses at once and lets go of the video 0.6 s later, after the sheet has slid away.
- The mp4 files are tagged 1-13-1 (sRGB transfer): Apple shows video tagged bt709 lighter than the same css color, which would draw an edge round the picture in EZ View.
- Second camera angles are out (27 moves had one). Which ones come back is Jonny's call.
- Tests: `tests/v069.spec.js`. Playwright's Chromium has no H.264, so there every app video ends in the still; where one has to run the test serves `tests/fixtures/loop.webm`.

### v0.68.1 (back up after an easy day)

- Added: `backAfterEasy()` and `plan.back` (rule 6 under Progression), `offerKind(prog)` (the one offer a plan has before set 1: up, deload, steady or back; `showCoach()`, `saidNo()` and `renderExercise()` go by it), `workoutTimes()`, `awaySince(at)`, `COACH_TEXT.back`, `COACH_TEXT.note.backTaken`, `PROGRESSION.easy` and `easyDays`.
- `topSetPlan()` takes the sessions to read as an optional last argument. `moveSessions()` also gives each session's workout day.
- A No is kept in `forge_coachNo` like the others (`kind: 'back'`) and holds 3 workouts of the move. A Yes doesn't clear a No to another offer.
- Suitcase carry's last step says both sides are one set. It said to switch hands for the next set.
- Tests: `tests/v0681.spec.js`.

### v0.68 (tips in steps, How to breathe)

- Tips are out of `MOVES`, the program slots and the figure source, and in `js/tips.js` by move id. The words are Jonny's approved text: change one there, and add one there with every new move (`tests/v068.spec.js` counts them). Plain text only. Cardio machines keep their one `tip` line in `data.js`.
- Added: `tipHtml(id)`, `openBreathing()` (on FORGE), `assumedBwNote(what)`, `assumedBw(set)`. `showInfo()` draws `tipHtml()`; a move with no tip says "No tips for this move yet.", and one with no video has no video button.
- `renderWarmup()` puts the breathing line first in the card. Settings, Help and privacy has the same page above Disclaimer and privacy.
- Recap: `recapData()` gives `loadAssumed` when a dips-like move was done with no body weight set, and Load moved then says it counted 180 lb, in the words the Volume chart uses. A log with `bw`, or a lifter who is 180, gets no note.
- The quiz's lb and kg buttons are at least 60 px wide, as in Settings.
- Figure source: the ten old tips are out of `_moves_core.js` and the review gallery; the rebuilt drawings are the same byte for byte apart from those lines.
- Tests: `tests/v068.spec.js`.

### v0.67.1 (three quiz fixes, body weight can be not set)

- Skip: `quizSkip()` keeps `state.quiz.answers`, fills the gaps from `SKIP_ANSWERS` (programs.js, was `SKIP_PROGRAM`) and ends in `quizFinish()`, so the program, days, experience and goal are saved as in a normal finish. An age or weight typed but not yet sent with Next counts; one out of range is left out.
- About you: `quizReadAbout()` reads both boxes for Next and Skip. Blank is fine; a number out of range, 0 included, still asks. `quizSaveAbout()` saves each on its own, and the unit always.
- Body weight: "not set" means `settings.bodyWeight` is absent. `bwGiven(s)` is what the lifter gave (0 = none) and is the only thing a screen may show. `bwForMath(s)` falls back to `BW_ASSUMED` (180) for the stored total on dips and pull-ups. `keepBodyWeight(s, lb)` is the one place that saves or clears it, with `bwSet`. A phone where Skip once saved a bare 180 reads as not set, and an age saved later no longer vouches for it. Nothing is rewritten at boot.
- With none set: dips and pull-ups log, suggest and rank the same (all on the added weight); the recap has no calorie line and the workout saves no `bw`; Settings says "No body weight set"; Volume in a move's history says it counts 180. Load moved on the recap counts 180 too and doesn't say so.
- `boxText(el)`: a number box holding something that isn't a number reads as blank to a page; this returns "?" so it is asked about, not taken as blank.
- Removed: `givenBodyWeight()` (now `bwGiven()`), the 180 in `Store.getSettings()`.
- Tests: `tests/v0671.spec.js`, with every mix of days, experience and goal against v0.67's plans.

### v0.67 (Settings in folders)

- `renderSettings()` draws Your data (`#set-data`: `#backup-btn`, Restore, Undo last restore, What's in a backup) and `FOLDERS`, each a `<details class="set-folder" id="set-KEY">`: `you`, `units`, `plan`, `look`, `rest`, `about`, `over`. Add a setting to the folder it fits.
- `toggleFolder(e, key)` keeps one open and the tapped row in place. `state.setFolder` and `state.setMore` remember what is open; `renderTab()` clears both when you arrive from another tab.
- `folderLine(key)` writes the line under each name; `paintLines()` refreshes them all and shows Save only while `youTyped()`. Call `paintLines()` after any setting changed without a redraw.
- Save and Cancel stay on Settings (they went Home before). `redrawSettingsInPlace(keepWeight)` keeps a typed, unsaved age and body weight; false after a unit change, where `setUnits()` has saved the typed weight. `markBackedUp()` uses it too.
- Body weight is marked as the lifter's own (`bwSet`) by a save, and Save needs a change first.
- `askFirst()` takes `first: { label, run }`: a filled button above, with `ok` as a red outline. Used by `clearData()`; `run` is `exportData()`.
- Added: `pickBtn()`, `unitsBody()`. Removed: `renderProgramCard()`, `renderAppearanceCard()`, `renderUnitsCard()`, `renderBackupStatus()`, `seeAsNewUser()`, the Next up card.
- Undo last restore used an icon that `icons.css` never had; a test now checks every icon named in `app.js`. lb, kg, mi and km are at least 60 px wide (28 in EZ View before).
- Tests: `tests/v067.spec.js`; `tests/folder.js` opens a folder for the older ones.

### v0.66.2 (rest beeps, ease-in, plateau and nudge, each leg)

- Rest beeps: they are booked once on the sound clock, which can stop while another app is open; the screen counts from `Date.now()`. `restZeroAt` keeps the sound-clock time booked for zero, and `restSoundsLate()` compares it with the end of the rest. `syncRestSounds()` runs on every tick, on `visibilitychange` and on the sound's own `statechange`: it books what is left again (`bookRestTones()`), or drops it when the rest is over (`stopRestTones()`). The vibration is left alone. `getAudio()` also wakes a sound clock that is `interrupted` (iPhone), and every tap calls it, not just the first. If the phone mutes FORGE while another app is open, nothing plays until FORGE is back.
- Ease-in, plateau and nudge: rules 4 and 5 above. Words in `COACH_TEXT.down`, `.deload` and `.steady`.
- `MOVES[id].each` is `'leg'` or `'side'` on the 27 one-sided moves; read it with `eachOf(ex)`. `shortReps(ex)` and `repsText(ex)` take the exercise now and spell it out. The "ea" typed in the programs is not shown and must stay: saved workouts keep it as `target`, and timed moves are matched on it (`ranSameReps()`). A new one-sided move needs `each`; `tests/v0662.spec.js` fails if a program says "ea" on a move without it.
- One saved set is both sides. The rest starts in `saveSet()`, so never between sides, and stopping the stopwatch starts none.

### v0.66.1 (Change order on a tap, Undo, the space before "each")

- `state.sorting`: the workout list has grips only while it is on. `sortWorkout(on)` is the Change order button (`#order-start`) and Done. It goes off when the phase isn't `overview`, on `resumeWorkout()` and on a new workout. While it is on, Add exercise, Complete workout and the remove buttons are away; a tap on a row still opens the move.
- `state.moves`: the moves made since Home's sheet opened, or in this workout, newest last, each `{ key, name, from, to, before, step }`. Taps on Up and Down in a row on one move are one entry. In memory only. `orderBar(done)` shows the newest one with Undo above Done, on both lists.
- `undoMove()`: on Home it saves the order from before; in a workout it puts the log's own entries back by key, so a set, skip or added move since stays with its move. `removeAdded()` drops the entries of the move it takes out.
- `shortReps()` keeps the space before "ea" or "each" and drops every other one: "10-12 each", "30-60s ea", "4D×10s". It writes the reps on Home, Change order, the workout list, Up next and Add exercise. The programs write both words; the lists show whichever the slot has. In Classic View `.up-next-detail.tight` pulls the spaces in, so the name in Up next keeps its room; never do that in EZ View, whose spaces are half as wide. Replaced in v0.66.2, above.
- Tests: `tests/v0661.spec.js`.

### v0.66 (Change order, List, no emojis, Dark or Light)

- The order: `slotKeys(list)`, `dayPlan(workout)` (every slot of the day in the lifter's order; a slot new in an update goes after the one it follows in the program), `planFor(workout, size)` (what Home lists and Start runs). `exercisesFor()` still gives the program's own order, for counts and minutes.
- `activeExercises()` maps the live log's entries to their slots by key. Gone: `addedExercises()`, `log.extras`, `state.skippedExercises`. `keyActiveLog(saved)` runs in `restoreActiveWorkout()` and turns the positions of a workout started before v0.66 into marks on its entries, once.
- `currentKey()`: drafts (`captureDraft()`), coach offers and the push-up angle (`inclineKey()`) go by it too.
- Screens: `openOrderSheet()`, `renderOrderSheet()`, `resetOrder()` on Home; `gripHtml()` on both lists. `moveRow(list, from, to, focus)` is the one way in for drag, buttons and arrow keys; it calls `moveInDay()` or `moveInWorkout()`. `state.gripOpen` = the row showing Up and Down, `state.movedToday` = a move was made on this list, so the main lift note may show (`mainMovedDown()`, words in `COACH_TEXT.order`).
- Dragging: pointer events on the grip, which has `touch-action: none`; nothing changes until it is let go; `pointercancel` puts the row back; the listeners are on the document while a drag runs; the list scrolls near its edges. `swipeMayStart()` ignores a grip. `say(text)` is the screen reader line (`#sr-say` in `index.html`).
- `settleTheme()`: a saved theme of `system` becomes `dark` or `light`, whichever shows, the first time `applyTheme()` runs. A restore calls `applyTheme()` now, so the backup's look shows at once.
- Backups carry `dayOrder`; one without it leaves the phone's alone.
- `roleTag(ex)`: the Finisher and Primer words, everywhere they show.
- Tests: `tests/v066.spec.js`.

### v0.65 (EZ View)

- One layout, two views. `settings.view` is `'ez'` or `'classic'`. `applyTheme()` puts `data-view="ez"` on `<html>`, and the script in `index.html` does it before the first frame, like light mode.
- `css/styles.css`: every text size, letter spacing and capitals setting on the screens now reads from the size list near the top (`--t14`, `--d20`, `--n64`, `--i16`, `--track`, `--caps`). Classic's values are the numbers that were there, so Classic did not change. `css/ez.css` has the same names with bigger numbers, then the shapes. The logo, the opening and the PR celebration keep their own sizes and fonts.
- `VIEWS`, `viewSetting()`, `setView(v)`; `viewPickerHtml()`, `openViewSlider()`, `viewSlide(i)`, `viewSlid()`, `viewSlideAt()` are the slider, used by setup and by the What's new card (`pickView: true` on a RELEASES entry, `ackRelease(true)` saves the pick).
- Setup: `quizSteps()` puts `VIEW_STEP` first, except on a retake. `quizView()` keeps the pick in `state.quiz.answers.view`, which `viewSetting()` reads, so the rest of setup shows in it; `quizSaveAbout()` saves it when setup ends. Nothing is written before that, so a setup left halfway starts over in Classic View.
- Backgrounds in EZ View: Home has the side pools, a workout glows from the top edge. `paintStatusBar()` follows with `BAR_GLOW_EZ`.
- Save set: `position: sticky` at the bottom of `#main-content`, only when it is the last thing on the screen. It turns itself off under 501px of height, so with a keyboard that shrinks the page (some Android setups) it can't cover the boxes.
- Short phones: one `@media (max-height: 780px)` block near the end of `styles.css`.
- "Change workout" replaces the workout's name and SWAP on Home. Start workout, Resume, Use N lb and the dates in Recent workouts are typed in normal capitals now; Classic's capitals come from the stylesheet.
- The check in Change workout is in the workout's own color (it was always amber): `.pick-row` got the short tone names.
- The feedback email asks which view people like and says which one is on. The questions in the welcome email are Jonny's to match.

### v0.64 (any workout, on any program)

- Before, `openPickerSheet()` listed the active program's `cycleDays` and `alternates`. Seven of the eight programs have no alternates, so a person on one never saw the bodyweight, Back & Core or kettlebell days.
- Now: the person's plan (scheduled day first), a Picked for today row when the pick is from elsewhere, then All other workouts by type. Nothing in the cycle, the log or the "Counts as" toggle changed: `applyProgram()` already built every day, and `startWorkout()` already stored `slotId`.
- `DAY_KINDS` (programs.js) = the headings and the days under each. A new day must be added there or `tests/v064.spec.js` fails. `planOfDay(id)` = the name of the plan whose cycle has it, blank for a bodyweight or bonus day.
- The note names the scheduled day. It says the two under Bonus don't count: keep `Bonus` in `DAY_KINDS` equal to the days marked `bonus: true` (tested).
- Tapping the scheduled row always clears the pick. It used to store it as a swap when another day had been picked first, and Home then said "Swap" about the scheduled day itself.
- `showPanel()` puts a sheet that is opening at its top. One panel holds every sheet, so a long list left scrolled down would have opened the next sheet half way.
- Pick names repeat now ("Legs" is in three plans). The plan's name under each tells them apart, and day names within one plan are still unique.

### v0.63 (triangles behind the app)

- `#app-bg` sits behind everything (`z-index: -1`, fixed, its own layer, no taps) and never moves. `setBackdrop(look)` sets its `data-look`: `glow` in `renderHome()`, `color` in `renderWorkoutView()` (list, warm-up, exercises, recap), `gray` in `renderTab()` for Tracker, PRs and Settings. The color is `--acc`, which `setAppTone()` puts on `#app`, so call that first.
- Only two small pictures: `img/facets-lit.png` and `img/facets-shade.png` say how strongly each triangle faces the light or away from it, with no color. `.app-bg` paints white, black or `--acc` through them (CSS masks), so a theme or a workout type changes with nothing to load. `claude/bg-src/build.js` draws them. Both are in `sw.js`.
- `html` has no background any more, only `body`: with both, body's would cover the layer.
- `paintStatusBar()` (was in `applyTheme()`) adds the glow's share of the color to `theme-color` on Home, or Android's status bar would end in a hard edge over it.
- The quiz, the pop-ups and the PR celebration keep their own plain backgrounds.
- Test: `tests/v063.spec.js`, contrast of text on the lightest and darkest triangle included.

### v0.62.4 (blur behind the sheets)

- `#info-backdrop` blurs what is behind it by 3 px, under a lighter scrim (`--scrim-blur`). It fades with the sheet: both use `--sheet-move`, 0.31 s (was 0.28 s), the same curve. Only `opacity` moves, so the phone's compositor does the work.
- It was `display: none/block`. Now it is hidden with `visibility` once the fade ends, with no blur left on it, and takes no taps while it fades out (`pointer-events`).
- `fadeBackdrop(shown)` sets its opacity while a finger drags a sheet; `settleSheet()` hands it back to the stylesheet, so a swipe let go early comes back and a closing one fades from where it was.
- No blur support: the old, darker `--scrim-sheet`. Reduce Motion: the sheet and the blur appear and go at once.
- Test: `tests/v0624.spec.js`.

### v0.62.3 (Plates last)

- `.exercise-actions` in `renderExercise()` reads Tips, Demo, Note, Plates. Moves with no Plates button (bodyweight, holds, kettlebells) and cardio still end with Note. Test: `tests/v0623.spec.js`.

### v0.62.2 (timed moves are timer only)

- The six holds (`trackMode: 'time'`: dead hang, plank, side plank, superman, hollow hold, wall sit) and the two carries (`timed`) opened with a seconds box already filled in, so a set could log a time nobody did. Now `#seconds-row` stays hidden until the stopwatch stops, or a saved set is being edited. `secondsShown()` replaces `carrySeconds()`, `prevSecs()` and `CARRY_DEFAULT_SECS`.
- `finishStopwatch()` puts the time in the box; `showFixedTime()` keeps the big clock equal to the box, so there is never a second number. Starting again clears the last time. "Start over" beside a stopped time says what a tap does, and a second tap within 400 ms does nothing.
- Save set with no time asks (`askTime()`) and saves nothing. Save set while it runs stops it and logs that time. 0 seconds isn't a time.
- Skip, Next exercise and Cancel extra set stop the stopwatch, so a running time can't land on the next move.
- As before: a tab switch keeps a running or unsaved time, Back to the list and a reload don't. Stored sets, records, history and trend are unchanged.
- Tests: `tests/v0622.spec.js`; `tests/timed.js` times a set the way a person does.

### v0.62.1 (a taller note box)

- `.note-input` sat above `.add-search` in `styles.css`, so the search box's 44 px height and padding won. The rule is `.add-search.note-input` now, and the box is four lines: a full 140 characters fits on a 360 px phone.
- `noteLine()` adds a full stop to its screen reader label only when the note doesn't end with one.

### v0.62 (new logo, pinned exercise notes)

Logo:

- `claude/logo-src/build.py` draws everything: the icons (new `v4` names, or installed phones never look), the shapes block in `index.html` (`#lg-base` is the black tile and cyan piece, `#lg-top` the amber piece; the header, splash, PR screen and recap all `<use>` them) and `js/logo.js`. Needs `resvg_py`, `shapely` and `pillow`.
- The raised edge is light from the top left, so it can't be rotated with the hammer. `js/logo.js` holds the amber outline for each angle (`FORGE_LOGO.frames`) and `fxDraw(mark, degrees, heat)` swaps it in.
- `fxParts(mark)` turns a still mark into a moving one the first time (`logoMark()`). The swing and the heat are still Web Animations, on two empty groups, `.fx-swing` and `.fx-heat`; `fxDrive(mark, anims)` reads their rotation and opacity every frame, and ends on the still logo when they finish or are cancelled.
- `fxHeat()` replaces `fxFlash()`: the line's color runs from the strike point outward. The two light taps on the PR screen glow now too (the first never showed before). `fxGlow()`, `fxStrike()` (PR screen and recap share it). `fxJolt()` takes a percentage of the mark, not px. Sparks are glowing drops with a tail, sized to the mark.
- The splash opens from Android's launch circle as before: the maskable icon is the logo at 93.75% with its colors run to the edges.
- Header mark 22 px, was 16, so the hammer reads.

Notes:

- `forge_notes`: `{ [moveId]: text }`, read through `Store.getNotes()` and `noteOf(id)`. `cleanNote()` makes it one line of at most 140 characters. By move id, so it follows the move across programs.
- `noteLine(ex)` draws it under the name (two lines at most), `openNote()` is the sheet, `saveNote()` writes and redraws only that line, so a typed weight stays. Typed text goes on screen through `noteEsc()`: `addEsc()` leaves `<` alone and is only for FORGE's own names.
- In the backup, the restore, its check and its undo (`RESTORE_KEYS`). A backup without notes leaves the phone's; so does an undo copy kept before v0.62.

### v0.61.10 (demo videos from one set of channels)

- 104 of the 107 moves open a clip from Jonny's channels: 74 Live Lean TV Daily Exercises, 28 Nuffield Health, 2 OPEX Fitness. A Short is linked as `watch?v=`, like the rest. Machine Chest Press, Side Neck Raise and Neck Isometrics had no match and keep their YouTube search.
- Picked by title, thumbnail and description against each move's tip; the clips were not watched.
- Close, not exact: Explosive Push-Ups (a flying clap), Seated Leg Curl (one leg at a time), Tibialis Raise (seated, with a dumbbell), EZ-Bar Reverse Curl (straight bar), Bird Dog (called a kneeling superman), Decline Plate Crunch (a full sit up), Single-Arm KB Floor Press and Front-Rack Reverse Lunge (dumbbells).
- `tests/fixtures/videos.json` lists every move's clip. Change a link in `MOVES` and there in the same pull request.
- `js/moves.js` carries old links of its own for the figure gallery. The app never reads them.

### v0.61.9 (Next exercise button, Sheets code out)

- The button after a move's last set reads "Next exercise" only when `findNextExercise()` has another move, the same `nextEx` Up next uses; otherwise "Finish last exercise". It used to go by the move's place in the list, so it could promise a next move when the rest were skipped, or say Finish with an earlier one still open. The cardio button already did this.
- Removed: `restoreFromSheets()`, `syncToSheets()`, `backupToSheets()`, `state.sheetsUrl`, the second startup path in `init()` for an empty phone with an address set, Tracker's Open Google Sheet button, `sheetsWebhookUrl` and `sheetsViewUrl` in `config.js` and `FORGE_DATA`, `.sheet-link-btn`, and the two icons only it used. The backup reminder on Home shows as before. `setupSheetSwipe()` and "sheets" elsewhere are the panels that slide up.
- Stored data and the backup file are unchanged.

### v0.61.8 (leftover fixes)

- `tell(title, body, then)`: a message with one OK button, drawn by `askFirst()` with `only: true`. It replaces every `alert()`, which the browser inside another app can block. It returns at once, so anything that must wait until the message is read goes in `then` (at launch: What's new, the quiz and welcome back wait for the unreadable-data message). Never call `alert()` (tests/v0616.spec.js checks).
- A message is never dropped. One that comes while a question or another message is up waits in `toTell`. `askStale()` leaves an open message alone and asks after its OK. OK, Escape and Android's Back all count as read.
- `plainRecord(ex, h, cur)`: on a move with two records (`twoRecords()`), the recap looks for a new plain record on its own, against the plain sets of earlier sessions. Both kinds beaten in one workout count as two. The first plain set ever isn't a record. `exerciseHistory()` is unchanged, so the history chart still rings only records on its one scale.
- Up next uses `findNextExercise()`, the same as Skip and Finish: no skipped or finished moves, an earlier open one when nothing is left after this, and no line when nothing is.
- `getDefaultReps()`: any "failure" or "max" target opens on 8. "max ea" (Assisted Pistol Squats on Calisthenics Legs) opened on 0. A typed 0 still saves.
- `recapFx()` no longer reads `REDUCE_MOTION`. What's new and welcome back closing, and two css rules, still do.
- Tests run with `alert()` blocked as well as `confirm()`; `sayOK(page)` in tests/ask.js reads a message and closes it.

### v0.61.7 (bigger text, pinned Start)

- Text sizes in `css/styles.css`: 8 px became 10, 9 and 10 became 12, 11 became 13, 12 became 14, 13 became 14.5. Dark `--text-muted` is #A3A9B2 and `--text-secondary` #B4BAC2, also in the dark block for the splash and the PR celebration. Don't add text under 12 px; the two 10 px rules are the PRIMER and FINISHER tags and the numbers on the drawn plates (tests/v0617.spec.js counts them). The text inside the figures (`css/figures.css`, generated) is unchanged.
- On the exercise screen the letters grew but the lines kept their height (fixed `line-height`), so Save set sits where it did. Check that button's place when changing a size there.
- `#home-dock` in `index.html` sits between the scrolling page and the tabs and holds `buildActionArea()`: Start workout, or the Resume card during a workout. It is outside `#main-content`, so a test looks for `.start-btn` there. `renderHome()` fills it; `leaveHome()` empties it, called by `renderTab()` and `renderWorkoutView()`. A new full screen that is drawn any other way must call it too.
- `#scroll-cue` is the bar. `updateScrollCue()` sizes it on scroll and when Home or the screen changes size (ResizeObserver), and hides it when everything fits. Taps go through it, and nothing on it animates.
- `#main-content` is inside `.main-wrap` now; the storage-full warning goes in front of the wrap.
- `renderSizePicker()` is above the list on Home. The start sheet is unchanged.

### v0.61.6 (FORGE's own question)

- Why: a tester opened FORGE from a link in an email on an iPhone and End did nothing. The browser inside another app can block the browser's `confirm()`, which then answers No at once. Not confirmed on that phone; the same thing happens here with `confirm()` blocked.
- `askFirst({ title, body, ok, cancel, yes, no })` draws the question in the coaching pop-up's look (`coachOverlay`) and returns right away; what follows goes in `yes`. Never call `confirm()` or `prompt()` (tests/v0616.spec.js checks). `askAnswer(yes)` is the buttons. Cancel, Escape, Android's Back and a question that gets replaced (a workout left open) are all No.
- Both buttons wait 350 ms, so the second half of a double tap answers nothing. That matters most on Clear all data, which asks twice in the same spot.
- Moved over: End, delete a set, Save settings, change program, restore, undo restore, clear today, clear all data, enter the sandbox, both new-user buttons. `importData()` now only checks the file; `restoreFrom(data)` does the restore.
- `alert()` can be blocked the same way; messages moved over in v0.61.8.
- Tests run with `confirm()` blocked (tests/no-splash.js) and answer with tests/ask.js.

### v0.61.5 (one question reworded)

- Question 1 of the feedback email says where the phone type came from: "FORGE detected that your phone is an Android. Is that correct, and which model is it?" (Jonny, Dec 22). When it can't tell, it asks which phone. Every version needs a What's new entry (tests/backup.spec.js checks it).

### v0.61.4 (feedback from web testers)

- `feedbackHtml(r, entry)`: a block over Done on the recap of the workout just finished, ended early included. Never on a recap opened from the calendar. `feedbackMail()` builds the mailto link; the tap is a plain link, no script. FORGE sends nothing itself.
- Switch: `FORGE_CONFIG.feedbackEmail`, read by `feedbackTo()`. Blank or missing means no block and no What's new note. When web testing ends, blank it and bump the cache as for any release.
- Words and questions: `COACH_TEXT.feedback`. They match the welcome email's; change both together. Plain keyboard characters only in the email, and the whole link under 2,000 characters (tests/v0614.spec.js).
- `phoneKind()` says iPhone, iPad, iPhone or iPad (v0.69.2), Android or nothing. The model is asked for: an iPhone never tells a page, and both systems now report a made-up version, so no version is filled in.
- Line breaks are CR LF, the standard for mailto. Apple's forums have reports of Mail showing them as `<BR>` on iOS 14.6 to 15.6; nothing newer found. Check on a real iPhone.
- `copyFeedbackAddress()`: Copy for a phone where the tap opens nothing. If the phone refuses, the address is left selected and the button says Hold to copy.

### v0.61.3 (fix release, the rest of the full review's workout bugs)

- `readyToComplete()`: every move completed or in `skippedExercises`, and at least one set. `findNextExercise()` no longer returns a skipped move (two of them used to send you back and forth). A skipped move with no sets is saved with `skipped: true` on its log entry; `recapData()` calls a workout `early` only for moves with no sets and no such mark. Older logs have no mark, so their recaps read as before.
- A workout left open: `askStale()` runs from `maybeShowWelcome()` (launch, after What's new, back from the background), Resume, Complete and End. `STALE_MS` is 3 hours since the last set or the last Keep going. `finishStale()` calls `completeWorkout(at)`, which stamps `completedAt`, the calendar date and the minutes with that time. `keepStale()` adds to `activeWorkoutLog.away`; `workoutMs()` takes those hours out, and `away` is dropped when the workout is saved. Nothing logged yet: no question, the hours are just left out. Words: `COACH_TEXT.stale`.
- Two records: `twoRecords(ex)` is true for moves that start on plain body weight. `prs[id]` is the kind set last and the other kind sits in `prs[id].other`. Read with `recIn(pr, mode)` or `recsOf(pr)`, write with `putRec(prs, ex, rec)`, never `prs[id] = ...` for a move. `rebuildRecords()` works out both kinds whatever the move is set to now. `restoreSecondRecords()` (launch, restore) puts back a kind that is in the logs but missing, only ever adding. Dips and pull-ups stay on one scale. The recap reads the plain kind on its own since v0.61.8 (`plainRecord()`).
- `applyBwModes()` runs after `setProgram()` too, and puts a move with no saved pick back to `baseMode`.
- `needsNumber()` replaces `needsWeight()`: blank or negative weight, reps or seconds ask (`#load-need`, `#reps-need`). A typed 0 saves. On signed moves a typed minus means assist; it used to save as "BW+-20".
- `deleteSet()`: from an open set, with a confirm. Rebuilds the move's records and reopens a finished move that is now short.
- `Store.set()` keeps failed keys in `Store.unsaved`; `showFull()` holds `#full-warning` on every screen until they save, `retryFull()` tries again.
- `clearToday()` lists each workout with its sets, the one in progress included. `clearData()` resets units, size, theme and modes on screen.
- Viewport: `user-scalable=no` is gone, `minimum-scale=1.0` stops it zooming out. `trackKeyboard()` allows for `visualViewport.scale`, sheets don't take swipes while zoomed, and every text box and dropdown is 16px or more (Safari zooms in on smaller ones).
- `bestSetHtml()`: a long record wraps before the reps on the Best set card.

### v0.61.2 (fix release, first outside test on an iPhone)

- (Drawn figures, replaced in v0.69.) Reduce Motion: the figure runtime no longer reads the setting (`playing` starts true), and `playSplash()`, `showPRCelebration()`, `fxJolt()` and `fxBurst()` ignore it. `REDUCE_MOTION` stays for `recapFx()`, the What's new and welcome cards' close, and two css rules. The iPhone's setting was never confirmed; it is the one cause that fits all three symptoms (figures paused until tapped, no hammer, no sparks, seam still flashing).
- Figures count as on screen a full screen early (`rootMargin: "100% 0px"`), so one mounted in a sheet that is still sliding up can't start asleep.
- Camera angles (`.ffig-views`) are a row of buttons under the figure, no longer in its corner: at button size they covered cue labels and bars on 9 figures.
- `touch-action: manipulation` on html, body and every control: no double-tap zoom in Safari. Pinch zoom still worked there; on Android it was off until v0.61.3.
- `setupSheetSwipe(panel)` on both `.info-panel` sheets, limits in `SWIPE`. `swipeMayStart()` lists what it leaves alone: a scrolled sheet, sliders, text boxes, and the list while the keyboard is up. It ends in `dismissPanel()`, so the history entry is spent as with Back.
- `fullName` on a move: the Tips title when `name` is short. Only the overhead press has one.
- Six demo videos were gone (Explosive Push-Ups, Barbell Curls, Dead Hangs, Standing Calf Raises, Inverted Rows, Pike Push-Ups). Check a link with YouTube's oEmbed address: a dead one answers Not Found or Forbidden.
- Workout screen text: 12px or more on a 360px phone. Lines that were already full width grew with less letter spacing, so they break where they did. Set tiles use the condensed face, so a dumbbell set like 2×102.5 × 10 fits its tile.

### v0.61.1 (fix release, full review of December 21)

- `sw.js` no longer asks the network first. The app's own files come from the release's cache; the network is used only for a file that isn't saved. Install fetches every file with `cache: 'reload'` and fails if `index.html` is from another release. No `skipWaiting()` on install: `registerSW()` sends `SKIP_WAITING` once the page has loaded, so a deploy shows on the second open. `index.html` asks for css and js as `?v=<cache number>` and the worker serves each number from its own cache, so releases can't mix; activate keeps the previous cache for a page still loading. `tests/v0611-sw.spec.js` fails if the numbers differ or if an app file changed without a new `CACHE_VERSION`.
- `skipExercise()`, `goToExercise()`, `goToWarmup()` and `warmupDone()` clear `editingSetIndex`; `updateSet()` refuses an index with no set. `dropEmptySets()` runs at boot and after a restore, before the migrations; `rebuildRecords(ids, true)` then only raises the records of the moves it fixed.
- `lastExLog()` returns the newest session at the move's rep range today, on any day (`ranSameReps()`); with none, the day's own last session, then the newest anywhere, as before. `loadReader(ex)` is the load function `progressionPlan()` used inline. Known limit: with no newer session at the same reps, an old one still wins over a newer one at other reps.
- `forge_coachNo`: `{ [moveId]: { kind, w, reps, at } }`, written by `keepNo()`, read by `saidNo()`. `PROGRESSION.noSessions` (3) is how many workouts of the move it holds.
- `renderTab()` ends a finished workout (`leaveRecap()`). `state.quiz.retake` turns Skip into Cancel (`quizCancel()`). `sameTap()` drops a second Save within `SAVE_TAP_MS` (500) unless a number changed. `needsWeight()` shows `#load-need`.

### v0.61 (Arnold and Bro splits)

- Program fields: `askDays` (Settings asks days a week before starting), `thinDays` (at this many days or fewer, `thinLine()` says how long each muscle waits), `note` (added to the picker line). `ownReps(p)` is true when no day follows `$goal` (PH-PPL, Bro); picker copy, `repsLabel()` and the tests read it. `daysBetween(p, perWeek)`.
- `openProgramDays(id)`, `renderProgramDays()`, `pickProgramDays(n)`, `startProgramDays()`: the days step in the Program sheet, for `askDays` programs, in place of the confirm. `settings.program.goal` keeps the goal picked even on Bro, so the next program gets it back.
- The days answer never changes moves or sets. It shows on the Program card and sets the thin-days line.

### v0.59 (rest presets)

- `settings.restPreset`: `short` | `recommended` | `long`. Absent reads as Short. `stampRestPreset()` runs first at boot: a phone in use is stamped Short; a fresh one gets Recommended from `getSettings()`' defaults (never saved there, or the 180 lb default would look typed). A backup without it keeps this phone's.
- `programs.js`: `REST_PRESETS`, `REST_RANGES`, `REST_COMPOUND` (the multi-joint moves: add new ones here), `restKind()`, `restSeconds()`, `restExtraMinutes()`. Slots keep their own `rest`; it is the Short value. `app.js` reads rest only through `restOf(ex)` and `restLabelOf(ex)`.
- `minutesFor(workout, size, rest?)` adds the preset's extra time. A recap uses the preset the workout ran on.
- Each workout log carries `rest`: the preset, or `mixed` after a switch with sets already logged. No mark (before v0.59) = Short.
- `stallDeload()`: all three sessions must carry the preset in use now. On Short, a first working set at the top of the range, or better than three sessions ago, is no stall. Trade-off: on Short a lift whose first set tops out while the later sets fade gets no suggestion either way.

### v0.55.1

- `warmUpLighter()`: a set a loadable step or more under the plan is a warm-up and never asks (Jonny's phone check, Dec 20). `coachAfterFirstSet()` now checks the first working set: warm-ups before it are skipped, and once a working set has passed nothing asks. `coachDown.at` marks the set after which a Drop to choice prefills the next one.
- `setSmallestPlate()` changes its row in place; `setUnits()` and `setFigure()` call `redrawSettingsInPlace()`, which keeps the scroll position and a typed, unsaved age. Before, every tap jumped Settings to the top.

### v0.55 (with the coaching rebuild below)

- Quiz: an About you step after the figure (`QUIZ_STEPS` entry with `about: true`): age (`AGE_MIN` 13 to `AGE_MAX` 100) and body weight with its own lb/kg switch, which becomes the app's unit. Added `quizKeepTyped()`, `quizUnit()`, `quizAbout()` (on FORGE), `quizSaveAbout()` (called by `quizFinish()`, `quizPick()`, `quizSkip()`). `settings.age` is stored for later coaching (Jonny, Dec 19: "imperative to learning what kind of goals and coaching someone needs"); no rule reads it yet. Settings: an Age box under body weight (`#settings-age`, blank leaves it unset). Restore keeps this phone's age (and smallest plate) when a backup has none. The privacy list names age; its "No tracking" item is gone (Jonny, Dec 20: analytics may come later, so the page states only what the app does today, no promise either way). A phone set up before v0.55 never sees the quiz again; its owner adds age in Settings.


- Added: `js/coach-text.js` (`COACH_TEXT`, loaded before `app.js`, in the service worker list), `SMALL_PLATES`, `smallestPlate()`, `setSmallestPlate()`, `isBarbell()`, `loadGrid()`, `loadUp()`, `loadDown()`, `loadFloor()`, `loadNearest()`, `addStep()`, `signedUp()`, `signedDown()`, `isAddedMove()`, `signedLoadOf()`, `coachW()`, `workingLoad()`, `readSession()`, `upReady()`, `coachOverlay()`, `closeCoach()`, `coachWhy()`, `showCoach()`, `coachAnswer()`, `coachAfterFirstSet()`, `coachDownAnswer()`, `WELCOME_DAYS`, `lastWorkoutAt()`, `maybeShowWelcome()`, `ackWelcome()`. On FORGE: `ackWelcome`, `coachAnswer`, `coachDownAnswer`, `setSmallestPlate`.
- Removed: `lastDoneAt()`, `PROGRESSION.gapDays`, the step-up and stall branches that set the weight.
- Changed: `progressionPlan()` (above), `stallDeload()` (working weight, loadable), `renderExercise()` (prefill from the accepted choice, drop line, shows the pop-up), `saveSet()` (calls `coachAfterFirstSet()`), `slotCount()` (`fewerSets`), `saveWorkoutToStorage()`, `getPreviousExerciseData()`, `plateSet()` (filters by the smallest plate, 2.5 lb added to the lb set), `renderUnitsCard()` (Smallest plate row), `hideSplash()` / `ackRelease()` / `visibilitychange` (welcome back). CSS: `.coach-card`, `.coach-why`, `.coach-why-k`, `.coach-note`, `.coach-next`, `.stat-drop`.

### v0.53

- `moveSessions(id)`: every logged session of a move on any day, oldest first.
- `stallDeload(ex, range, load, top, shown, step)`: rule 3 above; `{ to }` in the shown unit, or null.
- `progressionPlan()`: calls `stallDeload()` between the step-up rule and the hold.
- `activeExercises()`: realigns to the log when an update moved the day's moves.
- `programs.js`: `SMALL_LIFT_REPS`, `smallLiftReps(moveId, reps)`, called from `buildProgram()`'s slot.

### v0.48

Calendar: see Calendar and day names. Added `dayMark()`, `workEntries()`, `entryName()`, CSS `.day-mark`, `.worked`, `.key-cell`, `.day-stat*`; removed `labelFor()`, `SIZE_SUFFIX`; rewrote `openDaySheet()`, `openKeySheet()`, week strip and month cells.

Carries: added `timed` on two moves, `CARRY_DEFAULT_SECS`, `prevSecs()`, `carrySeconds()`, `timeRows` and `isCarry` in `renderExercise()`. Changed: `saveSet()` / `updateSet()` timed-carry branch and `secs` on the set; `checkAndUpdatePR(…, secs)`, `recBetter()`, `recordOfSet()` (also reads lb now), `prSetDisplay()`; `readSet()` keeps a " · 45s" tail on kg. `RELEASES` gains v0.48.

### v0.47

Added: `state.carried`, `carriedValue(id)`, `typedW()`. Changed: `saveSet()` and `updateSet()` read the weight through `typedW()`; `captureDraft()` and `saveCardio()` use the carried value; `renderExercise()` and `renderCardio()` set `state.carried`; `lbText()` rounds a long fraction. No What's new card: nothing new to notice, a number just stops drifting.

### v0.46

Added: `M_PER_YD`, `distNum(v, unit)`, `captureDraft()` (called by `renderTab()`), `takeDraft()`, `state.inputDraft`.

Changed: `distOf()` converts the rower (m to yd on mi); `cardioDisplay()` and the cardio prefill round meters and yards to whole numbers; `renderCardio()` and `renderExercise()` restore a draft; units card help text. `RELEASES` gains v0.46.

### v0.45

Added: `LB_PER_KG`, `KM_PER_MI`, `isKg()`, `wUnit()`, `shownW(lb)`, `storedW(v)`, `lbText(lb)`, `wStep()`, `distOf(ex)`, `showSet(set, ex)`, `readSetLb(set)` (the old `readSet`), `PLATE_SETS`, `plateSet()`, `renderUnitsCard()`, `setUnits(kind, val)` (on FORGE). `state.distUnit`.

Changed: `readSet()` converts in kg; `cardioDisplay(ex, c, shown)`; `saveCardio()`, `saveSet()`, `updateSet()` store lb / miles; `adjWeight(dir)` steps by `wStep()`; `renderExercise()` prefill, labels and Last time convert; `getPreviousExerciseData()` reads lb and labels in units; `prSetDisplay()`, `prInfo()`, `histDelta()`, recap Load moved, tracker detail, plate calculator use the units; `PLATE_SIZES` replaced by `PLATE_SETS`; `saveSettings()` and the body weight box convert; boot and restore read `distUnit`. `RELEASES` gains v0.45.

CSS: `.plate-btn-row.kg7`.

### v0.44

Added: `quizReason(days, exp)`, `quizPickOwn()`, `quizPick(id)` (both on FORGE). Changed: `renderQuiz()` draws the list while `state.quiz.picking`, the reason line and Pick my own on the result, and names the program on Start; `quizBack()` leaves the list first. CSS: `.quiz-reason`, `.quiz-own`, `.quiz-suggested`. No What's new card (only fresh phones see the quiz).

### v0.43

Added (`app.js`): `isFreshPhone()`, `stampLegacyProgram()`, `quizProgram(days, exp)`, `QUIZ_STEPS`, `showQuiz()`, `renderQuiz()`, `quizAnswer(i)`, `quizBack()`, `closeQuiz()`, `quizFinish()`, `quizSkip()`, `setProgram(choice, figure)`, `programChoice()`, `goalLabel(id)`, `renderProgramCard(settings)`, `setFigure(f)`, `openProgramSheet()`, `programGoalButtons(goal)`, `pickProgramGoal(g)`, `pickProgram(id)`, `retakeQuiz()`; the FORGE ones exported. `programs.js`: `general` goal, `QUIZ_GOALS`, `WARMUPS`, five presets, `estimateMinutes()`, `savedProgramChoice()`, `applyProgram(choice)`, `DEFAULT_PROGRAM`, `SKIP_PROGRAM`, `BASE_LIBRARY`; `buildProgram(p, goal)`.

Changed: `dayById()` falls back to `FORGE_DATA.allDays`; `init()` stamps or flags the quiz; `hideSplash()` shows the quiz instead of What's new on a fresh phone; `openPickerSheet()` and `openKeySheet()` skip empty sections; `importData()` keeps program and figure, then applies the program; `clearData()` applies PH-PPL and shows the quiz; `renderSettings()` adds the Program and Form figures cards; `RELEASES` gains v0.43 (written for the second copy).

CSS: `.quiz-card`, `.quiz-dots`, `.quiz-dot`, `.quiz-sub`, `.quiz-about`, `.quiz-opts`, `.quiz-row`, `.quiz-opt`, `.quiz-opt-label`, `.quiz-opt-sub`, `.quiz-foot`, `.quiz-back`, `.quiz-skip`, `.quiz-note`, `.fig-pick`, `.program-goals`. The quiz reuses `.release-overlay`, `.release-card`, `.release-title`, `.release-btn`.

### v0.42

No app logic changed; `app.js` untouched. New `js/programs.js`: `EQUIPMENT`, `ROLES`, `GOALS`, `PROGRAMS`, `ACTIVE_PROGRAM`, `buildProgram(p)`. `data.js` lost `programName`, `cycleDays`, `alternates` and `workouts` (now built), gained `equip` on every move. `index.html` and the `sw.js` precache list load `programs.js` after `data.js`. No What's new card (nothing a user would notice).

### v0.41

No app logic changed. `app.js`: `RELEASES` gains v0.41. `data.js`: 20 `MOVES` entries and library rows, the rower in cardio, the bw-lunge name.

Figures: `src/moves_99_v041.js` (19 figures; new helper `seatedPressMachine(o)` for the two machine presses) and `src/moves_99_v041_views.js` (8 views via `addView` / `benchView`; new helper `dbAcross(cam, g, near)`, a dumbbell drawn across the body). The front squat exposes `FIG._openHands` (now a no-op) and the hack squat `FIG._plate` (foot plate geometry) for their views.

## Platform learnings added since the archive

Main is protected (December 16). A push to main is refused; push a `claude/...` branch and open a pull request. The session's GitHub CLI works through `gh api` (REST) only.

Project docs can only be replaced whole and can't be downloaded. Keep each one small; never grow one big log.

Uploading a doc from disk (`project_write` with `local_path`) needs the file read in full in one Read first. A read in two parts doesn't count. Around 40 KB fits one read; split anything bigger into parts, or into add-ons on top of an unchanged base.

`project_read` puts large docs on disk but returns small ones inline (v0.38.1). Only the 410 KB backup came back as a file; the add-ons and these docs came back as text. Rewriting one means writing the whole text out again; see "Shortcut when the add-ons come back inline" above for the figure source.

A cross-origin stylesheet or font loaded without CORS reaches the service worker as an opaque response (status 0), so a `status === 200` check never caches it. Self-host anything the app needs offline.

Icons as CSS masks keep the icon-font markup and behaviour (size and colour from the text) with no font file.

A shared settings default can trigger a migration. `getSettings()` hands back defaults when nothing is saved; a migration that saves them makes a new phone look like an old one. Put the "already migrated" stamp in the defaults.

`history.back()` calls queue up. Opening and closing panels faster than the popstate arrives can step back out of the page. Tests need a pause between panel actions.

Seeding test storage: the app writes its state on unload, so localStorage set on the app page and then reloaded gets overwritten. Seed from another page on the same address first.

CSS class names are global. v0.29's history sheet reused `.hist-row` and silently restyled the Recent Workouts list for a month, on every phone, because nobody looked. Before naming a new class, search `styles.css` and `app.js` for it; scope new screen rules under their container.

Figures: IK flips where a limb nearly straightens or points along its pole. Two v0.37 cases: the clean's arm passing straight as the hand target outran its reach, and the get-up's sweeping leg pointing straight down. Fix by driving the limb by angles (a designed elbow or knee with exact lengths), not by retuning the pole. Never blend two opposite directions with `mix3` (the middle is zero length); rotate by an angle instead.

Figures: a side camera hides anything that points at it (v0.38.1). A barbell from the side is a plate end-on, indistinguishable from a dumbbell. Same rule as FIGURE_GUIDE 10.2, applied to equipment: pick the camera that puts the thing you need to recognise across the screen.

Figures: a floor line only works from a low camera. From 30° up it cut across the shins like a wall seam; the wrist curl uses a shadow alone.

The Add catalog and `exDef()` read the day lists, not `MOVES` (until v0.38). Taking a move off every day used to drop it from Add and blank its history lookups. Now: put it in the library.

No local web server in some sessions (v0.38). `python3 -m http.server` was refused. Playwright can serve the checkout without one: `context.route('http://forge.test/**', ...)` answering each request from disk with the right content type, then `page.goto('http://forge.test/index.html')`. Seeding works the same way from `http://forge.test/seed.html` (a 404 page still has the origin's storage). Playwright lives at `/opt/npm-tools/node_modules` (NODE_PATH).

Text-matched innerText checks miss CSS uppercase. The What's new card's "v0.38" reads "V0.38" in innerText. Compare case-insensitively.

Android's keyboard doesn't shrink the page (v0.38.2). Since Chrome 108 the default is `interactive-widget=resizes-visual`: the keyboard covers the bottom of the layout, and `position: fixed; bottom: 0` lands under it. Fixed with visualViewport and a CSS variable, scoped to sheets, rather than `interactive-widget=resizes-content` in the viewport tag, which would re-lay out every screen whenever a keyboard opens.

Faking a keyboard in headless Chrome (v0.38.2): `Object.defineProperty(visualViewport, 'height', { get: () => innerHeight - KB, configurable: true })`, then `visualViewport.dispatchEvent(new Event('resize'))`, plus a grey fixed div of height KB for the screenshot. Proves the layout math, not the real keyboard.

Figure source files must sort after the ones they use (v0.41). The build concatenates `src/moves_*.js` by file name, and `moves_100_x.js` sorts before `moves_10_hard.js`. New files go after the last one: `moves_99_v041.js`, `moves_99_v041_views.js`. A duplicate function name in a later file silently replaces the earlier one (a duplicate const throws), so check new top-level names against the rest of the source.

Check figure joints against real ranges, not just by eye (v0.41). Three rounds of front squat arms looked plausible in the render and were impossible: a 125° wrist bend and a forearm hanging from a level elbow. A per-frame pass now measures every elbow (interior angle 30° or more; the arm can't fold flatter), every wrist bend (90° or less from the forearm line) and every knee (bends toward the toes). For a position with a known look (front rack, hack squat grip), start from a reference picture and the coaching description, then solve the joints to fit inside those limits.

The figure engine's hand is fixed at 9 cm (a closed fist, wrist: true mode). Don't fake reach with a longer hand; move the wrist.

`project_write` edits can be refused for a doc uploaded from disk with `local_path` ("can't find the doc's whole text in your context"), even right after. Regenerate the file, read it in full, and upload it whole again.

Checking a push in a shallow clone: `git fetch --depth=1 origin main` writes FETCH_HEAD, not origin/main (the clone's refspec doesn't track it). Use `git rev-parse FETCH_HEAD`. GitHub also answers pushes to the lower-case repo name with a "This repository moved" note; the push still lands.
