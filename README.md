# Wordy Word

A daily word game. Spell words from six letters to uncover the hidden words in the grid, using as little fuel as
you can. Then launch your mascot on the fuel you have left, against two computer players.

Play it at <https://siefkenj.github.io/wordy-word/>.

<p>
  <img src="docs/screenshots/playing.jpg" width="250" alt="A game in progress: some letters of the hidden words uncovered, the letter wheel below">
  <img src="docs/screenshots/launch.jpg" width="250" alt="A solved game: three mascots risen to the height of their fuel on a scale">
  <img src="docs/screenshots/replay.jpg" width="250" alt="Your Replay: the finished grid, and how the fuel adds up">
</p>

## How to play

- Swipe or type letters to spell a word. Each word costs 1 fuel, and you start with 10.
- Any letter of your word in the same column as the same letter of a hidden word uncovers it. Spaces before a word
  shift it right.
- Spelling a hidden word fills in its own row, wherever it's lined up.
- A hidden word uncovered entirely by other words gives back 1 fuel.

## Running it

In the dev container (`.devcontainer/`), or with Node.js 26:

```sh
npm ci
npm run definitions   # the word meanings, which aren't committed
npm run dev           # http://localhost:5173
npm run build         # type-checks, then builds into dist/
```

The word lists and the puzzle calendar are generated and committed. After changing a file in `scripts/review/`,
rerun `npm run words`, then `npm run frequencies` (needs Python with wordfreq) and `npm run calendar`.
