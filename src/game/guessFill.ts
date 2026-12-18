/** Fills for each guess in turn: red, orange, yellow, green, blue, purple. */
const SOLID = 6;
/** Then two-colour blends of neighbouring colours, then a full rainbow for every guess after. */
const BLENDS = 6;

/** CSS class for the colour of the guess at `index` (0 = first guess). Styles are in App.css. */
export function guessFill(index: number): string {
  return `fill-${Math.min(index, SOLID + BLENDS)}`;
}
