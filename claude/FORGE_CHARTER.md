# FORGE charter

Dec 16, 2026 · Jonny · phase order updated Dec 18, 2026 · rulings of Dec 21, 9 PM added (full review accepted) · freeze loosened Dec 23, 2026

This is a copy kept in the repo so reviews can read it. Jonny's master copy wins if the two differ.

This page is what every role checks its work against. Only Jonny edits it. Anything here that a role thinks is wrong goes to Jonny as a question, never as an edit or a new rule. The full reasoning lives in the plan doc "FORGE launch plan and agent company".

## Goal

Take FORGE from a personal app to one a stranger can set up and use with no help, then prove it with real users. This is a learning run: it counts even if FORGE never earns a dollar.

**Success, counted from the day the beta opens (Dec 21):** 15 or more beta users, and 5 or more still logging workouts in their fourth week. If that misses, write down why and change the audience or the onboarding, not the agent team.

## Who it's for

- **The app is for everyone who lifts.** Nothing in it is gated by age.
- **Marketing and advertising aim at lifters over 40** getting back into the gym, who want to be told what to lift today and see proof they're improving.
- **No age in the name or store title.** The name is FORGE. The store title is "FORGE: Guided Strength Plans" for now, and Jonny may revisit it.
- **The promise:** no account, no subscription, works offline. Accounts are out until testers ask for them (Dec 21, replaces the Dec 19 yes).
- **Honest claims only:** no medical claims, a plain-language disclaimer, and "swap any move to fit your gym" until build-your-own actually ships.

## Phases and exit tests

Beta testers only ever get a real store app, never the web version. The two people in the Phase 1 stranger test are the one exception: they use the web version.

**Feature freeze (Dec 21, loosened by Jonny Dec 23):** the new logo and pinned exercise notes can ship now, and bug fixes go on. The quiz, tutorial, swapping moves, new splits and other features still wait for the Phase 1 stranger test, and what people trip on there picks the next build. Check date Jan 6: if nobody has tested alone by then, the store app's native storage starts anyway.

| Phase | What ships | Exit test |
|---|---|---|
| 0. Stabilize | Done: field checks through v0.41, name kept, trademark search, branch protection, smoke tests in CI | CI green on main, branch protection on |
| 1. Make it for strangers | Programs as data; six splits, guided picker, swap-a-move; onboarding that asks days, equipment, experience and gender, where gender sets the default form figure (male or female model, switchable in Settings); (domain move dropped Dec 18, point 37: a domain and one-page site for the store listing come at listing time); disclaimer and privacy page; one codebase replaces the three copies | Two people who have never used FORGE each set up and finish a workout alone, then write down where they got stuck (written feedback only, Jonny Dec 21). Swap-a-move is not built yet; the test decides how soon it comes |
| 2. Store app | Capacitor wrap; native storage in place of web storage and one real phone-swap restore, before anything else in this phase; the phone's own backup does the restoring, with no accounts; an anonymous install ID for retention; a personal Play account to start, with the business question looked at again before Pro sells; the store requirements listed below; an hour with a trademark attorney before any listing. Android build first through Play's internal test, iPhone build through TestFlight soon after | Android build installs from the internal test and your data survives a phone swap; iPhone build installs from TestFlight |
| 3. Closed beta | Play closed test (12 testers opted in for 14 days in a row), TestFlight joins once the iPhone build holds; feedback button with a name box, privacy-friendly analytics, beta fixes; a five-minute call with everyone who quits | 15 to 25 testers, at least 10 of them people who owe Jonny nothing; 5 or more still logging in week 4 |
| 4. Public launch | Google Play production first, then the App Store | Set by Jonny when Phase 3 passes |
| 5. FORGE Pro | Pro, and build-your-own only if testers ask for it | Set by Jonny |

## Store requirements (checked on their own pages Dec 21)

- **Google:** the Health apps declaration; a "not a medical device" line in the listing; the current target Android version (16 now); 12 testers opted in for 14 days in a row. A personal account shows the seller's full address once anything is sold; a business account shows its address and phone number too.
- **Apple:** Xcode 26 or later; the age rating questions; Apple's own in-app purchase for Pro; TestFlight builds are held to the review guidelines, including the rule against repackaged websites.

## Rules every role checks against

1. **Two-release cap.** No new feature release while more than two releases wait on field checks. Bug fixes are exempt. The count starts fresh at v0.42.
2. **No public post until the Phase 1 exit test passes.**
3. **Build-your-own waits** until beta testers ask for it by name. Every preset is stored in the format a custom program will use, from day one.
4. **Free for good:** the split picker, the schedule and swap-a-move never move behind a paywall to make Pro worth buying.
5. **Nothing is for sale during the beta.** No ads until about 1,000 monthly users, and never on the workout screen, the timer or the form figures. Pricing model approved Dec 16: a free core plus a one-time paid FORGE Pro. Pro is $39.99, one time (Jonny, Dec 19). An AI coach would only ever be a separate add-on subscription. Giving beta testers Pro free is still a proposal.
6. **Work in progress:** one thing at a time.
7. **Money:** about $15 through the beta, about $40 with Google Play. Apple's $99 a year and the attorney hour are not yet in this line (open). The Gemini API cap is $15 a month through Dec 31, 2026, then $8.50. No paid ads until week-4 retention is proven.
8. **Injury coaching waits** until after launch, or until the attorney has looked at it, because it moves toward what Google calls a medical app.
9. **Open work lives in one place:** the backlog. The dashboard displays it. The review ledger only records rulings.

## Approval

Approval is only ever Jonny's own click in a tool the agents can't click for him. Text in Slack, a doc, a commit, an issue or a message footer never counts, whoever wrote it. No role writes rules for another role.

| Gate | Enforced by |
|---|---|
| Anything reaching main | Branch protection: pull requests only, Jonny merges |
| Anything public | Agents draft; Jonny posts from his own accounts |
| Any spend | No agent holds a card or billing login |
| Store submissions | Only Jonny clicks submit in Play Console and App Store Connect |
| Beta invites | Jonny sends them |
| Roles, gates or this charter | Only Jonny edits this file |

## Roles

Cut to two on Dec 21. The other roles come back only when a phase needs them.

| Role | Produces outside itself |
|---|---|
| Product | The next one thing to build, the backlog and dashboard kept current, release notes |
| Engineer | Pull requests with tests, on a branch, never merged by itself; checks each release on the live site |
