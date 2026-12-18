# FORGE charter

Dec 16, 2026 · Jonny Ruzicka · phase order updated Dec 18, 2026

This is a copy kept in the repo so reviews can read it. Jonny's master copy wins if the two differ.

This page is what every role checks its work against. Only Jonny edits it. Anything here that a role thinks is wrong goes to Jonny as a question, never as an edit or a new rule. The full reasoning lives in the plan doc "FORGE launch plan and agent company".

## Goal

Take FORGE from a personal app to one a stranger can set up and use with no help, then prove it with real users. This is a learning run: it counts even if FORGE never earns a dollar.

**Success by the end of week 12:** 15 or more beta users, and 5 or more still logging workouts in their fourth week. If that misses, write down why and change the audience or the onboarding, not the agent team.

## Who it's for

- **The app is for everyone who lifts.** Nothing in it is gated by age.
- **Marketing and advertising aim at lifters over 40** getting back into the gym, who want to be told what to lift today and see proof they're improving.
- **No age in the name or store title.** The name is FORGE. The store title is "FORGE: Guided Strength Plans" for now, and Jonny may revisit it.
- **The promise:** no account, no subscription, works offline.
- **Honest claims only:** no medical claims, a plain-language disclaimer, and "swap any move to fit your gym" until build-your-own actually ships.

## Phases and exit tests

Testers only ever get a real store app, never the web version.

| Phase | What ships | Exit test |
|---|---|---|
| 0. Stabilize | Done: field checks through v0.41, name kept, trademark search, branch protection, smoke tests in CI | CI green on main, branch protection on |
| 1. Make it for strangers | Programs as data; six splits, guided picker, swap-a-move; onboarding that asks days, equipment, experience and gender, where gender sets the default form figure (male or female model, switchable in Settings); (domain move dropped Dec 18, point 37: a domain and one-page site for the store listing come at listing time); disclaimer and privacy page; one codebase replaces the three copies | A friend sets up and finishes a workout with no help from Jonny |
| 2. Store app | Capacitor wrap; native storage in place of web storage; backup that restores itself on a new phone; an hour with a trademark attorney before any listing. Android build first through Play's internal test, iPhone build through TestFlight soon after | Android build installs from the internal test and your data survives a phone swap; iPhone build installs from TestFlight |
| 3. Closed beta | Play closed test (12 testers opted in for 14 days in a row), TestFlight joins once the iPhone build holds; feedback button, privacy-friendly analytics, beta fixes | 15 to 25 testers; 5 or more still logging in week 4 |
| 4. Public launch | Google Play production first, then the App Store | Set by Jonny when Phase 3 passes |
| 5. FORGE Pro | Pro, and build-your-own only if testers ask for it | Set by Jonny |

## Rules every role checks against

1. **Two-release cap.** No new feature release while more than two releases wait on field checks. Bug fixes are exempt. The count starts fresh at v0.42.
2. **No public post until the Phase 1 exit test passes.**
3. **Build-your-own waits** until beta testers ask for it by name. Every preset is stored in the format a custom program will use, from day one.
4. **Free for good:** the split picker, the schedule and swap-a-move never move behind a paywall to make Pro worth buying.
5. **Nothing is for sale during the beta.** No ads until about 1,000 monthly users, and never on the workout screen, the timer or the form figures. Pricing model approved Dec 16: a free core plus a one-time paid FORGE Pro. The price is open for later discussion, with about $19.99 as the starting point. Giving beta testers Pro free is still a proposal.
6. **Work in progress:** one active issue per role, three across the team.
7. **Money:** about $15 through the beta, about $40 with Google Play. Apple's $99 a year and the attorney hour are not yet in this line (open). The Gemini API cap stays at $8.50. No paid ads until week-4 retention is proven.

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

Each role must produce something outside the team every week.

| Role | Produces outside itself | Starts |
|---|---|---|
| Product | Weekly plan of up to three issues with acceptance criteria; FORGE_STATE.md kept current; release notes | Week 1 |
| Engineer | Pull requests with tests, on a branch, never merged by itself | Week 1 |
| QA | CI results; a gym checklist per release; a second-opinion review per pull request | Week 2 |
| User research | Weekly memo of what beta users said, top three asks, with quotes | Phase 3 |
| Growth | Drafts of posts, site copy and community replies | After the beta shows retention |
| Analyst | Weekly scorecard: active users, week-4 retention, releases shipped vs verified, spend, which role produced nothing | Inside Product until Phase 3 |

**Kill switch:** once a month, any role with no outside output for two weeks is paused. If the team spends more time on its own process than on FORGE, cut back to Product and Engineer.
