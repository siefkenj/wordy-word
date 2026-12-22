/** Fills for each guess in turn: red, orange, yellow, green, blue, purple; every guess after those, drab grey-silver. */
const COLOURS = 6;

/** CSS class for the colour of the guess at `index` (0 = first guess). Styles are in App.css. */
export function guessFill(index: number): string {
  return `fill-${Math.min(index, COLOURS)}`;
}
