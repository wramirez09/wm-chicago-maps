import {useCallback, useEffect, useRef, useState} from 'react';

import {fetchRoute, type RouteData, type RouteMode} from '../api/route';
import {type Coordinates, getCurrentPosition, watchPosition} from './device/location';
import {advance, alight, board, buildGuide, facingOf, type Fix, type Guide, headingAt, isOffRoute, type Progress, startProgress, VAGUE, viewOf} from './guidance';

export type GuideNotice = {title: string; note?: string};

type State = {guide: Guide; progress: Progress; now: number; fix: Fix | null};

/** With no reading for this long, the phone is asked for one. */
const QUIET = 8000;
/** After this long without one, the last is too old to measure from. */
const UNSEEN = 20_000;
/** A reading older than this when it arrives was kept from before. */
const OLD = 30_000;
/** At least this long between new routes, doubling each time one cannot be had. */
const REROUTE_WAIT = 30_000;
const NOTICE_TIME = 8000;

type Options = {
  route: RouteData;
  mode: RouteMode;
  destination: string;
  to: [number, number];
  onRoute: (route: RouteData) => void;
};

/** Follows a route with the phone's location, and finds a new one when it is left. */
export function useGuidance({route, mode, destination, to, onRoute}: Options) {
  const [state, setState] = useState<State>(() => {
    const now = Date.now();
    return {guide: buildGuide(route), progress: startProgress(now), now, fix: null};
  });
  const [notice, setNotice] = useState<GuideNotice | null>(null);
  const [finding, setFinding] = useState(false);
  const latest = useRef(state);
  latest.current = state;

  const take = useCallback((position: Coordinates) => {
    const now = Date.now();
    if (now - position.timestamp > OLD) {
      return;
    }
    const fix: Fix = {
      at: now,
      coordinates: [position.longitude, position.latitude],
      accuracy: position.accuracy ?? 30,
      course: position.course,
    };
    setState(current => ({
      ...current,
      now,
      // Too vague to be the last word on where they are.
      fix: fix.accuracy > VAGUE ? current.fix : fix,
      progress: advance(current.guide, current.progress, fix),
    }));
  }, []);

  useEffect(() => {
    const ignore = () => {};
    const stop = watchPosition(take, ignore, {highAccuracy: true, distanceFilterMeters: 0, maximumAgeMs: 0});
    const timer = setInterval(() => {
      const now = Date.now();
      setState(current => ({...current, now}));
      // A phone standing still may stop reporting, which is not the same as being lost.
      if (now - (latest.current.fix?.at ?? 0) > QUIET) {
        getCurrentPosition({highAccuracy: true, maximumAgeMs: 0, timeoutMs: 4000}).then(take, ignore);
      }
    }, 5000);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, [take]);

  const request = useRef<AbortController | null>(null);
  const wait = useRef(REROUTE_WAIT);
  const askedAt = useRef(-Infinity);
  useEffect(() => () => request.current?.abort(), []);

  const reroute = useCallback(async () => {
    const {fix, guide, progress} = latest.current;
    if (!fix || request.current) {
      return;
    }
    const asked = new AbortController();
    request.current = asked;
    askedAt.current = Date.now();
    setFinding(true);
    const before = viewOf(guide, progress, destination, Date.now()).arrive;
    try {
      const found = await fetchRoute(mode, fix.coordinates, to, asked.signal);
      if (asked.signal.aborted) {
        return;
      }
      const now = Date.now();
      const next = buildGuide(found);
      const start = startProgress(now);
      wait.current = REROUTE_WAIT;
      setNotice({title: `New route, ${compare(viewOf(next, start, destination, now).arrive - before)}`});
      setState(current => ({...current, now, guide: next, progress: start}));
      onRoute(found);
    } catch {
      if (!asked.signal.aborted) {
        wait.current = Math.min(wait.current * 2, 4 * REROUTE_WAIT);
        setNotice({title: 'No new route right now', note: 'The old one is still on the map.'});
      }
    } finally {
      if (!asked.signal.aborted) {
        request.current = null;
        setFinding(false);
      }
    }
  }, [destination, mode, onRoute, to]);

  const off = isOffRoute(state.progress, state.now);
  useEffect(() => {
    if (off && Date.now() - askedAt.current >= wait.current) {
      reroute();
    }
  }, [off, reroute, state.now]);

  useEffect(() => {
    if (!notice) {
      return;
    }
    const timer = setTimeout(() => setNotice(null), NOTICE_TIME);
    return () => clearTimeout(timer);
  }, [notice]);

  const act = (change: typeof board) => () =>
    setState(current => {
      const now = Date.now();
      return {...current, now, progress: change(current.guide, current.progress, now)};
    });

  const view = viewOf(state.guide, state.progress, destination, state.now);
  // Until the first reading, they are where the route was asked from.
  const unseen = state.now - (state.fix?.at ?? state.progress.seen.at) > UNSEEN;
  const status: GuideNotice | null = finding
    ? {title: 'Finding a new route'}
    : (notice ??
      (unseen && view.stage === 'move'
        ? {title: 'Your location is not coming through', note: 'Follow the street names until it is back.'}
        : off
          ? {title: 'You’re off the route'}
          : null));

  const heading = headingAt(state.guide.line, view.along);

  return {
    guide: state.guide,
    /** Which way the route goes from here, and which way they are going. */
    heading,
    facing: Math.round(facingOf(heading, state.fix, state.now)),
    view: unseen && view.stage === 'move' ? {...view, distance: null} : view,
    /** Off the line, the map follows the person instead. */
    at: off || state.progress.stray.count > 1 ? (state.fix?.coordinates ?? null) : null,
    now: state.now,
    notice: status,
    onBoard: act(board),
    onAlight: act(alight),
    onNewTrip: reroute,
  };
}

function compare(difference: number): string {
  const minutes = Math.round(difference / 60_000);
  if (minutes === 0) {
    return 'same arrival time';
  }
  return `${Math.abs(minutes)} min ${minutes > 0 ? 'later' : 'sooner'}`;
}
