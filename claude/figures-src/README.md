# FORGE figure source (generator)

`js/figures.js`, `js/moves.js` and `css/figures.css` are built from this folder. Never hand-edit those three files; change `src/` and rebuild.

## Where this came from
Unpacked on Dec 17, 2026 from the claude.ai Forge project docs: `FIGURES_SRC_BACKUP.txt`, then the add-ons in release order `V037`, `V037_B`, `V038`, `V039`, `V041` (later files overwrite earlier ones), with `split_backup.py`. From now on this folder is the source of truth; the claude.ai docs are an old backup and no longer need add-ons.

Checked: a build from this folder matches `js/figures.js`, `js/moves.js` and `css/figures.css` on main at 2e26e18 (v0.49) byte for byte.

## Build
From this folder:

```
python3 build.py ../../js/data.js
```

Output goes to `dist/` (ignored by git): `dist/js/figures.js`, `dist/js/moves.js`, `dist/css/figures.css`, and `dist/gallery.html` (a review page; it needs `data.js`, which is why the path is passed). Copy the three app files over `js/` and `css/`, then bump the version and cache as usual.

Prove a no-op build before any change:

```
python3 build.py ../../js/data.js && cmp dist/js/figures.js ../../js/figures.js && cmp dist/js/moves.js ../../js/moves.js && cmp dist/css/figures.css ../../css/figures.css
```

## Layout
- `build.py`: concatenates the engine (`_engine_core.js`, `_engine_3d.js`, `_runtime.js`) into `figures.js`, and `_moves_core.js` plus every `src/moves_*.js` in name order into `moves.js`. Top-level `const`/`function`/`let` names in the two engine files are exported through `LIB` automatically.
- `src/`: engine, figures, `figures.css`, gallery shell and groups.
- `tools/`: old test and screenshot helpers (jsdom/Playwright), kept as they were.
- `split_backup.py`: the unpacker, kept for the old backup docs.
- `round3/`: the approved round 3 figure look (Dec 17), not yet applied. See `round3/README.md`.

## Known follow-ups (from claude/FORGE_STATE.md)
- Drop the day code from the `text.chrome` label in `mount()` (`src/_runtime.js`) and the `code` fields in the moves sources; then `mountFigure()` in `app.js` can go back to a plain `Figs.mount`.
- Carry animations still say "Walk 40 yd" with a "/ 40 YD" counter; round 3 changes them to a time counter.
