# FORGE review ledger

Every point an outside review has raised, Claude's take on it, and Jonny's ruling. A new review continues the numbering and must not re-raise a point already here unless it brings new evidence.

Rulings are filled in only from Jonny's own words, with the date. Claude's take is advice, not a ruling.

Status: `awaiting ruling`, `accepted`, `rejected`, `done`, `superseded`.

## Review 1: plans (Neon, Dec 18, 2026)

Source: Gemini 4 Neon, REVIEW mode, high thinking. It read decisions, the charter and the Phase 3 Capacitor plan only (not the launch plan, README or code). Full text: Jonny's project files, `forge/gemini-review/neon_plans_review.md`.

Re-weighed the same day after Jonny's call that testers only get the store app (Capacitor before the closed beta). "Weight" is how much the point matters under that order.

| # | Point (short) | Claude's take | Weight | Status | Jonny's ruling |
|---|---|---|---|---|---|
| 1 | Scope, cost and the agent-team overhead swamp 5 to 6 hours a week before any stranger uses it | Partly agree: the roles are mostly on paper; the real cost is iOS and store work before the first tester | Heavier | awaiting ruling | |
| 2 | Beta on a web app loses iPhone testers' data (Safari clears storage) | Agreed, then made moot: no web testers | Mostly gone | awaiting ruling | |
| 3 | 33% week-4 retention from cold recruiting is unsupported | Push back on "fantasy", agree it is a guess: 5 of 15 is a small-number target, not a rate | Same | awaiting ruling | |
| 4 | No account means the week-4 metric can't be measured | Agree: analytics must count logged workouts per install, not visits | Partly eased by store installs | awaiting ruling | |
| 5 | Capacitor does not back up web storage on its own; phone-swap restore needs native storage | Agree, the biggest one | Heavier, blocks the first tester | awaiting ruling | |
| 6 | Claude said yes to both platforms with auto-restore instead of pushing back | Partly agree: the trade was not spelled out in hours | Heavier | awaiting ruling | |
| 7 | Charter shields the agent team from blame | Partly agree: the line should say the team gets cut too if it eats his time | Same | awaiting ruling | |
| 8 | A friend's Mac is not an iPhone build pipeline | Partly agree: fine for TestFlight, needs a plan (cloud Mac build) before the App Store | Heavier | awaiting ruling | |
| 9 | Haptics and notifications may not clear Apple's minimum-functionality rule | Partly agree: real risk; native storage, notifications and offline help, but plan for one rejection | Heavier | awaiting ruling | |
| 10 | No editing past workouts: one typo corrupts the proof of progress | Agree: code confirms a finished workout can't be edited | Same | awaiting ruling | |
| 11 | Web testers won't make Google Play's 12-tester gate | Agree, then made moot: the beta is the Play closed test | Mostly gone | awaiting ruling | |
| 12 | One friend finishing one workout proves little | Agree: add a second, colder tester and a week-2 check | Same | awaiting ruling | |
| 13 | Money line leaves out Apple's $99 a year and the attorney hour | Agree | Heavier | awaiting ruling | |
| 14 | Weight-loss warnings and "under-fuelling" flags read as health advice | Partly agree: word them as observations, no advice | Same | awaiting ruling | |
| 15 | Quiz asks male or female while the female figure isn't drawn | Agree. Corrected Dec 18: I said the quiz explains this, but only Settings does (see 26) | Same | awaiting ruling | |
| 16 | Keeping a crowded name while the attorney hour waits | Partly agree: move the attorney hour before the store listing | Same | awaiting ruling | |
| 17 | $19.99 one-time Pro won't cover costs against free rivals | Partly agree: price is open; it is a learning run | Same | awaiting ruling | |
| 18 | Dropping the offline pitch keeps the downsides of local-only data | Push back: local-only is the privacy pitch, offline just isn't sold | Same | awaiting ruling | |
| 19 | No storage rewrite or phone-swap test before building on Capacitor | Agree, same root as 5: do a restore spike first | Heavier | awaiting ruling | |
| 20 | Trademark check comes two phases too late | Partly agree: before the store listing is enough | Heavier | awaiting ruling | |
| 21 | Confusing day names and no past-workout editing before the stranger test | Agree on editing; day names are already fixed (v0.48) | Same | awaiting ruling | |
| 22 | Moving to an own domain orphans web storage | Push back: the launch plan has a guided move; matters less with the store app | Mostly gone | awaiting ruling | |
| 23 | No backup recruiting channel if Reddit says no | Push back: the launch plan lists other channels; Neon didn't see it | Same | awaiting ruling | |
| 24 | Charter says the quiz asks equipment; decisions say that is deferred | Agree: one of the two needs fixing | Heavier | awaiting ruling | |

## Review 2: whole app (Neon, Dec 18, 2026)

Source: Gemini 4 Neon, REVIEW mode, high thinking. It read this ledger, the brief, the charter, `js/app.js`, `js/programs.js`, `js/data.js`, `sw.js`, `index.html` and two tests, from PR #40's branch. Not the generated figure files. The answer ran out of room partway through point 48, so its closing confidence line is missing. Full text: Jonny's project files, `forge/gemini-review/neon_whole_app_review.md`.

"When" says when it has to be fixed: before Phase 2 is done, before testers, or small.

| # | Point (short) | Claude's take | When | Status | Jonny's ruling |
|---|---|---|---|---|---|
| 25 | Fatal flaw: the app can't just be wrapped. Storage is read at load time, the service worker would fight the store build, browser pop-ups, no sound when the phone locks, backup download fails inside the app | Agree in substance, checked: Phase 2 is a storage and startup rewrite, not a wrap. The App Store rejection claim over the pop-ups is overstated, but they should go native anyway | Phase 2 | awaiting ruling | |
| 26 | The quiz doesn't say the female figure isn't drawn; Claude said it did | Agree, checked. My mistake: the note is only in Settings | Before testers | awaiting ruling | |
| 27 | Switching lb to kg and back changes body weight (180 becomes 179.897) | Agree, checked in `setUnits()` | Small | awaiting ruling | |
| 28 | Rest timer tones stop when the phone locks; vibrate doesn't exist on iPhone | Agree: needs native notifications in the store app | Phase 2 | awaiting ruling | |
| 29 | App text promises "delete a workout", which doesn't exist | Agree, checked: two places | Small | awaiting ruling | |
| 30 | Brief's file map was wrong | Half right: `app.js` is 5,515 lines, not 1,560; the storage wording was wrong and is fixed | Done in PR #40 | done | |
| 31 | Backup test's version check proves nothing | Agree | Small | awaiting ruling | |
| 32 | Home backup nudge returns while export is hidden; in the store app a failed download still counts as backed up | Partly: the nudge waits on the Capacitor call by your choice; the false "backed up" is real | Phase 2 | awaiting ruling | |
| 33 | Logging a plain bodyweight set after a weighted one wipes the weighted record (and the reverse) | Likely real from the code; prove with a test before the fix | Before testers | awaiting ruling | |
| 34 | Switching goal recolors and re-reads past workouts of other programs | Partly: plausible, needs a test; the custom-program half is about code not built yet | Before testers | awaiting ruling | |
| 35 | Quiz skips units and body weight, so a kg lifter starts in lb at 180 lb | Agree on units and body weight. The "figure never used" claim needs a check (only one figure exists today) | Before testers | awaiting ruling | |
| 36 | 60 to 70 second rest on heavy main lifts is too short for lifters over 40 | Partly: short for heavy 5s, "unsafe" is overstated; your call on longer rest for main lifts | Before testers | awaiting ruling | |
| 37 | Own domain in Phase 1 no longer makes sense with store-only testers | Agree; it's a charter line, so your call | Your call | awaiting ruling | |
| 38 | Timed carries vanish from history, trends and recaps; a longer carry shows "+0 reps" | Agree, checked: their sets store 0 reps and history drops 0-rep sets | Before testers | awaiting ruling | |
| 39 | A storage error or a bad backup file can freeze the app on the splash screen | Agree; the freeze is the worst part | Phase 2 | awaiting ruling | |
| 40 | A workout left open across an app update can log sets to the wrong move | Agree; matters from the first store update | Phase 2 | awaiting ruling | |
| 41 | Move names and links go into the page unescaped | Partly: low risk with built-in data, real once backups or custom moves carry text | Phase 2 | awaiting ruling | |
| 42 | History says "lb moved" on kg phones | Agree, checked | Small | awaiting ruling | |
| 43 | Double tap on a panel can leave the app; no Android back button handling | Agree; the back button is a must for the Android build | Phase 2 | awaiting ruling | |
| 44 | Clear all data leaves units and size showing the old values until restart | Agree | Small | awaiting ruling | |
| 45 | Tests skip the fresh-install quiz, phones and iPhone, and missed 27, 33, 38, 42 | Agree | Phase 2 | awaiting ruling | |
| 46 | No schema version on stored data; your Sheets sync and the uncle's switch still sit in the shared code | Agree: a schema version should land with native storage | Phase 2 | awaiting ruling | |
| 47 | Still your PH-PPL app with a quiz in front: Power/Hypertrophy splash, calendar key built for your split, tips that mention your days, the presets have no alternates | Mostly agree; whether the presets get alternates is a product call | Before testers | awaiting ruling | |
| 48 | Pinch-to-zoom is switched off, which hurts an over-40 audience (answer cut off here) | Agree | Small | awaiting ruling | |

## Review 3: data layer (Neon, Dec 18, 2026), failed

High thinking used the whole 32,768-token budget and left room for one sentence. Only point 49 came back, cut off. A narrower retry on storage and backup alone also spent the whole budget thinking and returned nothing. Full record: `forge/gemini-review/neon_data_layer_review.md`. To be rerun once the connector allows a bigger budget.

| # | Point (short) | Claude's take | When | Status | Jonny's ruling |
|---|---|---|---|---|---|
| 49 | If saved workouts ever fail to read, the app treats them as empty, and the next finished workout saves over the whole history | Agree, checked: `Store.get()` returns nothing on a read error and `saveWorkoutToStorage()` then writes the new list. Rare on today's storage, must be impossible in Phase 2 | Phase 2 | awaiting ruling | |
