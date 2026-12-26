/**
 * Where along a route each turn is. The API gives the line and each turn as
 * text, but no places. The text says how far each stretch is, though, and most
 * turns bend the line, so all the turns of a leg are fitted to it at once.
 *
 * A turn is only given a place when no other place would fit about as well:
 * a wrong distance to a turn is worse than none.
 */
import {bendAt, type RouteLine} from './routeLine';
import type {Turn} from './turns';

type Said = {turn: Turn; distance: string | null};

/** "0.2 mi" is rounded to a tenth of a mile, and "72 ft" hardly at all. */
function readDistance(text: string): {metres: number; slack: number} {
  const value = Number.parseFloat(text.replace(/,/g, ''));
  return text.endsWith('mi')
    ? {metres: value * 1609.344, slack: 85}
    : {metres: value * 0.3048, slack: 3};
}

/** The least a line should bend, by turn; 0 for a turn that need not bend it. */
const BEND: Record<Turn, number> = {
  left: 40, right: 40, 'slight-left': 14, 'slight-right': 14, 'sharp-left': 90, 'sharp-right': 90,
  'u-turn': 120, straight: 0, arrive: 0, other: 0,
};

/** Added up over a leg; about 1 for something that is a little off. */
function bendCost(turn: Turn, bend: number): number {
  const need = BEND[turn];
  if (need === 0) {
    // Going straight on at a corner is odd; anything else may bend or not.
    return turn === 'straight' ? Math.max(0, Math.abs(bend) - 35) / 25 : 0;
  }
  const size = turn === 'u-turn' ? Math.abs(bend) : turn.endsWith('left') ? -bend : bend;
  const tooMuch = turn.startsWith('slight') ? Math.max(0, size - 65) / 25 : 0;
  return Math.max(0, need - size) / 12 + tooMuch;
}

const gapCost = (gap: number, {metres, slack}: {metres: number; slack: number}) =>
  Math.max(0, Math.abs(gap - metres) - slack) / 8 + Math.abs(gap - metres) / (slack * 20);

/** Another fit this close to the best means the place is not certain. */
const MARGIN = 1.2;
/** A gap this many metres off, beyond its rounding, is not worth a look. */
const FAR = 60;
/** Places nearer each other than this are the same turn. */
const SAME = 25;
/** A turn that fits worse than this at its best was not found. */
const MAX_COST = 1.5;

function firstAtLeast(sorted: readonly number[], value: number): number {
  let [low, high] = [0, sorted.length];
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (sorted[middle] < value) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}

/**
 * For each turn, metres along the line, or null when that is not certain.
 * `from` and `to` are where the leg starts and ends on it.
 */
export function placeTurns(
  line: RouteLine,
  turns: readonly Said[],
  from: number,
  to: number,
): (number | null)[] {
  if (turns.length === 0) {
    return [];
  }
  const spots = [from, ...line.along.filter(d => d > from + 1 && d < to - 1), to];
  const bends = spots.map(d => bendAt(line, d));
  const gaps = turns.map(({distance}) => (distance ? readDistance(distance) : null));
  const own = turns.map(({turn}, i) =>
    // The first instruction is where the leg starts.
    spots.map((d, s) => (i === 0 ? (s === 0 ? 0 : Infinity) : bendCost(turn, bends[s]))),
  );

  /** Which later spots are worth trying after this one, as [first, end). */
  const reach = (turn: number, a: number): [number, number] => {
    const gap = gaps[turn];
    if (!gap) {
      return [a + 1, spots.length];
    }
    const near = spots[a] + gap.metres - gap.slack - FAR;
    const far = spots[a] + gap.metres + gap.slack + FAR;
    return [Math.max(a + 1, firstAtLeast(spots, near)), firstAtLeast(spots, far)];
  };
  const step = (turn: number, a: number, b: number) => {
    const gap = gaps[turn];
    return gap ? gapCost(spots[b] - spots[a], gap) : 0;
  };
  const last = turns.length - 1;
  // The best cost of everything up to, and from, each turn at each spot.
  const before = own.map(costs => costs.map(() => Infinity));
  const after = own.map(costs => costs.map(() => Infinity));
  before[0][0] = 0;
  for (let i = 1; i <= last; i++) {
    for (let a = 0; a < spots.length; a++) {
      const sofar = before[i - 1][a] + own[i - 1][a];
      if (sofar < Infinity) {
        const [first, end] = reach(i - 1, a);
        for (let b = first; b < end; b++) {
          before[i][b] = Math.min(before[i][b], sofar + step(i - 1, a, b));
        }
      }
    }
  }
  for (let a = 0; a < spots.length; a++) {
    after[last][a] = step(last, a, spots.length - 1);
  }
  for (let i = last - 1; i >= 0; i--) {
    for (let a = 0; a < spots.length; a++) {
      const [first, end] = reach(i, a);
      for (let b = first; b < end; b++) {
        after[i][a] = Math.min(after[i][a], step(i, a, b) + own[i + 1][b] + after[i + 1][b]);
      }
    }
  }

  return turns.map((_, i) => {
    const total = spots.map((__, s) => before[i][s] + own[i][s] + after[i][s]);
    let best = 0;
    total.forEach((cost, s) => {
      if (cost < total[best]) {
        best = s;
      }
    });
    const rival = Math.min(
      ...total.filter((__, s) => Math.abs(spots[s] - spots[best]) > SAME),
      Infinity,
    );
    return total[best] < Infinity && own[i][best] <= MAX_COST && rival - total[best] >= MARGIN ? spots[best] : null;
  });
}
