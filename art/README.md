# Art

Source artwork, kept for rebuilding what the game uses. Nothing here is served or bundled: the game only
uses what `scripts/` makes from it.

- `backgrounds.png`: the theme backgrounds, one panel per theme, in the order of `THEME_IDS`
  (`src/store/wheelSlice.ts`), row by row. `python3 scripts/build-backgrounds.py art/backgrounds.png`
  cuts it into `public/backgrounds/`.
- `background-<theme>.jpg`: a theme's own picture, in place of its panel in `backgrounds.png`; the same
  command uses it (now `animal`, `fire`, `hearts`, `lightning`, `mineral` and `plant`, at 1024×1536).
- `backgrounds-plain.png`: an earlier, plainer set in the same layout, not used.
- `mascots.png`: each theme's mascot as a silhouette, in the order of `THEME_IDS`. Their outlines are traced
  into `src/fx/mascots.ts` (the eyes are placed by hand there).
