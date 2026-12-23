"""How common each word a player may spell is, for the random computer player (src/game/strategies.ts), which
guesses common words more readily than rare ones.

Writes src/game/words-zipf.txt: for each word of src/game/words-valid.txt, in the same order, its frequency on
wordfreq's Zipf scale (3 is once per million words, 4 ten times that; 0 when wordfreq doesn't know it), times 10
and rounded. `npm run words` runs this after build-words.mjs. Needs wordfreq (pip install wordfreq).
"""

from pathlib import Path

from wordfreq import zipf_frequency

GAME = Path(__file__).parent.parent / 'src' / 'game'
words = (GAME / 'words-valid.txt').read_text().split()
(GAME / 'words-zipf.txt').write_text(''.join(f'{round(zipf_frequency(w, "en") * 10)}\n' for w in words))
print(f'frequencies: {len(words)} words')
