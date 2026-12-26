/** Measuring along a route's line, in metres from its start. */
import {metresBetween} from './geo';

type Point = [number, number];

export type RouteLine = {
  points: Point[];
  /** How far along each point is. */
  along: number[];
  length: number;
};

export function measureLine(coordinates: readonly (readonly number[])[]): RouteLine {
  const points: Point[] = [];
  const along: number[] = [];
  for (const [lng, lat] of coordinates) {
    const last = points[points.length - 1];
    const step = last ? metresBetween(last, [lng, lat]) : 0;
    if (last && step === 0) {
      continue;
    }
    points.push([lng, lat]);
    along.push((along[along.length - 1] ?? 0) + step);
  }
  return {points, along, length: along[along.length - 1] ?? 0};
}

export function pointAt({points, along}: RouteLine, distance: number): Point {
  let next = along.findIndex(d => d >= distance);
  if (next < 0) {
    next = points.length - 1;
  }
  if (next === 0) {
    return points[0];
  }
  const span = along[next] - along[next - 1];
  const t = Math.min(1, Math.max(0, (distance - along[next - 1]) / span));
  const [a, b] = [points[next - 1], points[next]];
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}

export type Snap = {along: number; off: number};

/** The nearest place on the line to a point, looking only between two distances. */
export function snapToLine(line: RouteLine, point: Point, from = 0, to = line.length): Snap {
  const {points, along} = line;
  const squeeze = Math.cos((point[1] * Math.PI) / 180);
  const best: Snap = {along: from, off: Infinity};
  for (let i = 1; i < points.length; i++) {
    if (along[i] < from || along[i - 1] > to) {
      continue;
    }
    const [a, b] = [points[i - 1], points[i]];
    const [bx, by] = [(b[0] - a[0]) * squeeze, b[1] - a[1]];
    const [px, py] = [(point[0] - a[0]) * squeeze, point[1] - a[1]];
    const span = along[i] - along[i - 1];
    const t = (px * bx + py * by) / (bx * bx + by * by || 1);
    const at = Math.min(to, Math.max(from, along[i - 1] + Math.min(1, Math.max(0, t)) * span));
    const off = metresBetween(point, pointAt({points: [a, b], along: [along[i - 1], along[i]], length: span}, at));
    if (off < best.off) {
      best.along = at;
      best.off = off;
    }
  }
  return best;
}

/** Compass bearing from one point to another. */
export function bearing([aLng, aLat]: Point, [bLng, bLat]: Point): number {
  const east = (bLng - aLng) * Math.cos((aLat * Math.PI) / 180);
  return (Math.atan2(east, bLat - aLat) * 180) / Math.PI;
}

/** How sharply the line bends here: right is positive, left negative. */
export function bendAt(line: RouteLine, distance: number, reach = 18): number {
  const here = pointAt(line, distance);
  const before = pointAt(line, Math.max(0, distance - reach));
  const after = pointAt(line, Math.min(line.length, distance + reach));
  return ((bearing(here, after) - bearing(before, here) + 540) % 360) - 180;
}
