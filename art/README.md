# Art

Source artwork, kept for rebuilding what the game uses. Nothing here is served or bundled: the game only
uses what `scripts/` makes from it.

- `backgrounds.png`: the theme backgrounds, one panel per theme, in the order of `THEME_IDS`
  (`src/store/wheelSlice.ts`), row by row. `python3 scripts/build-backgrounds.py art/backgrounds.png`
  cuts it into `public/backgrounds/`.
- `backgrounds-plain.png`: an earlier, plainer set in the same layout, not used.
