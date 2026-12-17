# FORGE figures, round 3 (Dec 17)

Round 2 plus Jonny's notes: no face, head outline over the neck, flat and longer ponytail, rounder toe box with a thicker front half of the foot. Shading and highlights everywhere else unchanged.

## Files
- overview_app_size.png and overview_large.png: deadlift (bottom, top), pulldown (bottom, top), carry. Columns: now in the app, male, female.
- closeup_neck_ponytail_shoe.png: neck join round 2 vs round 3, female head and ponytail, shoe round 2 vs round 3.
- figures/: every frame as PNG (600 px). engine/: pilot figures.js and moves.js, extra CSS, diffs against main, scripts (patch.py through patch5.py apply in order on the app's figures.js).

## Changes from round 2
- Head: the app's plain head (no face lines). In the 3D-posed side views the head is now drawn right after the neck, so the head outline sits over the neck. The 2D side views already drew it that way.
- Ponytail: flat hair color like the rest of the hair, no highlights, about twice as long, drawn behind the neck and back.
- Shoe: taller, rounder toe box; the front half of the foot is thicker from top to bottom.

## Checks
- All 122 figures mount and draw at 4 points in each animation, male and female, with no errors.

## Still open before shipping
- Phone frame-rate check (about twice the drawing per frame).
- Female uses male limb lengths; no female front view.
- Port into the build.py generator in the Forge project, plus a setting so the quiz's gender answer picks the figure.
