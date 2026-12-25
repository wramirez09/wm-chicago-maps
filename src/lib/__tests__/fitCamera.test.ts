import {boundsOf, fitCamera} from '../fitCamera';

const SCREEN = {width: 400, height: 900};
const COVERED = {top: 200, bottom: 300, left: 30, right: 30};
const LIMITS = {min: 9, max: 16};

/** Where a point lands on screen, by the same Mercator maths the map uses. */
function onScreen([lng, lat]: number[], camera: {center: [number, number]; zoom: number}) {
  const world = 512 * 2 ** camera.zoom;
  const y = (deg: number) =>
    (0.5 - Math.log(Math.tan(Math.PI / 4 + (deg * Math.PI) / 360)) / (2 * Math.PI)) * world;
  return {
    x: SCREEN.width / 2 + ((lng - camera.center[0]) / 360) * world,
    y: SCREEN.height / 2 + y(lat) - y(camera.center[1]),
  };
}

it('fits a route into the clear part of the screen, as large as it goes', () => {
  const bounds = boundsOf([[-87.6273, 41.8715], [-87.6553, 41.9484]])!;
  const camera = fitCamera(bounds, SCREEN, COVERED, LIMITS);
  const top = onScreen([bounds[0], bounds[3]], camera);
  const bottom = onScreen([bounds[2], bounds[1]], camera);
  // Taller than wide, so the height is what fills.
  expect(top.y).toBeCloseTo(200, 0);
  expect(bottom.y).toBeCloseTo(600, 0);
  expect(top.x).toBeGreaterThan(30);
  expect(bottom.x).toBeLessThan(370);
});

it('stays within the zoom limits', () => {
  expect(fitCamera([-87.65, 41.9, -87.65, 41.9], SCREEN, COVERED, LIMITS).zoom).toBe(16);
  expect(fitCamera([-90, 40, -80, 45], SCREEN, COVERED, LIMITS).zoom).toBe(9);
});

it('has no bounds for no points', () => {
  expect(boundsOf([])).toBeNull();
});
