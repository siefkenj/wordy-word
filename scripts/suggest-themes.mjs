// Suggests members for each puzzle theme from WordNet, for hand review.
// A hidden-word candidate is suggested for a theme when any of its noun meanings is
// "a kind of" one of the theme's root ideas. Writes scripts/review/themes/<theme>.suggested.txt;
// the reviewed lists live next to them as <theme>.txt and are what the calendar uses.
// Run with: node scripts/suggest-themes.mjs
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const dict = require('wordnet-db').path;
const lines = (p) => readFileSync(p, 'utf8').split('\n').filter((l) => l && !l.startsWith('  '));
const answers = lines(new URL('../src/game/words-answers.txt', import.meta.url)).map((w) => w.toLowerCase());

// Each theme: synsets named by lemmas they contain (all must be present in one synset).
const THEMES = {
  animals: [['animal', 'fauna']],
  plants: [['flora', 'plant_life'], ['fungus']],
  food: [['food', 'nutrient'], ['food', 'solid_food'], ['beverage'], ['edible_fruit'], ['vegetable', 'veggie'], ['dish'], ['herb', 'herbaceous_plant']],
  body: [['body_part']],
  clothing: [['clothing', 'article_of_clothing'], ['footwear'], ['headdress', 'headgear'], ['jewelry', 'jewellery'], ['fabric', 'cloth']],
  music: [['musical_instrument', 'instrument'], ['music'], ['musical_composition', 'opus'], ['song', 'vocal'], ['musician', 'instrumentalist'], ['dance']],
  sport: [['sport', 'athletics'], ['game'], ['sports_equipment'], ['game_equipment'], ['athlete', 'jock']],
  sky: [['weather', 'weather_condition'], ['atmospheric_phenomenon'], ['precipitation', 'downfall'], ['wind', 'air_current'], ['celestial_body', 'heavenly_body'], ['cloud']],
  water: [['body_of_water', 'water'], ['stream', 'watercourse'], ['water', 'H2O'], ['vessel', 'watercraft'], ['aquatic_vertebrate']],
  minerals: [['mineral'], ['metallic_element', 'metal'], ['rock', 'stone'], ['gem', 'gemstone', 'stone'], ['crystal']],
  colours: [['chromatic_color', 'chromatic_colour'], ['achromatic_color', 'achromatic_colour']],
  feelings: [['feeling']],
  home: [['furniture', 'piece_of_furniture'], ['room'], ['kitchen_utensil'], ['tableware'], ['dwelling', 'home'], ['container']],
  travel: [['vehicle'], ['craft'], ['road', 'route'], ['journey', 'journeying']],
  family: [['relative', 'relation']],
  tools: [['tool'], ['hand_tool']],
};

// Parse noun synsets: offset -> { words, hypernyms }
const synsets = new Map();
for (const l of lines(`${dict}/data.noun`)) {
  const f = l.split(' ');
  const wCnt = parseInt(f[3], 16);
  const words = [];
  for (let i = 0; i < wCnt; i++) words.push(f[4 + i * 2].toLowerCase());
  let k = 4 + wCnt * 2;
  const pCnt = Number(f[k++]);
  const hyper = [];
  for (let i = 0; i < pCnt; i++, k += 4) if (f[k] === '@' || f[k] === '@i') hyper.push(f[k + 1]);
  synsets.set(f[0], { words, hyper });
}
const findSynsets = (lemmas) => [...synsets].filter(([, s]) => lemmas.every((w) => s.words.includes(w.toLowerCase()))).map(([o]) => o);

// Word -> its noun synsets (all senses).
const senses = new Map();
for (const l of lines(`${dict}/index.noun`)) {
  const f = l.split(' ');
  const pCnt = Number(f[3]);
  senses.set(f[0], f.slice(4 + pCnt + 2).filter((x) => /^\d{8}$/.test(x)));
}
const ancestors = new Map();
function up(off) {
  if (ancestors.has(off)) return ancestors.get(off);
  const out = new Set([off]);
  ancestors.set(off, out);
  for (const h of synsets.get(off)?.hyper ?? []) for (const a of up(h)) out.add(a);
  return out;
}

for (const [theme, roots] of Object.entries(THEMES)) {
  const rootSet = new Set(roots.flatMap(findSynsets));
  if (!rootSet.size) throw new Error(`no root synsets for ${theme}`);
  const members = answers.filter((w) => (senses.get(w) ?? []).some((s) => [...up(s)].some((a) => rootSet.has(a))));
  writeFileSync(new URL(`./review/themes/${theme}.suggested.txt`, import.meta.url), members.join(' ') + '\n');
  console.log(`${theme.padEnd(9)} roots ${rootSet.size}  suggested ${members.length}`);
}
