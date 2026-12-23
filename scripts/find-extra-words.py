"""Lists words a player might spell that SCOWL (see build-words.mjs) leaves out, for review into
scripts/review/extra-valid.txt (this never changes that list):

  - slang and informal words, clippings among them ("rad": clipping of radical; "bro"), that Wiktionary doesn't
    mark offensive, vulgar or a slur;
  - singulars of plurals SCOWL has ("rads" is in it, "rad" isn't), when Wiktionary gives the singular meanings of
    its own.

Either way the word is at least as common as about once per four million words (wordfreq's Zipf scale, on which
3 is once per million words), is 3 to 6 plain letters, with a meaning not marked obsolete, archaic, rare or historical, and
isn't an abbreviation or initialism. Names, foreign words, brands and misspellings still get through: leave them
out when reviewing.

Needs kaikki.org's machine-readable English Wiktionary (the download extract-wiktionary.mjs uses) and wordfreq
(pip install wordfreq). Run with:
  python3 scripts/find-extra-words.py path/to/kaikki.org-dictionary-English.jsonl.gz
"""

import collections
import gzip
import json
import re
import sys
from pathlib import Path

from wordfreq import zipf_frequency

HERE = Path(__file__).parent
POS = {'noun', 'verb', 'adj', 'adv', 'prep', 'conj', 'pron', 'intj', 'det', 'num', 'article', 'particle', 'contraction'}
GONE = {'obsolete', 'archaic', 'rare', 'historical'}
RUDE = {'offensive', 'vulgar', 'slur', 'ethnic'}
CASUAL = {'slang', 'informal', 'colloquial', 'internet'}
SHORT = {'abbreviation', 'initialism', 'acronym'}
# Words less common than this (about once per four million words) are left out.
MIN_ZIPF = 2.45


def words_in(path):
    """A word list's words: one or more per line, # starts a comment."""
    return {w for line in path.read_text().splitlines() for w in line.split('#')[0].split()}


def main(source):
    extra = words_in(HERE / 'review' / 'extra-valid.txt')
    scowl = words_in(HERE.parent / 'src' / 'game' / 'words-valid.txt') - extra
    fits = lambda w: re.fullmatch(r'[a-z]{3,6}', w) is not None

    info = collections.defaultdict(lambda: {'own': False, 'casual': False, 'rude': False})
    plurals = collections.defaultdict(set)
    with gzip.open(source, 'rt') as lines:
        for line in lines:
            entry = json.loads(line)
            w = entry.get('word')
            if entry.get('lang_code') != 'en' or entry.get('pos') not in POS or not isinstance(w, str):
                continue
            for sense in entry.get('senses', []):
                tags = {t.lower() for t in sense.get('tags', []) + sense.get('raw_tags', [])}
                base = (sense.get('form_of') or [{}])[0].get('word')
                if base:
                    if 'plural' in tags and w in scowl:
                        plurals[base].add(w)
                    continue
                if not fits(w) or w in scowl or tags & GONE or (tags & SHORT and 'clipping' not in tags):
                    continue
                i = info[w]
                i['own'] = True
                i['casual'] |= bool(tags & CASUAL)
                i['rude'] |= bool(tags & RUDE)

    found = {}
    for w, i in info.items():
        if not i['own'] or w in extra:
            continue
        why = []
        if zipf_frequency(w, 'en') < MIN_ZIPF:
            continue
        if i['casual'] and not i['rude']:
            why.append('slang or informal')
        if plurals.get(w):
            why.append('singular of ' + ', '.join(sorted(plurals[w])))
        if why:
            found[w] = '; '.join(why)
    for w in sorted(found, key=lambda w: -zipf_frequency(w, 'en')):
        print(f'{w}  # {found[w]} (Zipf {zipf_frequency(w, "en"):.1f})')
    print(f'{len(found)} candidates not yet in review/extra-valid.txt', file=sys.stderr)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('usage: python3 scripts/find-extra-words.py kaikki.org-dictionary-English.jsonl.gz')
    main(sys.argv[1])
