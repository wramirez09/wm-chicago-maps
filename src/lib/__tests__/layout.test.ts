import {layoutOf} from '../layout';
import {degreesPerPoint, pointBeside} from '../tracking';

describe('layoutOf', () => {
  it.each([
    ['iPhone', 440, 956, 'phone'],
    ['iPhone on its side', 956, 440, 'phone'],
    ['iPad mini', 744, 1133, 'portrait'],
    ['iPad mini on its side', 1133, 744, 'landscape'],
    ['iPad Pro 11', 834, 1210, 'portrait'],
    ['iPad Pro 13 on its side', 1376, 1032, 'landscape'],
    ['narrow window on an iPad', 600, 1000, 'phone'],
    ['small window on an iPad', 900, 700, 'portrait'],
  ])('%s', (_, width, height, expected) => {
    expect(layoutOf({width, height})).toBe(expected);
  });
});

describe('pointBeside', () => {
  it('follows the turn of the map', () => {
    const size = degreesPerPoint(15);
    const [lng, lat] = pointBeside([0, 0], {right: 100}, 15, 90);
    expect(lng).toBeCloseTo(0);
    expect(lat).toBeCloseTo(-100 * size);
    expect(pointBeside([0, 0], {up: 100}, 15, 90)[0]).toBeCloseTo(100 * size);
  });
});
