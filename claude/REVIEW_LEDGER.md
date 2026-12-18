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
| 15 | Quiz asks male or female while the female figure isn't drawn | Partly agree: the quiz already says both show the same figure for now | Same | awaiting ruling | |
| 16 | Keeping a crowded name while the attorney hour waits | Partly agree: move the attorney hour before the store listing | Same | awaiting ruling | |
| 17 | $19.99 one-time Pro won't cover costs against free rivals | Partly agree: price is open; it is a learning run | Same | awaiting ruling | |
| 18 | Dropping the offline pitch keeps the downsides of local-only data | Push back: local-only is the privacy pitch, offline just isn't sold | Same | awaiting ruling | |
| 19 | No storage rewrite or phone-swap test before building on Capacitor | Agree, same root as 5: do a restore spike first | Heavier | awaiting ruling | |
| 20 | Trademark check comes two phases too late | Partly agree: before the store listing is enough | Heavier | awaiting ruling | |
| 21 | Confusing day names and no past-workout editing before the stranger test | Agree on editing; day names are already fixed (v0.48) | Same | awaiting ruling | |
| 22 | Moving to an own domain orphans web storage | Push back: the launch plan has a guided move; matters less with the store app | Mostly gone | awaiting ruling | |
| 23 | No backup recruiting channel if Reddit says no | Push back: the launch plan lists other channels; Neon didn't see it | Same | awaiting ruling | |
| 24 | Charter says the quiz asks equipment; decisions say that is deferred | Agree: one of the two needs fixing | Heavier | awaiting ruling | |
