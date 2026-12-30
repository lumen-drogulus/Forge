# FORGE review ledger

This is a record of rulings, not a to-do list. Open work lives in Jonny's backlog, whatever a status here says.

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
| 10 | No editing past workouts: one typo corrupts the proof of progress | Agree: code confirms a finished workout can't be edited | Same | awaiting ruling | v0.61.3: a set can be deleted during the workout. Editing a finished one is still open |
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
| 27 | Switching lb to kg and back changes body weight (180 becomes 179.897) | Agree, checked in `setUnits()` | Small | done (v0.52, PR #41) | Fix release, ruled by Jonny Dec 18 ("Your choice on next"; Claude picked the scope) |
| 28 | Rest timer tones stop when the phone locks; vibrate doesn't exist on iPhone | Agree: needs native notifications in the store app | Phase 2 | awaiting ruling | |
| 29 | App text promises "delete a workout", which doesn't exist | Agree, checked: two places | Small | done (v0.52, PR #41) | Fix release, ruled by Jonny Dec 18 ("Your choice on next"; Claude picked the scope) |
| 30 | Brief's file map was wrong | Half right: `app.js` is 5,515 lines, not 1,560; the storage wording was wrong and is fixed | Done in PR #40 | done | |
| 31 | Backup test's version check proves nothing | Agree | Small | awaiting ruling | |
| 32 | Home backup nudge returns while export is hidden; in the store app a failed download still counts as backed up | Partly: the nudge waits on the Capacitor call by your choice; the false "backed up" is real | Phase 2 | awaiting ruling | |
| 33 | Logging a plain bodyweight set after a weighted one wipes the weighted record (and the reverse) | Likely real from the code; prove with a test before the fix | Before testers | done (v0.61.3) | Both records are kept; one already wiped comes back from the log |
| 34 | Switching goal recolors and re-reads past workouts of other programs | Partly: plausible, needs a test; the custom-program half is about code not built yet | Before testers | awaiting ruling | |
| 35 | Quiz skips units and body weight, so a kg lifter starts in lb at 180 lb | Agree on units and body weight. The "figure never used" claim needs a check (only one figure exists today) | Before testers | done (v0.55), except the figure | The quiz asks units, age and body weight. The female figure is a later phase. Checked in the code Dec 21 |
| 36 | 60 to 70 second rest on heavy main lifts is too short for lifters over 40 | Partly: short for heavy 5s, "unsafe" is overstated; your call on longer rest for main lifts | Before testers | done (v0.59, Jonny Dec 21: rest presets; new phones start on Recommended) | |
| 37 | Own domain in Phase 1 no longer makes sense with store-only testers | Agree; it's a charter line, so your call. Suggested: drop the move, add a domain and one-page site for the store listing at listing time | Your call | ruled Dec 18 | "Ok your choice works" (Dec 18): domain move dropped from Phase 1; listing domain is a small open item |
| 38 | Timed carries vanish from history, trends and recaps; a longer carry shows "+0 reps" | Agree, checked: their sets store 0 reps and history drops 0-rep sets | Before testers | done (v0.52, PR #41) | Fix release, ruled by Jonny Dec 18 ("Your choice on next"; Claude picked the scope) |
| 39 | A storage error or a bad backup file can freeze the app on the splash screen | Agree; the freeze is the worst part | Phase 2 | awaiting ruling | |
| 40 | A workout left open across an app update can log sets to the wrong move | Agree; matters from the first store update | Phase 2 | awaiting ruling | |
| 41 | Move names and links go into the page unescaped | Partly: low risk with built-in data, real once backups or custom moves carry text | Phase 2 | awaiting ruling | |
| 42 | History says "lb moved" on kg phones | Agree, checked | Small | done (v0.52, PR #41) | Fix release, ruled by Jonny Dec 18 ("Your choice on next"; Claude picked the scope) |
| 43 | Double tap on a panel can leave the app; no Android back button handling | Agree; the back button is a must for the Android build | Phase 2 | awaiting ruling | |
| 44 | Clear all data leaves units and size showing the old values until restart | Agree | Small | done (v0.61.3) | |
| 45 | Tests skip the fresh-install quiz, phones and iPhone, and missed 27, 33, 38, 42 | Agree | Phase 2 | awaiting ruling | |
| 46 | No schema version on stored data; your Sheets sync and the second copy's dumbbell switch still sit in the shared code | Agree: a schema version should land with native storage. The Sheets sync is out since v0.61.9 | Phase 2 | awaiting ruling | |
| 47 | Still your PH-PPL app with a quiz in front: Power/Hypertrophy splash, calendar key built for your split, tips that mention your days, the presets have no alternates | Mostly agree; whether the presets get alternates is a product call | Before testers | awaiting ruling | |
| 48 | Pinch-to-zoom is switched off, which hurts an over-40 audience (answer cut off here) | Agree | Small | done (v0.61.3) | Double-tap zoom stays off (105) |

## Review 3: data layer (Neon, Dec 18, 2026), failed

High thinking used the whole 32,768-token budget and left room for one sentence. Only point 49 came back, cut off. A narrower retry on storage and backup alone also spent the whole budget thinking and returned nothing. Full record: `forge/gemini-review/neon_data_layer_review.md`. Rerun with more room as Review 4 below.

| # | Point (short) | Claude's take | When | Status | Jonny's ruling |
|---|---|---|---|---|---|
| 49 | If saved workouts ever fail to read, the app treats them as empty, and the next finished workout saves over the whole history | Agree, checked: `Store.get()` returns nothing on a read error and `saveWorkoutToStorage()` then writes the new list. Rare on today's storage, must be impossible in Phase 2. v0.52 (PR #41) guards it where it meets 50: an unreadable list is copied aside and saving stops until it reads | Phase 2 | awaiting ruling | |

## Review 4: data layer rerun (Neon, Dec 18, 2026, high thinking, 65,536 tokens of room)

Covers storage, backup, migrations and units. 18 points, $0.85. Raw answer: `forge/gemini-review/neon_data_layer_review_raw.md`. Point 49 above is part of the same finding as 50.

| # | Point (short) | Claude's take | When | Status | Jonny's ruling |
|---|---|---|---|---|---|
| 50 | Fatal flaw: Complete marks the workout done before it saves, so a failed save lets the next screen lock delete the only copy. Restoring a backup overwrites live data before checking it, with no way back | Agree, checked: `workoutPhase = 'complete'` is set one line before the save, and `importData()` writes before its migrations run | Before testers | done (v0.52, PR #41) | Fix release, ruled by Jonny Dec 18 ("Your choice on next"; Claude picked the scope) |
| 51 | History, recaps and charts rank kg lifts on numbers rounded to 0.1 kg, so two different lifts can tie | Partly: real, but small in practice | Phase 2 | awaiting ruling | |
| 52 | Workouts aren't truly the one source of truth: manual calendar entries have no workout behind them, and records are written during an unfinished workout, so a dropped workout leaves a record behind | Agree | Phase 2 | awaiting ruling | |
| 53 | "A backup holds everything" overstates it: an open workout, the last-backup date and What's new aren't in it | Partly: the wording should change; the missing pieces are minor | Small | awaiting ruling | |
| 54 | The bodyweight test passes only because one number is bigger; an assisted set beside a free set can take over Last time | Likely; needs a test that fails today | Before testers | awaiting ruling | |
| 55 | Added or assisted weight and per-hand sets are read back from the rounded display text, so 1.25 kg comes back as 1.3 and records lose the exact number | Agree | Phase 2 | awaiting ruling | |
| 56 | Reading the display text as the data format breaks the day that text changes | Agree; same fix as 55 | Phase 2 | awaiting ruling | |
| 57 | Rebuilding records uses the move's current weight mode, so switching a move back to plain bodyweight can delete its weighted record | Agree; new evidence for 33, needs a test | Before testers | done (v0.61.3) | A rebuild works out both records, whatever the move is set to |
| 58 | Workouts dated after today drop off the calendar, which can happen after flying west | Partly: checked the filter; rare, but the loss is permanent for manual entries | Phase 2 | awaiting ruling | |
| 59 | A quick double tap on Complete can save the workout twice; sessions are matched by their finish time | Agree | Before testers | done (v0.52, PR #41) | Fix release, ruled by Jonny Dec 18 ("Your choice on next"; Claude picked the scope) |
| 60 | If the sandbox can't start, the app opens on real data with no warning | Agree, checked | Small | awaiting ruling | |
| 61 | Restoring a backup keeps an open workout and doesn't rebuild records | Agree; new evidence for 39 | Phase 2 | awaiting ruling | |
| 62 | An old migration lowers workout size whenever a setting is missing | Needs a check | Small | awaiting ruling | |
| 63 | Negative body weight is accepted, and pressing Save in Settings on a kg phone drifts body weight | Agree, checked `saveSettings()`; new evidence for 27 | Before testers | done (v0.52, PR #41) | Fix release, ruled by Jonny Dec 18 ("Your choice on next"; Claude picked the scope) |
| 64 | The quiz flag is set before a restore finishes, so a restore can be followed by the quiz overwriting the program | Agree; matters once storage is async in Phase 2 | Phase 2 | awaiting ruling | |
| 65 | Rebuilt records get today's date when a set has no time stamp; the list of per-hand moves is fixed at load | Partly | Phase 2 | awaiting ruling | |
| 66 | The Phase 2 storage plan is missing: fail-closed load, one file with queued writes, an immediate save per set, real phone restore tests, snapshots before migrations | Mostly agree; it fairly calls "Rare on today's storage" in 49 wishful | Phase 2 | awaiting ruling | v0.61.3: a failed save now says so at once. The storage plan itself is Phase 2 |
| 67 | Eight testable rules for Phase 2 storage (versioned file, safe write order with a spare copy, save before the screen moves on, sets that describe themselves, migrations on a copy, all-or-nothing restore, a tested phone restore, a sandbox that never touches real data) | Mostly agree; a good checklist for the native storage work | Phase 2 | awaiting ruling | |

## Review 5: program engine (Neon, Dec 18, 2026, high thinking, 65,536 tokens of room)

Covers programs.js, data.js, the quiz, cycle order, prescriptions and prefill. 19 points, $0.90. Full record: `forge/gemini-review/neon_program_engine_review.md`.

| # | Point (short) | Claude's take | When | Status | Jonny's ruling |
|---|---|---|---|---|---|
| 68 | Fatal flaw: no progression. Reps open at the bottom of the range every session, weight prefill ignores rep range and time off, so a goal switch or a month away replays the old heavy weight. RPE and warm-up sets are never explained | Agree, checked: `getDefaultReps("8-12")` returns 8 and Last time takes the heaviest past weight with no date check. This is the biggest gap for strangers | Before testers | done (v0.52, PR #41) | Fix release, ruled by Jonny Dec 18 ("Your choice on next"; Claude picked the scope) |
| 69 | "The new program starts at its first day" is false when you switch back to a program used before; it resumes mid-cycle | Agree, checked `deriveCycleIndex()` | Before testers | done (v0.52, PR #41) | Fix release, ruled by Jonny Dec 18 ("Your choice on next"; Claude picked the scope) |
| 70 | The quiz's Pick my own screen says your goal sets the reps on every program, but PH-PPL ignores the goal | Agree; PH-PPL should drop out of the stranger quiz or carry its own note | Before testers | done (v0.61, PR #55) | The list now names the programs that keep their own reps. Checked in the code Dec 21 |
| 71 | The brief and code comments call the program format ready for custom programs and equipment checks, and my takes on 34 and 36 went easy | Partly: "done" meant shipped, not future-proof; fair on 36 given 75 | Note | awaiting ruling | |
| 72 | Program and quiz tests check the data shape and happy paths, and miss the bugs in 69, 73 to 81 | Agree | Before testers | awaiting ruling | |
| 73 | Swapping today's day for the next one serves that same day again next time and skips the original | Agree, checked: the swap stores today's slot, so the cycle moves one past it, to the day just done | Before testers | done (v0.52, PR #41) | Fix release, ruled by Jonny Dec 18 ("Your choice on next"; Claude picked the scope) |
| 74 | The quiz gives "New to it" barbell lifts at 3 days while "Coming back" gets the 2-day machine restart; new lifters at 4 to 6 days go straight to barbell splits; Skip lands on barbell Full Body 3 | Agree it's backwards at 3 days, checked `quizProgram()`; the rest is a product call | Before testers | done (v0.52, PR #41) | Fix release, ruled by Jonny Dec 18 ("Your choice on next"; Claude picked the scope) |
| 75 | Goal templates stamped on every day: high-rep deadlifts and front squats at RPE 8-9 on 60 s rest, RPE 9 for beginners on Get stronger, Pull day uses the pressing warm-up, tips that contradict the goal | Agree; builds past 36 | Before testers | awaiting ruling | |
| 76 | Add exercise can pull PH-PPL's to-failure and timed versions onto another program, and shows one rep scheme then adds another | Agree, checked `allMoveDefs()` searches other programs before the clean library | Before testers | awaiting ruling | |
| 77 | Leaving the recap through the bottom tabs leaves the finished workout showing as In progress and blocks Change program until you tap Done | Likely, checked `completeWorkout()` never clears it; needs a phone check | Before testers | done (v0.61.1, PR #56) | Dec 21, on the fix release: "start the bug fixes" |
| 78 | Picking the scheduled day again after trying another leaves it marked Swapped in | Agree, checked the picker | Small | awaiting ruling | |
| 79 | Retake the quiz has no cancel, and Skip replaces your program with Full Body 3 | Agree | Small | done (v0.61.1, PR #56) | Dec 21, on the fix release: "start the bug fixes" |
| 80 | Changing program or goal resets saved assist/added modes until restart, which can wipe a weighted record | Agree; new evidence for 33 | Before testers | done (v0.61.3) | Checked with a program change and a goal change |
| 81 | Smaller bugs: Last time mixes the heaviest weight with the last set's reps; skipping one move blocks Complete; "max ea" opens at 0 reps; 0-lb core moves never show progress | Agree, checked the first two | Before testers | awaiting ruling | Skipping is done (v0.61.3), Last time was done in v0.55. Still open: "max ea" opens at 0 reps, 0 lb core moves never show progress |
| 82 | Swap-a-move will break: moves matched by position, no movement patterns on moves, days named after a move, timed moves given rep counts after a swap | Agree; this is the design list for swap-a-move | Before swap-a-move | awaiting ruling | |
| 83 | Equipment question: every stranger preset needs a full commercial gym, 17 machines share one tag, some moves mis-tagged, no dumbbell-only or bodyweight plan | Agree; the equipment question needs new presets, not just a filter | Before the equipment question | awaiting ruling | |
| 84 | Custom builder will break: programs hard-coded, sessions dropped when a day disappears, load errors crash the app, Light can serve more moves than Normal | Agree; Phase 5 or later | Before the builder | awaiting ruling | |
| 85 | New evidence for 34 (recaps re-graded by today's goal) and 47 (fresh install shows PH-PPL behind the splash) | Agree | See 34, 47 | awaiting ruling | |
| 86 | Premise: six fixed splits plus a quiz isn't guidance. Strangers quit over starting weight, when to add weight, swaps and coming back after time off | Mostly agree: progression and ramp-back matter more than more splits | Your call | awaiting ruling | |

## Review 6: progression weak spots (Neon, Dec 18, 2026, medium thinking)

Source: a Collaborate consult from the Forge channel on three weak spots in v0.52's double progression. Cost $0.04.

| # | Point (short) | Claude's take | Weight | Status | Jonny's ruling |
|---|---|---|---|---|---|
| 87 | Small lifts: a 5 lb step is a big jump on a light curl, but percentage steps give weights nobody can load. Keep 5 lb and widen the ranges (12-15 raises and curls, 8-12 dumbbell presses and rows) | Agree, Neon's fix beat a scaled step | Before testers | done (v0.53, PR #43) | Dec 18: "All good. Some gyms may have 2.5's but it's not common. As long as they can type it in, it should be fine." |
| 88 | No deload. A stall is 3 sessions in a row at the same weight with no gain in total reps; then 10% off, rounded to a loadable weight, and rebuild | Agree, better than "two bad sessions" | Before testers | done (v0.53, PR #43) | Dec 18: "All good". Changed in v0.66.2 (Dec 28): a stall is reps down two sessions in a row, and steady sessions get a nudge up |
| 89 | One short set (10, 10, 9) holds the weight: keep the strict gate | Agree | Same | done (unchanged, v0.52 already strict) | Dec 18: "All good" |

## Review 7: v0.53 code review (Neon, Dec 18, 2026, medium thinking, PR #43)

Source: REVIEW mode on the PR's commit (brief, ledger, programs.js, app.js, both test files). Cost $0.73.

| # | Point (short) | Claude's take | Weight | Status | Jonny's ruling |
|---|---|---|---|---|---|
| 90 | Stall counted all sets in total: a 3-set day against a 4-set day (lateral raises on Heavy and Volume Push), warm-ups or an added set fake a stall | Agree, a real bug. Now per set, at the top weight only | Blocker | done (v0.53, PR #43) | |
| 91 | Deload rounding skipped a step on odd weights (14 lb to 5, 7 kg to 2.5) or gave up (10 lb on kg) | Agree. Now the step mark just below | Blocker | done (v0.53, PR #43) | |
| 92 | Step up from under one step (2.5 lb) went to 7.5, not 5 | Agree, from v0.52. Now the next step mark | Small | done (v0.53, PR #43) | |
| 93 | Realign path dereferences an empty log row | Agree in principle (rows are never empty today); guarded | Small | done (v0.53, PR #43) | |
| 94 | Logs from before v0.52 (no range saved) switch the stall rule off | Agree. Same reps-fit check as rule 1 | Before testers | done (v0.53, PR #43) | |
| 95 | Library copies (Add exercise) skipped the small-lift ranges | Agree; library copies follow them now | Small | done (v0.53, PR #43) | |
| 96 | Note said "Up 5 lb" on 17.5 to 20 | Agree; the note names the new weight instead | Small | done (v0.53, PR #43) | |
| 97 | What's new left out some widened moves | Agree; face pulls added. Leg curls and extensions taken off the list instead (see 101) | Small | done (v0.53, PR #43) | |
| 98 | Tests missed multi-day stalls, precedence, bodyweight, old logs, odd weights, finishing a realigned workout | Agree; all added | Same | done (v0.53, PR #43) | |
| 99 | Program tests never checked "ea" kept on a rewrite, non-rep schemes, or the library | Agree; added | Small | done (v0.53, PR #43) | |
| 100 | "No session beats the first" deloads after one bad day you bounce back from (18, 17, 18) | Agree. Now no gain from one session to the next, twice running, which is what "one rough week shouldn't reset him" meant | Before testers | done (v0.53, PR #43) | |
| 101 | The rule also hits heavy lifts: leg curls and extensions on machine stacks, barbell curls 8 to 12-15 on Heavy Pull, dumbbell main presses 8-12 on Get stronger | Agree on leg machines (taken off). Barbell curls and dumbbell presses stay as Jonny's rule names them; his call | Your call | awaiting ruling | |
| 102 | Volume Push has no tier 3 moves now: Extended is the same as Normal | Agree; needs a push move added or leave it | Your call | done (v0.57.2, PR #51) | Extended has two more push moves. Checked in the code Dec 21 |
| 103 | Weighted dips and pull-ups never step up, deload or take the time-off cut on their added load | Agree, from v0.52 (bodyweight moves get the reps part only) | Before testers | done (v0.55) | Step-ups follow the added weight. No deload on it by design, and the time-off cut is gone for every move. Checked in the code Dec 21 |

## Outside test 1: an iPhone tester (Dec 21, 2026)

Source: someone who works out often and had never used FORGE set it up as a new user on an iPhone and clicked through one whole workout, no real lifting. Jonny was in the room, so it doesn't count as one of the two stranger tests. His rulings are from the call that night and his "Yes, start building" (Dec 22).

| # | Point (short) | Claude's take | Weight | Status | Jonny's ruling |
|---|---|---|---|---|---|
| 104 | Figures stood still until tapped; the opening logo and the PR screen lit the bar with no hammer and no sparks | The code does exactly this with the phone's Reduce Motion setting on. Not confirmed on that phone | Before the next tester | done (v0.61.2) | Dec 22: they play no matter what. "It just looks bad" without |
| 105 | Fast taps on + zoomed the page | Safari's double-tap zoom, never seen on Android | Before the next tester | done (v0.61.2) | Dec 22: fix it |
| 106 | Swiped down on Tips to close it; nothing happened | Every iPhone app does this | Before the next tester | done (v0.61.2) | Dec 22: yes, every sheet |
| 107 | Didn't know what OHP means | The full name doesn't fit the workout page at that size | Small | done (v0.61.2) | Dec 22: spell it out in Tips only, "I don't want to shrink the letters" |
| 108 | The Explosive Push-Ups video opened with an error | The video is gone; five others were too. All six replaced | Before the next tester | done (v0.61.2) | Dec 22: also wants a small pool of channels, as its own round |
| 109 | Didn't notice a figure has more than one angle | 9px faint text | Small | done (v0.61.2) | Dec 22: bigger, with a button look |
| 110 | Small print too small, like the two-hands total | 12px and under in a dozen places on the workout screen | Small | done (v0.61.2) | Dec 22: raise it |
| 111 | Wanted push, pull, legs plus upper and lower | Already approved for after the stranger test | Later | accepted | Dec 22: good data, no change to the plan |

## Neon review of v0.67.1 (Dec 28, 2026)

Source: the diff of the quiz fixes, low thinking, $0.12. Points 112 to 121 are the exercise list review, kept with that list for now.

| # | Point (short) | Claude's take | Weight | Status | Jonny's ruling |
|---|---|---|---|---|---|
| 122 | A body weight emptied in Settings but not saved comes back after a unit change | Agree. It stays emptied now, and nothing is saved until Save | Small | done (v0.67.1) | |
| 123 | Letters in an empty number box in Settings don't show Save | Agree. They count as typed now, and Save asks for a real number | Small | done (v0.67.1) | |

## Fable review of v0.69.1 (Dec 28, 2026)

Source: a read of the whole app by Fable 5.2, points 124 to 150, each checked against the code afterwards. Only the ones Jonny has ruled on are here; the rest are in his backlog. The page he read numbers them differently, so its number is in brackets.

| # | Point (short) | Claude's take | Weight | Status | Jonny's ruling |
|---|---|---|---|---|---|
| 124 | Undo last restore wipes every workout logged since the restore (1) | Agree, reproduced in a test | Data loss | done (v0.69.3) | Dec 28: "all 5" |
| 125 | An idle second copy of FORGE erases the open workout, or puts an older version back (2) | Agree, reproduced | Data loss | done (v0.69.3) | Dec 28: "all 5" |
| 126 | A finished workout comes back as open from the second copy, and sets added to it are dropped (2) | Agree, reproduced | Data loss | done (v0.69.3) | Dec 28: "all 5" |
| 129 | "Time to add weight" on the first set back after weeks away (3) | Agree, reproduced | Wrong coaching | done (v0.69.3) | Dec 28: "all 5". No weight cut for time off still stands |
| 130 | The plateau pop-up fires on one rep less a session with every set in range, and asks for half the weight on light moves (4) | Agree, reproduced | Wrong coaching | done (v0.69.3) | Dec 28: "all 5". Narrows 88. Fewer reps in place of a drop over 15% was on the page, not in the question |
| 131 | A barbell move under 45 lb jumps straight to the bar (5) | Agree, reproduced | Wrong coaching | done (v0.69.3) | Dec 28: "all 5" |
| 135 | A goal with more reps opens on a weight good for one all-out set (9) | Agree, reproduced. 10% under it now | Too heavy | done (v0.70.5) | Dec 29: yes |
| 136 | Explosive push-ups "to failure", against their own tip (8) | Agree for these. Pike push-ups and inverted rows stay: their tips don't disagree, and the plan is Jonny's own | Wrong coaching | done (v0.70.5) | Dec 29: yes |
| 138 | Building up to a missed heavy set opens the next workout on that weight (10) | Agree, reproduced | Too heavy | done (v0.70.5) | Dec 29: yes, and "based off the data from all combined sets from the previous workout" |
| 140 | An installed app that stays open never looks for a release (12) | Agree. It looks on coming back, and opens it on Home with nothing going on. No button | Testers see fixed bugs | done (v0.70.4) | Dec 29: "YES" |
| 142 | Plates shows on dumbbell and cable moves and fills in a barbell's weight (11) | Agree, reproduced: 135 lb for one hand on a lateral raise | Wrong number | done (v0.70.6) | Dec 29: yes |
| 144 | A silenced iPhone may give no rest alert (22) | Likely, not seen on a phone. Settings says so now | One line; the fix is the store app's | done (v0.70.6), the line | Dec 29: yes |
| 146 | An update could save one old file for the whole release (23) | Agree, shown by running sw.js with an old app.js. Every code file is now asked for by release, and app.js must say which it is | Small chance, bad when it happens | done (v0.70.4) | Dec 29: "YES" |
| 147 | A workout past midnight is filed on the day it ended (15) | Agree, reproduced | Small | done (v0.70.6) | Dec 29: yes |
| 148 | The plank and dips tips give other numbers than the plan (16) | Agree. Numbers out | Small | done (v0.70.5) | Dec 29: yes |
| 150 | Save settings in a second copy undoes a switch to kg (2) | Agree, reproduced | Small | done (v0.69.3) | Dec 28: "all 5" |

## Neon review of v0.70, swap a move (Dec 29, 2026)

Medium thinking, the diff with the brief and this ledger, $0.73. The answer was cut off in point 6: thinking used 37,000 of the 40,000 tokens, so there may have been a 7 and 8.

| # | Point (short) | Claude's take | Weight | Status | Jonny's ruling |
|---|---|---|---|---|---|
| 160 | Delete the only set of a half done move, then Undo the swap: both moves are gone | Agree, a real loss of a slot | Stuck workout | done (v0.70), test | not needed, a bug |
| 161 | A move left halfway opens the next workout on that one set's weight | Disagree. It is the last time, the same as any workout that ended early, and when it was lighter "back up after an easy day" offers the old weight. A test holds it | Coaching | no change | |
| 162 | An added move swapped halfway got its full sets, not the 2 the sheet had just said | Agree | Wrong count | done (v0.70), test | not needed, a bug |
| 163 | On Light, From now on said today's workout stays as it is, then swapped it for today | Agree. From now on isn't offered on a day that has the move already | Mixed message | done (v0.70), test | not needed, a bug |
| 164 | From now on looked at a Just today and could keep a move in two places | Agree. It reads the plan now, and a move that is put back ends a swap that held it elsewhere | Dead swap in the list | done (v0.70), test | not needed, a bug |
| 165 | The weight line: "0 lb" on body weight moves, one hand's weight on a farmer carry | The first can't happen, those read "BW". The second was real | Wrong number | done (v0.70), test | not needed, a bug |

## Neon challenge of the fair trend rule, v0.70.1 (Dec 29, 2026)

Asked for lifter histories where "same reps only" misleads or says nothing. Short ask, $0.04.

| # | Point (short) | Claude's take | Weight | Status | Jonny's ruling |
|---|---|---|---|---|---|
| 166 | Inside one range, 105 x 8 then 100 x 12 reads as a drop, though the lifter did more | True, and true before. Weight first, then reps, is how FORGE ranks sets everywhere. The same goes for one heavier try with few reps, which reads as a gain. The progress review (backlog 124) reads the weight most sets used instead; settle both there | One arrow | open, in the backlog | |
| 167 | Body weight sets and holds would read "0 lb" | Doesn't happen: reps, seconds and added weight each have their own scale. Tests hold it | None | no change | |
| 168 | 8-10 changed to 8-12 starts a new trend | Agree, on purpose: overlapping ranges bring back 100 x 8 against 95 x 10. Neon agrees | Two sessions of waiting | no change | |
| 169 | An old log with no target can land in the wrong range | Rare, only logs from before v0.52 | Small | no change | |
