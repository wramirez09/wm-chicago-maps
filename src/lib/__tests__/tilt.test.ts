import {isTilted, TILT, zoomForPitch} from '../tilt';

describe('zoomForPitch', () => {
  it('asks for more zoom when leaning back on iOS, and the same less coming up', () => {
    const extra = zoomForPitch(15, 0, 55, 'ios') - 15;
    expect(extra).toBeCloseTo(0.802, 2);
    expect(zoomForPitch(15, 55, 0, 'ios')).toBeCloseTo(15 - extra);
  });

  it('changes nothing at a constant pitch, or on Android', () => {
    expect(zoomForPitch(15, 55, 55, 'ios')).toBe(15);
    expect(zoomForPitch(15, 0, 55, 'android')).toBe(15);
  });
});

it('counts the 3D view as tilted and a flat map as not', () => {
  expect(isTilted(TILT.pitch)).toBe(true);
  expect(isTilted(0)).toBe(false);
});
