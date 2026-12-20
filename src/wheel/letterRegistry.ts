// Shared, non-React record of where each letter bubble is on screen.
// The swipe handler hit-tests against it and the effects canvas reads
// letter centres from it every frame (so cords follow the shuffle animation).

export interface LetterCircle {
  x: number;
  y: number;
  r: number;
}

const elements = new Map<number, HTMLElement>();
let wheelElement: HTMLElement | null = null;
let gridElement: HTMLElement | null = null;

export const letterRegistry = {
  setWheel(el: HTMLElement | null) {
    wheelElement = el;
  },

  /** The wheel itself; the effects canvases are sized around it. */
  wheel(): HTMLElement | null {
    return wheelElement;
  },

  setGrid(el: HTMLElement | null) {
    gridElement = el;
  },

  /** The hidden-word grid, framed by the theme when the game is won. */
  grid(): HTMLElement | null {
    return gridElement;
  },

  set(index: number, el: HTMLElement | null) {
    if (el) elements.set(index, el);
    else elements.delete(index);
  },

  circle(index: number): LetterCircle | null {
    const el = elements.get(index);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, r: rect.width / 2 };
  },

  /**
   * The letter under (x, y), counting only the inner `reach` fraction of its
   * radius, so a swipe can cut diagonally past a letter without catching it.
   */
  hitTest(x: number, y: number, reach: number): number | null {
    for (const index of elements.keys()) {
      const c = this.circle(index);
      if (c && Math.hypot(x - c.x, y - c.y) <= c.r * reach) return index;
    }
    return null;
  },

  /** How far (x, y) is from the letter's middle, as a fraction of its radius. */
  depth(index: number, x: number, y: number): number {
    const c = this.circle(index);
    return c ? Math.hypot(x - c.x, y - c.y) / c.r : Infinity;
  },
};

/** Where the finger or mouse is while swiping, for the loose end of the cord. */
export const pointer = { x: 0, y: 0, active: false };
