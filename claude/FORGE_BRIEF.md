# FORGE brief: read this first

Last updated: December 30, 2026 · v0.70.9 (the logo on the PR screen, cache v109) is built

This is the short page that every Neon (Gemini) consult and every fresh Claude session reads before anything else. It says where FORGE stands, what is decided and what is open, so nobody spends a session catching up. Update it in the pull request of every release, and whenever Jonny decides something. Keep it under about 15 KB.

Deeper detail lives elsewhere:

- `claude/FORGE_CHARTER.md`: goals, phases, rules. A copy of Jonny's master; only Jonny changes it.
- `claude/REVIEW_LEDGER.md`: every outside review point so far and Jonny's ruling on it. A consult must not re-raise a point that is already in it.
- `claude/FORGE_STATE.md`: the engineering record (data shapes, quirks, release rules, function changes). Long; attach only the sections a question needs.
- Open work lives in one place only: Jonny's backlog, kept outside the repo. The ledger records rulings; GitHub Issues are not the list.

## What FORGE is

A workout planner and logger for lifters. It tells you what to lift today, logs sets, tracks records and shows progress. No account, no subscription, all data on the phone. Marketing aims at lifters over 40 getting back into the gym; the app itself is for everyone. Name FORGE; store title "FORGE: Guided Strength Plans" for now.

Today it is a vanilla JS web app (no framework, no build step except the figures) on GitHub Pages. Everyone uses the one link, so a merge reaches every phone. Data lives in `localStorage` under `forge_` keys.

## Where it stands

| Phase | Status |
|---|---|
| 0. Stabilize | Done: branch protection, smoke tests in CI, trademark search |
| 1. Make it for strangers | Under way. Done: programs as data (v0.42), six preset splits and the onboarding quiz (v0.43), suggested vs pick-my-own (v0.44), lb/kg and mi/km (v0.45 to v0.47), calendar cleanup and focus day names (v0.48), bodyweight assist/added (v0.49), figure polish (v0.50), backup under Advanced (v0.51), fix release from the Gemini review with safe saving, restore undo and double progression (v0.52, ledger 27, 29, 38, 42, 49, 50, 59, 63, 68, 69, 73, 74), smarter weight steps (v0.53: wider rep ranges on small lifts, a deload after a 3-session stall, typed weights like 17.5 kept) and PH-PPL arm moves on matching days (v0.53), suggest-only coaching (v0.55: no time-off cut, welcome back, working weight, 2-for-2 step up, ease-in after a short first set, the stall as a suggestion, barbell plate math with a smallest-plate setting, dips and pull-ups on the same rules, drop line on the Last time card) and age plus body weight in the quiz (v0.55, stored for later coaching; no rule uses age yet), light mode (v0.56), recap banner (v0.57), rest presets (v0.59), top-set opening weight (v0.60), Arnold and Bro splits (v0.61) and the full review's fix releases (v0.61.1, v0.61.3). The new logo and a pinned note on each exercise (v0.62). Next: the stranger test. Held by the freeze until then: skip and early-end nudges (backlog 14, 15), the trend card and RPE points (5, 6), swap-a-move, female figure, disclaimer and privacy page, one codebase replacing the three copies, equipment question in the quiz. Own domain dropped Dec 18 (ledger 37) |
| 2. Store app | Next, after the stranger test. Native storage and the phone's own backup come first, with one real phone-swap restore. Then the Capacitor wrap, an anonymous install ID for retention, a personal Play account (the business question comes back before Pro sells), an hour with a trademark attorney. Android first through Play's internal test, iPhone through TestFlight soon after |
| 3. Closed beta | Play closed test (12 testers, 14 days), then TestFlight. Testers only ever get the store app, never the web version (Jonny, Dec 17). A feedback button with a name box. At least 10 testers who owe Jonny nothing |
| 4. Public launch | Play production first, then the App Store |
| 5. FORGE Pro | Build-your-own only if testers ask for it |

Exit test for Phase 1: two people who have never used FORGE each set up and finish a workout on the web version alone, then write down where they got stuck (written feedback only, Dec 21). A first outside run on an iPhone (Dec 21, setup and one pretend workout, Jonny in the room) led to v0.61.2; it doesn't count toward the two. Beta success: 15 to 25 testers, 5 or more still logging in week 4, counted from the day the beta opens.

## Standing decisions (Jonny's own words or rulings)

- Both Android and iPhone, with a phone-restores-itself backup: "I don't want limitations like that." No Drive sync. No accounts until testers ask for them (Dec 21, replaces a Dec 19 yes): the phone's own backup restores, an anonymous install ID measures retention, and feedback has a name box.
- Feature freeze (Dec 21, full review accepted; loosened by Jonny Dec 23): the new logo and pinned exercise notes ship now (v0.62), and bug fixes go on. The quiz, tutorial, swapping moves, new splits and other features still wait until two strangers have used the app on the web version; what they trip on picks the next build. Check date January 6: if nobody has tested alone by then, the store app's native storage starts anyway.
- Swap a move is free and built (v0.70). Jonny opened the freeze for it on December 29: "We'll go ahead and add that today." The quiz, tutorial, new splits and other features still wait.
- Injury coaching waits until after launch, or until the attorney has looked at it: it moves toward what Google calls a medical app.
- Capacitor is a go (Dec 17). Android is tested first, Apple soon after (Dec 18). A friend's Mac does iPhone builds.
- "It needs to be a fully fledged app before testers" (Dec 17): no testers on the web app. The two people in the stranger test are the one exception.
- "I don't care about the offline pitch." Offline still works; it just isn't sold.
- Export and restore stay, for moving between Android and iPhone. Since v0.67 they are at the top of Settings, always open (before that, hidden under Advanced).
- Calendar shows a mark only on days worked out; tap shows that day's stats. No editing past days, no adding missed workouts (open in the ledger, point 10).
- Day codes (A/B, P1) are gone from every screen; days are named by focus and main lift. Carries are timed sets.
- Free core is never paywalled: split picker, schedule and swap-a-move stay free. Pro is $39.99, one time (Dec 19). An AI coach would only ever be a separate add-on subscription. Nothing for sale during the beta.
- Figures: no paid license. Since v0.69 every move is a video of him or her, picked in the quiz or in Settings (this closes ledger 26).
- Weight tracking is a later phase; when it lands it joins the backup.
- "Each side" reps become a property of the move before any custom program builder.
- Progression (Dec 18, ledger 87 to 89): small lifts earn the jump with reps: isolations 12-15, dumbbell presses and rows 8-12. A stall is reps down two sessions in a row at the same weight (v0.66.2); the fix is the loadable weight nearest 10% off, and the pop-up says the real step. Typed weights are kept as typed.
- Suggest-only (Dec 19, backlog 13 and 16): the app never changes a number for the lifter. It opens on last time's working weight and reps and suggests on a pop-up: up after two sessions at the top (ACSM 2-for-2), a rebuild after a stall, an ease-in after two short working sets (v0.66.2; a lighter set is a warm-up and never counts, Dec 20). No time-off cut: "the best way for this app to react is giving praise for coming back." Welcome back on opening the app after time away, never a count of days. Pop-up wording approved Dec 19 (js/coach-text.js).
- Opening weight (Dec 21, backlog 44): "the issue with the pull-ups today would expand across any exercise." A lifter who opens heavy and backs off opens on the top set: the heaviest weight that got the target reps in at least 2 of the last 3 sessions. One bad day or one lucky set changes nothing. The step up reads the top set; set 2 stays there, and the back-off weight is offered only once reps are missed. Straight sets are unchanged. The Last time card still shows the weight most sets used (backlog 17 needs a mockup first).
- Plate math (Dec 19, backlog 3): barbell suggestions are the bar plus real plate pairs; Settings has a smallest plate, default 5 lb (2.5 kg). Dumbbells keep 5 lb steps.
- Dips and pull-ups at body weight (Dec 19): suggest one more rep, "unless it's on a split day where added weight makes more sense" (power day, low rep target). Session-length nudge (next release): no pop-up when already on Light.
- PH-PPL keeps curls on pull days and tricep work on push days (Dec 18). Other presets had no crossover.
- No dead bugs on any PH-PPL day (Dec 21): "Definitely plank." Plank on Heavy Pull and Back & Core, Side Plank on Calisthenics Push. Dead Bug stays in Add exercise.
- Arnold Split and Bro Split (Dec 21, v0.61, backlog 45): both under Pick my own, never suggested by the quiz. How many days a week is "users choice". Bro always runs muscle reps ("Lock"). The name Arnold Split stays ("Keep it"); raise it at the attorney hour. This replaces the earlier no-body-part-split ruling.
- Fix release (Dec 21, v0.61.1, from the full review): a move opens on the newest session at the same reps, on any day or program. A No to a step up or a rebuild holds for that move and weight for the next 3 workouts of it (`PROGRESSION.noSessions`). A quiz retake has Cancel in place of Skip. An empty weight box on a loaded move asks; a typed 0 saves.
- First iPhone test (Dec 22, v0.61.2): figures, the opening logo and the PR celebration play even with Reduce Motion on. Swipe down closes every sheet. The workout page keeps short names like OHP ("I don't want to shrink the letters"); Tips spells them out. Demo videos from a small pool of channels is a later round of its own.
- Fix release (Dec 22, v0.61.3, before outside testers log real workouts): every move finished or skipped counts as a completed workout. A workout left open 3 hours or more after its last set asks to finish at that set's time and date, or to keep going; it never finishes itself. Body weight moves that start plain (push-ups and the like) keep a weighted and a plain record. A set can be deleted during the workout; a finished workout still can't be edited (ledger 10). Pinch zoom is on.
- Feedback on the recap (Dec 22, v0.61.4): a finished workout asks web testers for feedback, and a button opens an email with the questions in it. An exception to the freeze: "let's definitely ignore the freeze for this one because it should be part of the web app tester procedures." It goes when web testing ends (blank `feedbackEmail` in `js/config.js`); the closed beta gets its own version with a name box.
- Fix release (Dec 22, v0.61.6): End did nothing for a tester who opened FORGE from an email. FORGE asks with its own pop-up now, everywhere it used the browser's.
- Easier to read and start (Dec 22, v0.61.7): a tester found dark mode hard to read, so small print is bigger in both themes and the dark greys are brighter. Start workout is pinned above the tabs on Home, with the sizes above the list ("Build B"), and a slim bar on the right shows there is more below ("a slider on the side to indicate that you can scroll down and see more").
- Fix release (Dec 22, v0.61.8): FORGE's messages are its own pop-ups too, so none can be blocked inside another app. The recap counts a plain record on a move that also has weighted sets. The finish banner plays with Reduce Motion on, like the logo and the PR celebration.
- Fix release (Dec 22, v0.61.9): the button after a move's last set says Next exercise only when there is one to go to. The unused Google Sheets code is out.
- Demo videos (Dec 22, v0.61.10): one set of channels, picked by Jonny. Nuffield Health first, Live Lean TV Daily Exercises second, OPEX Fitness for what neither has. Three moves keep a YouTube search for now; the next look is when more exercises are added.
- New logo and opening strike (Dec 23, v0.62): "This is the new logo and animation!" A glossy raised tile, amber above and cyan below, with a flat black hammer cut out and open into the black line. On the strike the line is white-hot where the hammer lands and darkens outward; the sparks are thick. Turned down on the way: a realistic look, a glossy black hammer, the hammer moved up and closed, a thin light outline.
- Pinned note (Dec 23, v0.62): one per exercise, for things like seat height or which of two machines is better. No note on a routine or a workout: "Can't honestly think of uses for the others." v0.62.1 made the typing box tall enough for a full note.
- Timer only (Dec 24, v0.62.2): holds and carries take their time from the stopwatch. No seconds filled in, no picker until it has run; after that the time can be fixed. "It's one or the other. And I think timing it is the correct thing."
- Button order on a move (Dec 24, v0.62.3): Tips, Demo, Note, Plates. "plates last". Note is last where a move has no Plates.
- Blur behind sheets (Dec 24, v0.62.4): "Soft looks best", picked from a mockup of three strengths, with the sheets about 10% slower. Only the slide-up sheets, not the centred pop-ups.
- Background (Dec 24, v0.63): faint cut-metal triangles, picked from mockups of eleven ("Plain, not strong"; the drift was "too much going on"). Home glows in the color of the workout it shows, a workout is tinted in its own color, "the no color for pages that don't have to do with that day". No setting for it.
- Any workout, any program (Dec 25, v0.64): "Everyone should be able to pick from any workout. List their plan first, but show all the options." A tester on a preset looked for the calisthenics days and couldn't find them; only PH-PPL listed them. The picker now has all 35 days on every program, the rest sorted by type with the plan's name under each. An exception to the freeze. A workout from another plan counts as that day's by default; Back & Core and Kettlebell stay bonuses.
- EZ View (Dec 25, v0.65): a second look for easier reading, bigger text and rounder shapes, after two people found FORGE hard to read. "It's not two apps though, it's a single layout with two painted versions." Classic View stays the default. New people pick one on the first setup screen, people already using it on the What's new card, everyone in Settings under Look (Appearance before v0.67). An exception to the freeze, because he wants to hear which view people like: the feedback email asks and says which one is on. Every styling ruling for both views is in `claude/STYLE_RULES.md`.
- Change order (Dec 25, v0.66): Home has Change order beside Change workout. Drag by the grip, or tap it for up and down; the order is kept for that workout until Reset order. The workout list has the same grips, for that day only. Sets are matched to their move, never to its place in the list ("We will need to change the way that works."). A main lift moved behind something lighter gets a note and is never blocked ("Note is fine."). An exception to the freeze.
- Change order, second pass (Dec 25, v0.66.1): on the workout list the grips show only after Change order is tapped, because "it's too easy to grab and move when you might just want to scroll". A how-to line on both lists, and after each move what moved, with Undo.
- Fix release (Dec 28, v0.66.2): rest beeps line up again after another app paused the sound, or are dropped if the rest is over. "Want to ease in?" never asks after set 1: only after working set 2, when both sets were 2 or more reps under the bottom of the range ("below range"). The usual back-off weight waits for that too. The plateau pop-up needs reps down two sessions in a row at one weight; three steady sessions in range get a nudge up instead ("add nudge"): one more rep, the next weight, or stay. One-sided moves say "each leg" or "each side" in full; a "One set = both legs" line was tried and dropped ("it's redundant"). "Rest" and its time never split across two lines. These replace the first-set rule of Dec 19 and 20 and the three-session stall of Dec 18.
- Settings in folders (Dec 28, v0.67), from Jonny's approved mockup: Back up, Restore and the last backup date always open at the top; then You, Units and plates, Plan, Look, Rest and sound, Help and privacy, one open at a time; Start over alone at the bottom. Clear all data is now Erase everything and start over, and its first pop-up offers "Back up first", which erases nothing; the second "Really?" stays. The next workout is off this page. "See FORGE as a new user" is out of normal Settings; "Start as a new user" stays in the sandbox box.
- Quiz fixes for the testers using it now (Dec 28, v0.67.1), not the new quiz, which still waits: Skip keeps every answer already given and fills the rest with 3 days, New to it and General fitness, so skipping at once lands on Full Body Restart and never opens on a barbell squat day (this replaces Full Body 3 as the Skip program). Age and body weight may be left blank, in the quiz and in Settings. Blank means not set and is never saved as 0 or 180. New to it reads "Just starting, or under a year in".
- New tips (Dec 28, v0.68), a rewrite he asked for before the new figures go in: Setup, The move and Common mistakes in short numbered steps, then notes (easier, harder, stop if). Plain words, the same tip on every plan, layout approved from a mockup. Breathing is not in the tips, "because it effects every exercise": one line on top of every warm-up opens one How to breathe page, which is also in Settings, Help and privacy.
- Back up after an easy day (Dec 28, v0.68.1), Jonny: "Yes, add it". FORGE still opens on last time's weight. When last time was 10% and a loadable step or more lighter than the session before it, one question comes before set 1: "Last time was lighter. Back to 185 lb?" It stays quiet after an accepted rebuild, a missed heavy day, a new goal, a long break, or two lighter sessions in a row, and a No holds for 3 workouts of the move.
- New figures (Dec 28, v0.69): 113 loops and 8 holds he passed one by one, him and her, dark and light, in all five day colors. Painted colors, not tinted by the phone ("Yes, painted"). One angle per move for now; he has said some moves will need a second view. They play with Reduce Motion on, like the drawn ones since v0.61.2. An exception to the freeze.
- Fix release (Dec 28, v0.69.1), from an iPhone check: the opening strike keeps its full length on a slow phone, a figure the phone holds back says TAP TO PLAY where it can be read, and on an iPhone's home screen the tabs are at the bottom ("These should get locked to the bottom"). The look of the strike is unchanged.
- Fix release (Dec 28, v0.69.2): the feedback email called an iPhone an iPad. An Apple phone that says it is a Mac is told apart by its screen size now, and the email says "iPhone or iPad" when the size can't settle it.
- Fix release (Dec 28, v0.69.3), the five worst finds of an outside review, Jonny: "all 5". Undo last restore goes away once a new workout is finished. A second open copy of FORGE can't erase or roll back a workout. No step up on the first time back after 10 days or more off, until one session at the old weight. The plateau pop-up stays quiet while every set is in range, which narrows the v0.66.2 rule. A barbell move under the bar's weight goes up 5 lb (2.5 kg) at a time. Part of it he had only in the review's page, not in the question he answered: a rebuild more than 15% lighter is offered as fewer reps at the same weight instead.
- Fix release (Dec 29, v0.69.4), five small leftovers: a slide-up sheet always takes the color of its workout, and so do Done in Change order and Save note; long pop-ups keep their buttons full size on a very small phone; no em dash in the goal lines; a closed sheet is out of reach for a screen reader.
- Fix release (Dec 29, v0.70.1), Jonny: "Definitely need to look at the trend card. Especially when looking at Heavy vs Volume days too." Whatever says up or down (Trend card, history sheet, PR line, recap) compares only sessions at the same reps, and says so when there are too few. Same reps, not the same day, not overlapping ranges, not an estimated max.
- Small release (Dec 29, v0.70.3, Jonny's yes during the freeze): FORGE saves every answer to a coaching pop-up and the date of every plan change (`forge_answers`), on the phone and in backups. Nothing reads them yet; they are for the coach that learns.
- Fix release (Dec 29, v0.70.2): "Time to add weight" reads the last two sessions at today's reps, so a light day no longer hides two good heavy ones. One session at the old weight comes first after 10 days without a workout, after more than 4 weeks of only other reps, and when a goal was switched and switched back (the last two are Claude's calls).
- Fix release (Dec 29, v0.70.4), Jonny: "YES". Coming back to FORGE looks for a new release and opens it, only on Home with nothing going on. A release that arrives with an old app.js is refused and tried again.
- Fix release (Dec 29, v0.70.5), safer starting weights: building up to a set missed by 2 or more reps opens on the heaviest weight that got the reps (Jonny: every set of the last workout counts); more reps than last time open 10% lighter; explosive push-ups are 2 x 5, not to failure.
- Fix release (Dec 29, v0.70.6): Plates only on moves loaded with plates; a workout that runs past midnight is on the day it was started; Settings says an iPhone's silent switch can mute the rest sound.
- Fix release (Dec 29, v0.70.7), Jonny: "ok". The recap says a heavier top set is up when the volume is down 20% or less, instead of a red volume beside a PR. The Trend card leaves out an easy day, by the same rule as the "Back to 185 lb?" question.
- Fix release (Dec 30, v0.70.8): a phone with the new release saved stayed on the old one after coming back. FORGE now opens it from any tab (the same tab, after a minute away), with What's new or Welcome back on screen, and up to 15 seconds after coming back. Never with anything open, typed or half done.
- Fix release (Dec 30, v0.70.9): on Jonny's phone the PR screen showed its text and sparks but no logo, three times in one workout. Not seen anywhere else, so the cause is a best guess. The logo no longer fades in by itself, and a still one sits behind it on the PR screen and the recap, seen only if a phone doesn't draw the moving one.
- Swap a move (Dec 29, v0.70), from his approved mockup. Swap sits where Demo was ("agreed"), the demo video stays in Tips; also from a tap on a row on Home, and offered on the second skip in a row. Up to four of the closest moves, each with one line on why and the lifter's own last time. "Give them the choice when they make the swap. this time or going forward." The plan's sets and effort stay, reps are the plan's where they make sense on the new move, and the weight comes from that move's own history, never a guess. Sets already done stay under the move they were done on. From now on covers every workout in the plan with that move (Claude's default, told to him). Moves can be taken off the plan, and everything is undone in Settings, Plan.
- List, no emojis, Dark or Light (Dec 25, v0.66): the back arrow in a workout says List; "Ya, no emojis please."; Match phone is out of Appearance ("Yes, cut it"), and a phone that was on it keeps the look it had.
- Save set is locked to the bottom of the workout screen, in both views (Dec 25, v0.65); only the rest scrolls. Next exercise and Add a set are not locked. On a short phone everything above it is a little tighter so the timer stays in view.
- One link for everyone (Dec 25): "We are no longer updating the other copies." Everyone uses the main link. This replaces the rule that one copy waited for its own go.
- Rest presets (Dec 21, v0.59): Settings has Short, Recommended and Long, a set-and-forget preference kept apart from session length. Short is FORGE's original timers, Recommended the bottom of the researched range, Long the top: 2 to 5 min on weighted compounds at 6 reps or fewer, 90 s to 3 min on other compounds, 1 to 2 min on small lifts. New phones start on Recommended, phones in use stay on Short. No supersets for now.
- Before launch: "users will find them confusing" (old day names and calendar codes); the codes are already off screen.

## Working rules

- Main is protected. Every change is a pull request on a `claude/` branch; Jonny merges it himself. The `smoke` check must pass.
- Two-release cap: no more than two feature releases out before Jonny checks one on his phone. Fixes are exempt.
- Each release bumps `CACHE_VERSION` in `sw.js`, the matching `?v=` on every css and js line of `index.html`, and `APP_VERSION` in `js/app.js`, adds a What's new entry when a user would notice, and updates this page and `FORGE_STATE.md`. The release log, `claude/FORGE_HISTORY.md` in the Claude Project, gets its entry in the same session (it once missed everything from v0.47 to v0.64).
- Never hand-edit `js/figures.js`, `js/moves.js` or `css/figures.css`. They are built from `claude/figures-src/`. `js/logo.js` and the icons are built from `claude/logo-src/`.
- Forge-Uncle and Forge-JonnyBo are retired (Dec 25). Never update, sync or test them. Everyone is on the main link and gets every release when Jonny merges it.
- Neon spend cap: $15 a month through Dec 31, 2026, then $8.50. Every consult is reported to Jonny, even one that changed nothing.

## Small open items

- A domain and a one-page site for the store listing's privacy policy and support link, added at listing time. Not a data move (ledger 37).
- The web app stays up for the people testing on its link. In Phase 2 Jonny moves to the Android internal test build by backup and restore, the first real test of restore.

## Open questions waiting on Jonny

- Rulings on the plan points (1 to 24), the whole-app points (25 to 48), the data-layer points (49 to 67) and the program engine points (68 to 86) in `claude/REVIEW_LEDGER.md`, except the ones marked done or ruled there.
- Money line in the charter: Apple's $99 a year and the attorney hour are not in it yet.
- Whether beta testers get Pro free.

## File map

| File | What it is |
|---|---|
| `index.html` | Page shell: splash, panels; loads the scripts below |
| `js/config.js` | The owner's name and the switch for the web testers' feedback button |
| `js/data.js` | `MOVES` (each exercise once: name, video, muscles, equipment), the library, cardio machines |
| `js/tips.js` | `MOVE_TIPS` (one per move, same ids) and `BREATHING`, the How to breathe page (v0.68) |
| `js/programs.js` | Program format, goals, quiz goals, warmups, the six presets, `buildProgram()` and `applyProgram()` |
| `js/disk.js` | The one place saved data goes in and out: `localStorage` in the browser, files inside the store app. Read `claude/STORE_STORAGE.md` before changing it or the shape of anything saved |
| `js/swaps.js` | Which moves stand in for which, and the line beside each (v0.70) |
| `js/app.js` | Everything the app does: state, `Store` (most storage reads and writes; `programs.js` and the sandbox read localStorage directly), screens, logging, records, calendar, backup, sandbox. About 5,500 lines |
| `js/logo.js`, `*.png` icons, the logo shapes in `index.html` | The logo and its hammer swing (v0.62). Built by `claude/logo-src/build.py`, never hand-edited |
| `figs/`, `js/figplay.js`, `js/figlist.js` | The figures (v0.69): videos and stills, the player, and the generated list of cue words and tempo |
| `js/figures.js`, `js/moves.js`, `css/figures.css` | The drawn figures before v0.69. The two scripts are no longer loaded; the css still styles the panel. Built output, never hand-edited |
| `claude/figures-src/` | Figure source and generator (`build.py`) |
| `css/styles.css`, `css/icons.css` | Look and icons. Text sizes come from the size list near the top (v0.65) |
| `css/ez.css` | EZ View: its own size list and shapes, loaded last (v0.65) |
| `claude/STYLE_RULES.md` | The style rules for both views. Read before any change to a screen |
| `sw.js` | Service worker (v0.61.1): the app opens from the copy on the phone, a new release downloads whole behind it and shows on the second open, or on coming back to FORGE with nothing going on (v0.70.4, v0.70.8). Phones update only when `CACHE_VERSION` changes |
| `manifest.json`, icons, `fonts/` | Install details and bundled fonts |
| `tests/*.spec.js` | Playwright tests: smoke, backup, program, quiz, calendar, units, bodyweight, carry, v052 fixes, v053 progression and arm moves, one file per release since |
| `.github/workflows/smoke.yml` | Runs the tests on every pull request |

Storage keys (`forge_` prefix): `logs` (source of truth), `prs`, `settings`, `completedDays` (rebuilt from logs each boot), `activeWorkout`, `lastBackup`, `seenRelease`, `coachNo` (weight suggestions turned down, v0.61.1; not in backups), `notes` (one pinned note per move id, v0.62; in backups), `dayOrder` (the lifter's own order per workout, v0.66; in backups), `swaps` (moves swapped from now on, v0.70; in backups), `todaySwaps` (Just today from Home, v0.70; not in backups). Weights are stored in lb and converted for display. Full shapes are in `FORGE_STATE.md`, State shape.

## For a Neon consult

Attach this page and the ledger every time, plus the charter for plan questions and only the code files the question touches. Ask for numbering that continues the ledger. Hostile is the point, but a claim about the code must quote the code.
