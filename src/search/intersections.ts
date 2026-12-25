/**
 * "State and Lake": finds where two named streets meet, from the street
 * geometry the map has already loaded. Works offline, like the rest of search.
 */
type Coord = [number, number];
type Box = [west: number, south: number, east: number, north: number];
type Segment = {a: Coord; b: Coord; box: Box};

export type Street = {
  /** Without the leading direction: "State Street". */
  title: string;
  direction: string | null;
  /** Lowercase `title`, punctuation as spaces. */
  core: string;
  segments: Segment[];
  box: Box;
};

export type Crossing = {title: string; center: Coord};

const DIRECTIONS: Record<string, string> = {
  n: 'north', s: 'south', e: 'east', w: 'west',
  north: 'north', south: 'south', east: 'east', west: 'west',
};

/** Abbreviations that are not simply a prefix of the full word. */
const SUFFIXES: Record<string, string> = {blvd: 'boulevard', rd: 'road', pkwy: 'parkway'};

const METERS_PER_DEGREE_LAT = 111_320;
/** Degrees of longitude are shorter; this is the ratio at Chicago's latitude. */
const LNG_SCALE = Math.cos((41.88 * Math.PI) / 180);

/** Streets this close count as meeting: simplified lines can stop just short. */
const TOUCH_METERS = 20;
/** Crossings of one pair within this are one junction (divided roads, N/S halves). */
const SAME_JUNCTION_METERS = 150;
/** Streets considered per side, so a two-letter query stays cheap. */
const MAX_STREETS = 6;
/** Two streets can meet more than once, but a list of them is not useful. */
const MAX_PER_PAIR = 2;

const words = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function buildStreet(name: string, lines: readonly Coord[][]): Street {
  const [first, ...rest] = name.trim().split(/\s+/);
  const direction = rest.length > 0 ? DIRECTIONS[first.toLowerCase()] ?? null : null;
  const title = direction ? rest.join(' ') : name.trim();
  const segments: Segment[] = [];
  const box: Box = [Infinity, Infinity, -Infinity, -Infinity];

  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1];
      const b = line[i];
      const own: Box = [
        Math.min(a[0], b[0]), Math.min(a[1], b[1]),
        Math.max(a[0], b[0]), Math.max(a[1], b[1]),
      ];
      segments.push({a, b, box: own});
      box[0] = Math.min(box[0], own[0]);
      box[1] = Math.min(box[1], own[1]);
      box[2] = Math.max(box[2], own[2]);
      box[3] = Math.max(box[3], own[3]);
    }
  }
  return {title, direction, core: words(title), segments, box};
}

/** "State and Lake", "state & lake", "State/Lake", "State at Lake". */
export function parseIntersection(query: string): [string, string] | null {
  const parts = query.split(/\s+(?:and|at)\s+|\s*[&@/+]\s*/i).map(part => part.trim());
  return parts.length === 2 && parts.every(part => words(part).length >= 2)
    ? [parts[0], parts[1]]
    : null;
}

export function findCrossings(streets: readonly Street[], query: string, limit: number): Crossing[] {
  const parts = parseIntersection(query);
  if (!parts || limit <= 0) {
    return [];
  }
  // A misspelling is only guessed at when the text as typed leads nowhere, and
  // only between streets that really meet, which rules out most wrong guesses.
  const exact = crossingsOf(match(streets, parts[0], false), match(streets, parts[1], false), limit);
  return exact.length > 0
    ? exact
    : crossingsOf(match(streets, parts[0], true), match(streets, parts[1], true), limit);
}

type Match = {street: Street; score: number};

function match(streets: readonly Street[], text: string, allowTypo: boolean): Match[] {
  let tokens = words(text).split(' ');
  let direction: string | null = null;
  if (tokens.length > 1 && DIRECTIONS[tokens[0]]) {
    direction = DIRECTIONS[tokens[0]];
    tokens = tokens.slice(1);
  }
  const last = tokens.length - 1;
  if (last > 0) {
    tokens[last] = SUFFIXES[tokens[last]] ?? tokens[last];
  }
  const needle = tokens.join(' ');

  const found: Match[] = [];
  for (const street of streets) {
    if (direction && street.direction && street.direction !== direction) {
      continue;
    }
    if (street.core.startsWith(needle)) {
      const wholeWord = street.core.length === needle.length || street.core[needle.length] === ' ';
      found.push({street, score: wholeWord ? 0 : 1});
    } else if (allowTypo && isTypoOf(tokens, street.core.split(' '))) {
      found.push({street, score: 2});
    }
  }
  found.sort((x, y) => x.score - y.score || x.street.core.length - y.street.core.length);

  // The cap counts names, so both halves of "North/South State" are kept.
  const names = new Set<string>();
  return found.filter(({street}) => {
    if (!names.has(street.core) && names.size === MAX_STREETS) {
      return false;
    }
    names.add(street.core);
    return true;
  });
}

/** One word off by one edit; the others must match as typed. */
function isTypoOf(typed: string[], actual: string[]): boolean {
  if (typed.length > actual.length) {
    return false;
  }
  let typos = 0;
  return typed.every((word, i) => {
    if (actual[i].startsWith(word)) {
      return true;
    }
    typos += 1;
    return typos === 1 && word.length >= 4 && withinOneEdit(word, actual[i]);
  });
}

function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) {
    return false;
  }
  let i = 0;
  while (i < a.length && a[i] === b[i]) {
    i++;
  }
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    a.slice(i + 1) === b.slice(i) ||
    a.slice(i) === b.slice(i + 1) ||
    // Two neighbouring letters swapped.
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}

function crossingsOf(first: Match[], second: Match[], limit: number): Crossing[] {
  const pairs = first
    .flatMap(a => second.map(b => ({a: a.street, b: b.street, score: a.score + b.score})))
    .filter(({a, b}) => a.core !== b.core)
    .sort(
      (x, y) =>
        x.score - y.score ||
        x.a.core.length + x.b.core.length - (y.a.core.length + y.b.core.length),
    );

  const found: Crossing[] = [];
  for (const {a, b} of pairs) {
    const title = `${a.title} & ${b.title}`;
    for (const center of meetingPoints(a, b)) {
      const same = found.filter(crossing => crossing.title === title);
      if (
        same.length < MAX_PER_PAIR &&
        same.every(crossing => meters(crossing.center, center) > SAME_JUNCTION_METERS)
      ) {
        found.push({title, center});
        if (found.length === limit) {
          return found;
        }
      }
    }
  }
  return found;
}

function meetingPoints(a: Street, b: Street): Coord[] {
  if (!near(a.box, b.box)) {
    return [];
  }
  // Two long streets overlap only around the junction, so narrowing each side
  // to the other's box first avoids comparing every block with every block.
  const fromA = a.segments.filter(segment => near(segment.box, b.box));
  const fromB = b.segments.filter(segment => near(segment.box, a.box));

  const points: {at: Coord; gap: number}[] = [];
  for (const s of fromA) {
    for (const t of fromB) {
      if (near(s.box, t.box)) {
        const point = meet(s, t);
        if (point) {
          points.push(point);
        }
      }
    }
  }
  // True crossings ahead of near misses at the same junction.
  return points.sort((x, y) => x.gap - y.gap).map(point => point.at);
}

const PAD_LAT = TOUCH_METERS / METERS_PER_DEGREE_LAT;
const PAD_LNG = PAD_LAT / LNG_SCALE;

function near(a: Box, b: Box): boolean {
  return (
    a[0] <= b[2] + PAD_LNG && b[0] <= a[2] + PAD_LNG &&
    a[1] <= b[3] + PAD_LAT && b[1] <= a[3] + PAD_LAT
  );
}

function meet(s: Segment, t: Segment): {at: Coord; gap: number} | null {
  const rx = s.b[0] - s.a[0];
  const ry = s.b[1] - s.a[1];
  const qx = t.b[0] - t.a[0];
  const qy = t.b[1] - t.a[1];
  const cross = rx * qy - ry * qx;
  if (cross !== 0) {
    const dx = t.a[0] - s.a[0];
    const dy = t.a[1] - s.a[1];
    const u = (dx * qy - dy * qx) / cross;
    const v = (dx * ry - dy * rx) / cross;
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
      return {at: [s.a[0] + u * rx, s.a[1] + u * ry], gap: 0};
    }
  }
  // Not crossing, so the closest approach is at one of the four ends.
  let best: {at: Coord; gap: number} | null = null;
  for (const [end, other] of [[s.a, t], [s.b, t], [t.a, s], [t.b, s]] as [Coord, Segment][]) {
    const gap = meters(end, closestOn(other, end));
    if (gap <= TOUCH_METERS && (!best || gap < best.gap)) {
      best = {at: end, gap};
    }
  }
  return best;
}

function closestOn({a, b}: Segment, p: Coord): Coord {
  const dx = (b[0] - a[0]) * LNG_SCALE;
  const dy = b[1] - a[1];
  const length = dx * dx + dy * dy;
  if (length === 0) {
    return a;
  }
  const along = ((p[0] - a[0]) * LNG_SCALE * dx + (p[1] - a[1]) * dy) / length;
  const k = Math.min(1, Math.max(0, along));
  return [a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1])];
}

function meters(a: Coord, b: Coord): number {
  return Math.hypot((a[0] - b[0]) * LNG_SCALE, a[1] - b[1]) * METERS_PER_DEGREE_LAT;
}
