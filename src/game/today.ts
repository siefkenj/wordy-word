import { currentDayKey } from '../daily/random';

/** The day it is (local date, or ?day=YYYY-MM-DD): the latest day that can be played. */
export const TODAY = currentDayKey();
