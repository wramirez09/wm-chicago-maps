/**
 * Following a route turn by turn: where someone is along it, and what to do
 * next. No clock, GPS or React in here; `useGuidance` supplies those.
 */
import type {RouteData, RouteLegData} from '../api/route';
import {metresBetween} from './geo';
import {bearing, measureLine, pointAt, type RouteLine, snapToLine} from './routeLine';
import {isArrival, rideName, tripTimes} from './trip';
import {placeTurns} from './turnPlaces';
import {arrivalSide, readTurn, type TurnStep} from './turns';

type Point = [number, number];

/** A turn, with how far along the route it is when that is certain. */
export type Move = TurnStep & {
  at: number | null;
  /** About where it is: good enough to know it is behind, not to show. */
  about: number;
};

export type GuideStop = {name: string; coordinates?: Point; at: number | null};

type Span = {from: number; to: number; seconds: number};
export type WalkPart = Span & {kind: 'walk' | 'drive'; moves: Move[]; side: string | null};
export type RidePart = Span & {
  kind: 'ride';
  leg: RouteLegData;
  /** From where to get on to where to get off; only those two when the rest are unknown. */
  stops: GuideStop[];
  /** Whether every stop on the way is known, so that they can be counted. */
  counted: boolean;
};
export type GuidePart = WalkPart | RidePart;

export type Guide = {
  line: RouteLine;
  parts: GuidePart[];
  /** When a timetable gets there; null for a walk or a drive. */
  scheduled: number | null;
};

const METRES: Record<string, number> = {mi: 1609.344, ft: 0.3048};
const saidMetres = (distance: string | null) => {
  const [value, unit] = distance?.replace(/,/g, '').split(' ') ?? [];
  return unit ? Number.parseFloat(value) * METRES[unit] : 0;
};

export function buildGuide(route: RouteData): Guide {
  const line = measureLine(route.geometry.coordinates);
  const said = route.legs.reduce((total, leg) => total + leg.distanceMeters, 0);
  const scale = said > 0 ? line.length / said : 0;
  const parts: GuidePart[] = [];
  let from = 0;
  for (const leg of route.legs) {
    const to = from + leg.distanceMeters * scale;
    const span = {from, to, seconds: leg.durationSeconds};
    const last = parts[parts.length - 1];
    if (leg.mode !== 'walk' && leg.mode !== 'drive') {
      parts.push({...span, kind: 'ride', leg, ...rideStops(line, leg, span)});
    } else {
      const moves = legMoves(line, leg, span);
      const side = arrivalSide(leg.instructions[leg.instructions.length - 1]);
      if (last?.kind === leg.mode) {
        // Walks split at a station's door are one walk.
        last.to = to;
        last.seconds += leg.durationSeconds;
        last.moves.push(...moves);
        last.side = side;
      } else {
        parts.push({...span, kind: leg.mode, moves, side});
      }
    }
    from = to;
  }
  const rides = parts.some(part => part.kind === 'ride');
  return {line, parts, scheduled: rides ? tripTimes(route, 0).arrive : null};
}

function legMoves(line: RouteLine, leg: RouteLegData, {from, to}: Span): Move[] {
  const steps = leg.instructions.filter(text => !isArrival(text)).map(readTurn);
  const places = placeTurns(line, steps, from, to);
  let about = from;
  return steps.map((step, i) => {
    const at = places[i];
    const next = places.slice(i + 1).find(place => place !== null) ?? to;
    about = at ?? Math.min(about, next);
    const move = {...step, at, about};
    about += saidMetres(step.distance);
    return move;
  });
}

/** A stop further than this from the line has the wrong place, or none. */
const STOP_REACH = 150;

function rideStops(line: RouteLine, leg: RouteLegData, {from, to}: Span) {
  const {fromStop, toStop, stops} = leg;
  const between = stops ?? [];
  let past = Math.max(0, from - STOP_REACH);
  const place = (stop: RouteLegData['fromStop'], fallback: number | null): GuideStop => {
    if (!stop?.coordinates) {
      return {name: stop?.name ?? '', at: fallback};
    }
    const snap = snapToLine(line, stop.coordinates, past, to + STOP_REACH);
    if (snap.off > STOP_REACH) {
      return {...stop, at: fallback};
    }
    past = snap.along;
    return {...stop, at: snap.along};
  };
  const all = [place(fromStop, from), ...between.map(stop => place(stop, null)), place(toStop, to)];
  return {stops: all, counted: stops !== undefined};
}

export type Fix = {at: number; coordinates: Point; accuracy: number; course?: number};

export type Progress = {
  part: number;
  along: number;
  /** A ride starts with waiting for it. */
  riding: boolean;
  arrived: boolean;
  /** The last reading that could be placed on the route, and when. */
  seen: {along: number; at: number};
  /** Readings in a row that were clearly off the route, and since when. */
  stray: {count: number; since: number};
};

export const startProgress = (now: number): Progress => ({
  part: 0,
  along: 0,
  riding: false,
  arrived: false,
  seen: {along: 0, at: now},
  stray: {count: 0, since: 0},
});

const NOT_STRAY = {count: 0, since: 0};
/** Metres from the line that still count as on it, before allowing for poor GPS. */
const LANE = {walk: 35, drive: 45, ride: 300};
/** Metres in a second that nobody goes faster than. */
const FASTEST = {walk: 4, drive: 45, ride: 35};
/** Going back by less than this is put down to GPS. */
const JITTER = 35;
/** A reading vaguer than this says too little to act on. */
export const VAGUE = 120;
/** Without a reading for this long on a ride, the timetable's pace takes over. */
export const LOST = 20_000;

const stopNear = (stop: GuideStop, {coordinates}: Fix) =>
  stop.coordinates ? metresBetween(stop.coordinates, coordinates) : Infinity;

export function advance(guide: Guide, progress: Progress, fix: Fix): Progress {
  const part = guide.parts[progress.part];
  if (progress.arrived || !part || fix.accuracy > VAGUE) {
    return progress;
  }
  if (part.kind === 'ride') {
    return progress.riding ? ride(guide, progress, part, fix) : wait(guide, progress, part, fix);
  }

  const lane = Math.max(LANE[part.kind], fix.accuracy * 1.5);
  const seconds = Math.max(1, (fix.at - progress.seen.at) / 1000);
  const ahead = progress.along + 60 + seconds * FASTEST[part.kind];
  let snap = snapToLine(guide.line, fix.coordinates, Math.max(part.from, progress.along - 60), Math.min(part.to, ahead));
  if (snap.off > lane) {
    // They may have cut a corner, or gone back.
    snap = snapToLine(guide.line, fix.coordinates, part.from, part.to);
  }
  if (snap.off > lane) {
    return stray(progress, fix);
  }
  // A little way back is the reading, not the person: it must not bring a turn back.
  const along = progress.along - snap.along < JITTER ? Math.max(progress.along, snap.along) : snap.along;
  const next = {...progress, along, seen: {along, at: fix.at}, stray: NOT_STRAY};
  const left = part.to - along;
  const following = guide.parts[progress.part + 1];
  if (!following) {
    return left <= (part.kind === 'drive' ? 35 : 20) ? {...next, arrived: true} : next;
  }
  // Under the tracks and downstairs a phone may never get closer than this.
  const near = Math.max(45, Math.min(fix.accuracy, 90));
  const atStop = following.kind === 'ride' && stopNear(following.stops[0], fix) <= near;
  return left <= near || atStop ? enter(guide, next, progress.part + 1, fix.at) : next;
}

const stray = (progress: Progress, {at}: Fix): Progress => {
  const {count, since} = progress.stray;
  return {...progress, stray: {count: count + 1, since: count === 0 ? at : since}};
};

function enter(guide: Guide, progress: Progress, part: number, at: number): Progress {
  if (part >= guide.parts.length) {
    return {...progress, arrived: true};
  }
  const along = guide.parts[part].from;
  return {...progress, part, along, riding: false, seen: {along, at}, stray: NOT_STRAY};
}

/** Waiting at a stop, until they move off along the line. */
function wait(guide: Guide, progress: Progress, part: RidePart, fix: Fix): Progress {
  const snap = snapToLine(guide.line, fix.coordinates, part.from, part.to);
  const start = part.stops[0].at ?? part.from;
  const departs = Date.parse(part.leg.departAt ?? '');
  const early = !Number.isNaN(departs) && fix.at < departs - 60_000;
  // Well before it is due this may be a stroll, unless it goes on: an earlier one came.
  const gone = Math.min((part.to - start) / 2, early ? 600 : 250);
  if (snap.off <= 50 && snap.along - start > gone) {
    return {...progress, riding: true, along: snap.along, seen: {along: snap.along, at: fix.at}, stray: NOT_STRAY};
  }
  const away = Math.min(stopNear(part.stops[0], fix), metresBetween(pointAt(guide.line, part.from), fix.coordinates));
  return away - fix.accuracy > 200 && snap.off > 50 ? stray(progress, fix) : {...progress, stray: NOT_STRAY};
}

function ride(guide: Guide, progress: Progress, part: RidePart, fix: Fix): Progress {
  const end = part.stops[part.stops.length - 1].at ?? part.to;
  const next = guide.parts[progress.part + 1];
  if (next && next.kind !== 'ride' && end - progress.along < 250) {
    // Off the train once they are down the street rather than along the line.
    const walk = snapToLine(guide.line, fix.coordinates, next.from, next.to);
    const track = snapToLine(guide.line, fix.coordinates, part.from, part.to);
    const gone = walk.along - next.from;
    // The walk may go back along the line, so there only once they have been at the stop.
    const turned = track.off > walk.off + 15 && gone > 25;
    if (walk.off <= 30 && (turned || (end - progress.along < 60 && gone > 60))) {
      return advance(guide, enter(guide, progress, progress.part + 1, fix.at), fix);
    }
  }
  const snap = snapToLine(guide.line, fix.coordinates, Math.max(part.from, progress.along - 200), part.to);
  if (snap.off > LANE.ride) {
    return stray(progress, fix);
  }
  // A train does not go back; a jump backwards is a poor reading.
  const along = Math.max(progress.along, snap.along);
  return {...progress, along, seen: {along, at: fix.at}, stray: NOT_STRAY};
}

/** "I'm on the train." */
export function board(guide: Guide, progress: Progress, now: number): Progress {
  const part = guide.parts[progress.part];
  const along = part.kind === 'ride' ? (part.stops[0].at ?? part.from) : part.from;
  return {...progress, riding: true, along, seen: {along, at: now}, stray: NOT_STRAY};
}

/** "I'm off the train." */
export const alight = (guide: Guide, progress: Progress, now: number): Progress =>
  enter(guide, progress, progress.part + 1, now);

/** Clearly off the route: several readings in a row over some seconds, not one bad one. */
export const isOffRoute = ({stray: {count, since}}: Progress, now: number) =>
  count >= 4 && now - since >= 6000;

export type View = {
  /** Where they are along the route, for the map. */
  along: number;
  /** Metres and seconds to the end, and when that is. */
  metres: number;
  seconds: number;
  arrive: number;
} & (
  | {
      stage: 'move';
      drive: boolean;
      move: TurnStep;
      /** Metres to it, or null when its place is not certain. */
      distance: number | null;
      then: TurnStep | null;
      /** Everything after this move, the end of this part included. */
      rest: TurnStep[];
    }
  | {stage: 'board'; part: RidePart; departs: number | null; next: WalkPart | null}
  | {
      stage: 'ride';
      part: RidePart;
      /** The stops passed, the first one included. */
      passed: number;
      /** Stops until they get off, that one included; null when they are not known. */
      left: number | null;
      /** Get off at the next stop, or at the one they are pulling in to. */
      off: 'next' | 'now' | null;
      /** Seconds to where they get off. */
      toStop: number;
      /** Worked out from the time, because the phone cannot tell where it is. */
      byTime: boolean;
      next: WalkPart | null;
    }
  | {stage: 'arrived'; side: string | null}
);

/** Past a turn by this much, the next one is what matters. */
const PAST = 8;
/** How long the first instruction stays: which way to set off. */
const SET_OFF = 15;

export function viewOf(guide: Guide, progress: Progress, destination: string, now: number): View {
  const {parts, line} = guide;
  const part = parts[progress.part];
  const timed = part?.kind === 'ride' && progress.riding ? ridePace(part, progress, now) : null;
  const along = timed?.along ?? progress.along;
  const share = part ? clamp((part.to - along) / (part.to - part.from || 1)) : 0;
  const seconds = part
    ? share * part.seconds + parts.slice(progress.part + 1).reduce((sum, {seconds: more}) => sum + more, 0)
    : 0;
  // A timetable gets there no earlier than it says while a ride is still ahead.
  const ridesAhead = parts.slice(progress.part).some(({kind}) => kind === 'ride');
  const arrive = Math.max(now + seconds * 1000, ridesAhead ? (guide.scheduled ?? 0) : 0);
  const base = {along, metres: Math.max(0, line.length - along), seconds, arrive};
  const following = parts[progress.part + 1];
  const next = following && following.kind !== 'ride' ? following : null;

  if (progress.arrived || !part) {
    const last = parts[parts.length - 1];
    return {...base, stage: 'arrived', side: last && last.kind !== 'ride' ? last.side : null};
  }
  if (part.kind === 'ride') {
    if (!progress.riding) {
      const departs = Date.parse(part.leg.departAt ?? '');
      return {...base, stage: 'board', part, departs: Number.isNaN(departs) ? null : departs, next};
    }
    return {...base, stage: 'ride', part, next, ...timed!, ...stopsLeft(part, timed!, now, progress)};
  }

  const upcoming = part.moves.filter((move, i) =>
    i === 0
      ? along < move.about + SET_OFF
      : along < (move.at !== null ? move.at + PAST : move.about + 20),
  );
  const end: TurnStep = {
    turn: 'arrive',
    lead: following ? 'Go to' : null,
    main: following?.kind === 'ride' ? following.stops[0].name || `the ${rideName(following.leg)}` : destination,
    distance: null,
  };
  const [move, then] = [...upcoming, null];
  const setOff = move === part.moves[0];
  const distance = !move ? part.to - along : setOff || move.at === null ? null : Math.max(0, move.at - along);
  return {...base, stage: 'move', drive: part.kind === 'drive', move: move ?? end, distance, then: move ? (then ?? end) : null, rest: move ? [...upcoming.slice(1), end] : []};
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Where the ride is now: as last seen, or at the timetable's pace since. */
function ridePace(part: RidePart, {along, seen}: Progress, now: number) {
  const end = part.stops[part.stops.length - 1].at ?? part.to;
  const byTime = now - seen.at > LOST;
  const pace = (part.to - part.from) / (part.seconds || 1);
  const reached = byTime ? Math.min(end, seen.along + (pace * (now - seen.at)) / 1000) : along;
  return {along: reached, byTime, toStop: pace > 0 ? Math.max(0, end - reached) / pace : 0};
}

function stopsLeft(part: RidePart, {along, toStop, byTime}: ReturnType<typeof ridePace>, now: number, {seen}: Progress) {
  const {stops, counted} = part;
  const last = stops.length - 1;
  const known = counted && stops.every(stop => stop.at !== null);
  let passed = 1;
  if (known) {
    passed = Math.min(last, Math.max(1, stops.filter(stop => stop.at! <= along + 40).length));
  } else if (counted) {
    // Stops with no place on the map: share them out over the ride.
    passed = Math.min(last, 1 + Math.floor(last * (1 - clamp(toStop / (part.seconds || 1)))));
  }
  const left = counted ? last - passed + 1 : null;
  // Uncounted, the last two minutes are the best warning there is.
  const soon = left === null ? toStop <= 120 : left === 1;
  const now_ = byTime ? toStop === 0 && now > seen.at : toStop > 0 ? (stops[last].at ?? part.to) - along <= 150 : true;
  return {passed, left, off: !soon ? null : now_ ? ('now' as const) : ('next' as const)};
}

/** Which way the route goes from here, for turning the map, which ignores a negative bearing. */
export function headingAt(line: RouteLine, along: number): number {
  const from = Math.min(along, Math.max(0, line.length - 25));
  return (bearing(pointAt(line, from), pointAt(line, from + 25)) + 360) % 360;
}

/** A direction this close to the route's, in degrees, is the route's: the rest is GPS. */
const ALIGNED = 35;
/** After this long a direction of movement says nothing about now. */
const TURNED = 5000;

/** Which way they are going: as the phone says while moving, or else as the route goes. */
export function facingOf(route: number, fix: Fix | null, now: number): number {
  if (fix?.course === undefined || now - fix.at > TURNED) {
    return route;
  }
  const apart = Math.abs(((fix.course - route + 540) % 360) - 180);
  return apart <= ALIGNED ? route : fix.course;
}

/** "Left on" for "Turn left onto", where a banner has little room. */
export function brief({lead, main}: TurnStep): string {
  const [, how, side] = /^Turn (?:(slight|sharp)(?:ly)? )?(left|right) onto$/i.exec(lead ?? '') ?? [];
  const words = side ? `${how ? `${how} ` : ''}${side} on` : lead;
  const all = [words, main].filter(Boolean).join(' ');
  return all[0].toUpperCase() + all.slice(1);
}

/** Rounded as far as GPS can be trusted: "250 ft", "0.4 mi", or "Now". */
export function guideDistance(metres: number): string {
  const feet = metres / 0.3048;
  if (feet < 40) {
    return 'Now';
  }
  if (feet < 1000) {
    const step = feet < 300 ? 10 : 50;
    return `${Math.round(feet / step) * step} ft`;
  }
  return `${(metres / METRES.mi).toFixed(1)} mi`;
}
