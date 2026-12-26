/**
 * What to draw for one line of directions. The API sends each turn as text:
 * "Turn slightly left onto S Federal St. Go for 0.2 mi."
 */
export type Turn =
  | 'straight'
  | 'left'
  | 'right'
  | 'slight-left'
  | 'slight-right'
  | 'sharp-left'
  | 'sharp-right'
  | 'u-turn'
  | 'arrive'
  /** The wording does not say, so neither does the icon. */
  | 'other';

export type TurnStep = {
  turn: Turn;
  /** "Turn left onto", or null when there is no street to set apart. */
  lead: string | null;
  /** The street, or the whole instruction when it names none. */
  main: string;
  /** "0.2 mi", as the API worded it. */
  distance: string | null;
};

const DISTANCE = /[.\s]+Go for ([\d.,]+ (?:mi|ft))\.?$/i;
/** A name starts with a capital or a number: "onto S Federal St", not "on the left". */
const STREET = /^(.+?\s(?:onto|on|toward|to|at))\s((?:[A-Z]|\d).*)$/;

export function readTurn(text: string): TurnStep {
  const distance = DISTANCE.exec(text)?.[1] ?? null;
  const whole = text.replace(DISTANCE, '').replace(/\.$/, '').trim();
  const [, lead, street] = STREET.exec(whole) ?? [];
  // Judged without the street, which may itself be called Right or Left.
  return {turn: turnOf(lead ?? whole), lead: lead ?? null, main: street ?? whole, distance};
}

function turnOf(words: string): Turn {
  const said = words.toLowerCase();
  if (/^arrive\b/.test(said)) {
    return 'arrive';
  }
  if (/\bu-?turn\b/.test(said)) {
    return 'u-turn';
  }
  const side = /\b(left|right)\b/.exec(said)?.[1] as 'left' | 'right' | undefined;
  if (side) {
    if (/\bsharp(ly)?\b/.test(said)) {
      return `sharp-${side}`;
    }
    return /^(turn|make)\b/.test(said) && !/\bslight(ly)?\b/.test(said) ? side : `slight-${side}`;
  }
  return /^(head|continue|walk|go)\b|\bstraight\b/.test(said) ? 'straight' : 'other';
}

/** "On your left" from "Arrive at W Waveland Ave. Your destination is on the left." */
export function arrivalSide(text: string | undefined): string | null {
  const side = /destination is on the (left|right)/i.exec(text ?? '')?.[1];
  return side ? `On your ${side.toLowerCase()}` : null;
}
