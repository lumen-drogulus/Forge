# The figures since v0.69

- `figs/`: what the app plays. `<move>-<m|f>-<dark|light>-<power|hyper|cal|core|kb>.mp4`, and the same name as `.webp` for its first frame. A hold has the webp alone. The weighted pull-up plays `pullup-bw`.
- `manifest.json`: made with the videos. Seconds, tempo phases, cue words and where they sit.
- `list.py`: writes `js/figlist.js` from the manifest. Run `python3 claude/figs-src/list.py` after a change; never edit `figlist.js` by hand.

The masters and the encoder are outside the repo (Jonny's project files: `forge/figures-in-app/` and `forge/v0.69/encode.py`).

A figure that is redone gets a new file name (`f['file']` in `list.py`), because phones keep the files they have.
