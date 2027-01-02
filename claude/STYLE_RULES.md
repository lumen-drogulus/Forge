# FORGE style rules: Classic View and EZ View

Read this before any mockup, new screen, layout or style change, and before any pull request that changes what a screen shows. Update it in the same pull request when Jonny makes a new styling ruling.

FORGE has one layout painted two ways (v0.65). Classic View is the default. EZ View is a setting whose whole purpose is easier reading: larger text, glass, rounded shapes, no sharp angles. It was called Bubble while it was being designed. The rules are Jonny's rulings from December 25, 2026, plus what testing showed was needed.

## The rules that never bend

1. **One layout.** Every button, box, label and icon is in the same place and order in both views. Only shape, size, spacing, font, color and background may change.
2. **Nothing left out.** Anything Classic View shows, EZ View shows.
3. **No layout change for EZ View alone.** If something can't work there, tell Jonny why. He decides whether both views change.
4. **Shrink before you differ.** If text or a button is too big to keep the match, make it a little smaller. Don't go drastic with font sizes.
5. **Same words in both views.** Classic View's capitals come from the stylesheet (`--caps`), not from capitals typed in the code.
6. **Keep differences few.** A new screen gets both views from the shared size list, with no rule of its own. Add an EZ View rule only for a new kind of shape.
7. **Classic View doesn't drift.** Work on EZ View must not move a pixel of Classic View unless Jonny approved that change for both.

## How it is built

- `css/styles.css` holds the rules for every screen. Text sizes, letter spacing and capitals read from **the size list** near its top: `--t14` is 14px in Classic View. `css/ez.css` holds EZ View's own list, with bigger numbers under the same names.
- Never type a bare px text size in a shared rule. Use a name from the list, or add one to both lists. `tests/v065.spec.js` fails otherwise.
- `data-view="ez"` on `<html>` turns EZ View on. `data-theme="light"` does light mode. The two combine, so there are four looks.
- `css/ez.css` holds sizes and shapes only. It must not move, reorder or hide anything. The one thing it hides is the background triangles, which it swaps for its own glows.
- A new kind of button goes on the glass button list in `ez.css` (one line, one list). A new main button, card or typing box goes on its own list there.
- Rules that use `color-mix()` sit inside `@supports`, so an older phone falls back to Classic's flat color instead of losing the button.

## Colors, the same in both views

| Meaning | Color |
|---|---|
| Power | amber #F5A524 |
| Hypertrophy | cyan #22C3E6 |
| Calisthenics | green #4ADE80 |
| Back & Core | violet #A78BFA |
| Kettlebell | rose #F472B6 |
| Rest, and pages with no workout | grey #8A9099 |

- Color only where something is happening: today, the live set, the timer, the main button, the pick that is on.
- A part takes its color from the workout it belongs to (`--acc`), never a fixed amber. A slide-up sheet gets it from `showPanel(id, day)`, and its filled button follows (v0.69.4).
- Text in a day color uses the `-ink` shade and outlines use the `-line` shade. Text on a filled day color is near black.
- Muscle highlights in the figures use the day's color.

## Backgrounds: three kinds, never mixed up

| Page | `data-look` | Classic View | EZ View |
|---|---|---|---|
| Home | `glow` | faint triangles, the day color glowing from the top edge | two soft pools of the day color at the sides, about 40% and 80% down. The top edge stays dark |
| Any workout screen | `color` | triangles tinted in the day color, no glow | the day color falls from the top edge, with a little at the bottom |
| Everything else | `gray` | grey triangles | Home's pools, in grey |

- EZ View's Home and workout backgrounds were swapped on December 25 (Jonny), so notes and mockups from earlier that day show them the other way round. The table above is right.
- Size and place glows by the screen, not in fixed pixels. Fixed ones slid up on a short phone and made one page look like the other.
- Keep it plain. Jonny turned down drifting color as "too much going on".
- The phone's status bar is painted to match the top edge (`paintStatusBar()`): Home in Classic View, a workout in EZ View.

## Classic View ("Machined")

- Page #0E0F11, panels #121417 and #16181B, raised #1D2025, sheets #14161A. Hairline rules #23262B, outlines #2B2F35.
- 2px corners. Outlined buttons with no fill. The main button is a flat fill in the day color.
- Barlow Condensed for titles and buttons, Barlow for sentences, JetBrains Mono for numbers and labels. Labels and buttons in capitals, letters spaced out.
- Text #E6E8EB, then #B4BAC2, then #A3A9B2. Nothing a lifter reads on the exercise screen is under 12px.
- Light mode: soft grey page #D6DADF, never bright white, with 2px outlines so they hold up at low screen brightness.

## EZ View

- **Font:** Rubik, normal capitals, no extra letter spacing. The exception is the labels in and under a figure: Barlow Condensed, because Rubik that size ran off the edge.
- **Text sizes at 390 wide:** small labels 15 to 17, sentences 17, list names 16 to 18, exercise name 29, page title 36, load 60. Under 390 wide, most drop by 1 or 2.
- **Smallest text:** 14 on the exercise screen. 13 for the details in the Up next line on phones under 390 wide, and for tiny tags.
- **Glass button:** a full pill with a bright top edge and a soft shadow. A button that holds several lines uses a 28px corner instead, or the text gets squeezed into an oval.
- **Main button:** a full pill in the day color with a white shine on top.
- **Pane, for cards:** 26px corners. Small boxes such as days and sets use 16px.
- **Well, for typing boxes:** sunken, 24px corners.
- **Picked or live:** tinted in the day color with a bright outline.
- **Sheets and pop-ups:** solid neutral grey, 34px corners. Never brown, and never see-through, because the page behind shows through the words.
- **Tab bar:** a floating pill.
- **Light mode:** white glass on the soft grey page, dark text, the same glows a little weaker.
- The glass is drawn with gradients, so cheap phones stay smooth. Real blur is only behind the slide-up sheets, as in Classic View.

## Parts with their own rules, in both views

- **Picking a view:** the first setup screen, a slider with a picture of the workout page in each view, the next one peeking in at the edge. The button at the bottom names the picture in the middle ("Use EZ View"). The rest of setup is in the view picked. In Settings, the view buttons are in the Look folder, above Dark and Light, in equal pairs. Match phone was taken out in v0.66 (Jonny: "Yes, cut it"). The What's new card shows the same slider for v0.65 only (`pickView: true`).
- **The two pictures** (`img/view-classic.webp`, `img/view-ez.webp`) are real screenshots at 360 x 740, cut just under Save set. Retake both whenever the workout screen changes.
- **Settings (v0.67):** Your data is never in a folder and always first. Every other setting is in a folder, one open at a time, with a line under the name that says what is set now. Start over is alone at the bottom, a gap above it. A new setting goes in the folder it fits, never loose on the page.
- **Tips (v0.68):** three headed lists in numbered steps (Setup, The move, Common mistakes), then each note in its own box, then the video button. Numbers and the box's edge are in the day color; EZ View's box has round corners and no edge. How to breathe uses the same parts with no day color, because it belongs to no workout.
- **Warm-up (v0.68):** the breathing line is the first row of the card, on every plan.
- **A pop-up that erases:** the safe choice is the filled button on top, erasing is a red outline under it, Cancel is last.
- **The bottom of the screen (v0.69.1):** room for an iPhone's swipe-up bar is `var(--sab)`, never `env(safe-area-inset-bottom)`, so it can be taken out in one place where iOS leaves it out of the page.
- **Save set is locked to the bottom** of the workout screen at every phone size. Everything above it scrolls when it has to. Only Save set is locked: Next exercise, Add a set and Update set stay where they are.
- **Short phones (780px tall or less):** gaps, bars and buttons shrink so the timer and Save set both show. EZ View's text doesn't shrink for this.
- **Tips figures (videos since v0.69):** the panel color, dots, floor and shadow are in the picture itself, made for `--plate` (#111316 dark, #E1E4E8 light, the same in both views). Changing `--plate` means making every file again. The app writes only the name, corner marks, rep count, cue words and tempo bar on top. One angle per move, so no Side or Front buttons. They play with Reduce Motion on. One the phone holds back says TAP TO PLAY, in the day color and larger than the other small words (v0.69.1). Never crop anything in a figure. EZ View's dark panel grows 8px past the drawing on every side, with a 26px corner, so the curve only touches the extra margin. Figures keep a plain panel behind them. Code name, corner marks and rep count stay.
- **Home:** Start workout is pinned above the tabs, with the slim scroll bar on the right. Under the week: "Change workout" and "Change order" side by side, each as wide as its words need (v0.66).
- **Lists you can reorder (v0.66, reworked in v0.66.1):** the six dots on the right move the row. They show only in a Change order mode: the sheet on Home, and on the workout list after a tap on Change order, beside Add exercise. A list people scroll never has something on it that moves a row (Jonny: "it's too easy to grab and move when you might just want to scroll"). One how-to line sits above the list. Dragging starts at once; a tap on the dots shows Up and Down. After a move, a solid box above Done says what moved and where to, with Undo; box and Done stay at the bottom of the screen while the list scrolls. The row being moved is solid, never see-through. The main lift's note sits in its own row, in the day color.
- **The way back** from an exercise, cardio or the warm-up is a button that says List, in the style of Skip (v0.66).
- **No emojis anywhere in the app** (Jonny, Dec 25: "Ya, no emojis please."). Use a word: Finisher, Primer. `tests/v066.spec.js` fails on one.
- **Exercise screen:** button order is Tips, Swap, Note, Plates (Swap took Demo's place in v0.70, "agreed"; the video button is at the end of Tips). Short names like OHP stay. RPE stays.
- **Up and down (v0.70.1):** green, red or an arrow only between sessions at the same reps. The Trend card names the reps on a second line only when a move has been run at others too, and shows a lone dash with "Need 2+ logs" when there is nothing fair to compare. The history chart has one line for each rep range.
- **Swap a move (v0.70):** a row is a 68 px picture of the move in the lifter's own figure, theme and day color, then the name, one line on what the move is, and their own last time. The line says what it is, never that it is easier, better or safer. Home's rows are 44 px tall in both views, because a tap on one swaps it. The main button is Just today; From now on is the outlined one under it.
- **Your own moves (backlog 139):** the way in is a row with a plus: at the top of Add exercise, after search results, and at the end of the swap sheet. The form asks for a name only; FORGE fills in the rest and shows it as rows that open where they are, one at a time. Buttons as in Swap: Just today is the filled one, From now on the outlined one under it, with a line that says which workout it means. Its page under Tips has the panel, corner marks and day color of a figure, with the lifter's best set in place of a drawing, and says plainly what FORGE has and doesn't have for it. The words are `COACH_TEXT.own`. Set boxes leave the distance unit off, because it stands beside the number box above them.
- **Plate calculator (v0.72, locked by Jonny: "Round plates but the number should be visible on every plate somehow"):** the end of the bar turned toward you, plates round. Every plate wears its own number, on the edge that shows left of the next plate. The largest plate (45 lb or 25 kg) is in the day's color, the rest are iron. Plates sit mid screen, the bar runs in from the left edge and stops just past the last plate. Three or more of a kind get a small count under them. The plate buttons are round too. One drawing for both views (`plateArt()` in app.js), with the four looks' colors in `--pa-*`. Numbers on the plates are sized to their plate in the drawing, in Barlow Condensed in both views; everything else uses the size list. No bar draws a machine's peg. The bar row is 45, 35, EZ bar, 10, No bar; Clear is top right, in the title line ("Clear top right"), with a 44 px tap area. Under 341 px wide the word Bar goes, in both views. Change EZ bar weight sits in the gap above Use, so picking a bar moves nothing.
- **A sheet that asks for a number (v0.72, the EZ bar's):** a picture first, two short texts, then the question, its box, Cancel and Save side by side. The question part stays at the bottom over the keyboard (`position: sticky`), and the words above it fade out. Never fill in a guess.
- **Calendar (v0.71):** a workout is a filled check in its day's color. An activity is a bare icon in the text color, never a day color and never a check: one for each kind, the same one everywhere it shows (v0.72.1). A day has room for two marks. With more, the first stays (the workout, or what was added first) and +2 stands for the rest. A new icon is judged at 15 to 18 px on a 320 px phone, beside the ones it could be mistaken for: that is why a walk is footprints and yoga sits, next to the runner. Rest days stay blank. On Home a blank day up to today has a faint plus; the month has none, only the line under it.
- **Recent history (v0.71.1):** the list under the Tracker's calendar holds workouts and activities, newest day first. A workout opens in place (arrow down). An activity opens its day (arrow right), with its own icon and no day color.
- **Activities (v0.71):** every kind on one screen, in two columns, Something else last. Each box is optional and says its unit. Picks use the same buttons as Settings.
- **The tour (v0.73):** a strip at the top, in the header's place, because Save set is locked to the bottom. One short line, two rows at most at 320 wide, and Next and the X always there. What to tap glows slowly in and out (Jonny: "slowly flashing with a transitionary effect. Almost glowing"), 1.8 seconds each way, steady with Reduce Motion on. Amber in dark, a deeper orange in light, never a day color. The lifter does every tap; nothing is locked and nothing is asked on the way out. It never shows a feature that isn't built.
- **Made-up data** is said wherever it shows: the strip, the header, and a line on Home, Tracker and PRs. Its results are never used as a claim.
- **Long names:** they run to a second line on Home and PRs. EZ View never cuts a name that Classic View shows whole.
- **Pop-ups:** FORGE's own, never the browser's. A list always opens at its top.
- **Blur:** "Soft looks best", behind slide-up sheets only, not the centered pop-ups.
- **Locked, don't restyle:** the logo, the opening strike and the PR celebration. They look the same in every view and theme, and play even with Reduce Motion on.

## Check before any pull request that changes a screen

1. Open every changed screen in all four looks: Classic View and EZ View, dark and light.
2. Test at 390 x 844 and 360 x 740.
3. Compare the two views: same items, same order, same rows. `tests/v065.spec.js` does this for the main screens; add a new screen to it.
4. Compare Classic View with main. Nothing moves except what Jonny approved.
5. Try every day color, including the check marks.
6. Try the longest real text: "Weighted Standing Calf Raises", "Behind-the-Body Cable Curl", "Bodyweight Walking Lunges", "Single-Arm KB Floor Press", "Need 2+ logs", and a pinned note.
7. Try a preset plan too, not only PH-PPL.
8. Confirm each page uses its own background from the table above.
9. If a figure was added or changed, check that EZ View's corners cut nothing.
10. Load the fonts before measuring. Numbers taken earlier are wrong.
11. Tell Jonny what was checked and what wasn't, in plain words.

Mockups come from the real app with the styles on top, not drawn by hand. Hand drawings left things out.
