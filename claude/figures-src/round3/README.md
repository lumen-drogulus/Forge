# Round 3 figure look (approved by Jonny, Dec 17, 2026: "Perfect! Lock it in.")

Not applied to `src/` yet. Pictures were left out of the repo; they stay in the forge channel's files (`forge/figures-pilot-current-plus/round3/`).

## What it is
Shading and highlights on every part, muscle-shaped limbs with no seam at the joints, closed fists, a trainer shoe (rounder toe box, thicker front half of the foot), male with no hair, the app's plain head with its outline drawn over the neck, three thin torso lines. Carries show a seconds counter (`0:12 / 0:40`) and "Walk for time" in place of "Walk 40 yd". The day code is gone from the squat, leg press and farmer carry figures. A female figure (narrower shoulders, wider hips, crop top, flat high ponytail) is in the code too, switched off unless `setSex("f")` is called.

## Files
- `round3-source.patch`: the whole round 3 change as a patch on `claude/figures-src/src/` (engine, runtime, `_moves_core.js`, `moves_80_core.js`, `figures.css`). Apply from the repo root with `git apply claude/figures-src/round3/round3-source.patch`.
- `engine/`: the pilot's own working files. `figures.js.diff` and `moves.js.diff` are the change against the built `js/` files on main (they apply cleanly to main at 2e26e18). `patch.py` to `patch5.py` are how the pilot was made; they do not replay cleanly (patch5 expects a shoe outline that was hand-edited in between), so use `round3-source.patch`, not them. `allcheck.js` mounts every figure and draws 4 frames (needs jsdom). `figures-additions.css` is already inside the patch.
- `PILOT_README.md`: the pilot's notes as written.

## Checked (Dec 17)
- `round3-source.patch` applies to the clean source; `build.py` then gives the pilot's `figures.js` and `moves.js` exactly, except the export lines (`const LIB = {...}` and its matching line at the top of `moves.js`), which now list the 36 new helper names. That is `build.py` doing its job.
- That build: all 122 figures mount and draw at 4 times with no errors and no NaN, male and female. Average SVG per frame is about 39K characters against 18K today (about twice the drawing work).

## Still open before shipping
- Phone frame-rate check (about twice the drawing per frame).
- Female figure: phase 2, only on Jonny's go. It uses male limb lengths, has no front view, and nothing in the app calls `setSex` yet.
