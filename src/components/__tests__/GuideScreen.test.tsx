import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import Geolocation from '@react-native-community/geolocation';
import React from 'react';
import {AccessibilityInfo} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

import {fetchRoute, type RouteData} from '../../api/route';
import type {EventGroup} from '../../lib/events';
import {GuideScreen} from '../GuideScreen';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('../../api/route', () => ({...jest.requireActual('../../api/route'), fetchRoute: jest.fn()}));

const at = (east: number, north: number): [number, number] => [-87.63 + east / 82_880, 41.88 + north / 111_320];
const leg = {mode: 'walk', distanceMeters: 500, durationSeconds: 360};
const ROUTE: RouteData = {
  ...leg,
  geometry: {type: 'LineString', coordinates: [at(0, 0), at(0, 200), at(300, 200)]},
  legs: [{...leg, instructions: ['Head north on N A St. Go for 656 ft.', 'Turn right onto W B St. Go for 0.2 mi.', 'Arrive at W B St. Your destination is on the right.']}],
};
const EVENT = {key: 'e', title: 'Night Market', venue: 'Canal Yard', ongoing: false, times: [{start: Date.parse('2026-12-25T20:00:00-06:00'), end: null}]} as unknown as EventGroup;

describe('GuideScreen', () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  const easeTo = jest.fn();
  const calls = {onView: jest.fn(), onWholeRoute: jest.fn(), onRoute: jest.fn(), onFacing: jest.fn(), onEnd: jest.fn(), onDone: jest.fn()};
  const client = new QueryClient();
  const screen = (view: 'follow' | 'route' = 'follow') => (
    <QueryClientProvider client={client}>
      <GuideScreen
        route={ROUTE} mode="walk" destination="Cafe" to={at(300, 200)} event={EVENT} stations={[]}
        cameraRef={{current: {easeTo} as any}} angle={{current: {pitch: 55, bearing: 0}}} view={view} {...calls}
      />
    </QueryClientProvider>
  );
  const walkTo = async (east: number, north: number, seconds = 1, moving = {}) => {
    await act(async () => jest.advanceTimersByTimeAsync(seconds * 1000));
    const [longitude, latitude] = at(east, north);
    const took = (Geolocation.watchPosition as jest.Mock).mock.calls[0][0];
    await act(async () => took({coords: {longitude, latitude, accuracy: 8, ...moving}, timestamp: Date.now()}));
  };
  const label = (start: string) => tree.root.findAll(n => n.props.accessibilityLabel?.startsWith?.(start))[0];
  const says = (text: string) => tree.root.findAll(n => n.props.children === text).length > 0;
  const press = (text: string) => act(async () => tree.root.findAll(n => n.props.accessibilityLabel === text && n.props.onPress)[0].props.onPress());

  beforeEach(async () => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    (Geolocation.getCurrentPosition as jest.Mock).mockImplementation(() => {});
    jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    await act(async () => {
      tree = ReactTestRenderer.create(screen());
    });
  });
  afterEach(async () => {
    await act(async () => tree.unmount());
    expect(Geolocation.clearWatch).toHaveBeenCalled();
    client.clear();
    jest.useRealTimers();
  });

  it('shows the next move, follows along, and tells a screen reader each move once', async () => {
    expect(label('Head north on N A St. Then right on W B St')).toBeDefined();
    await walkTo(0, 100);
    expect(label('350 ft. Right on W B St. Then Cafe')).toBeDefined();
    await walkTo(0, 120);
    const heard = (AccessibilityInfo.announceForAccessibility as jest.Mock).mock.calls.map(([text]) => text);
    expect(heard).toEqual(['Head north on N A St', '350 ft, Right on W B St']);
    expect(easeTo).toHaveBeenLastCalledWith(expect.objectContaining({pitch: 55, zoom: 17}));
  });

  it('points the arrow the way they are going, or along the route when that is not known', async () => {
    const faces = () => calls.onFacing.mock.lastCall![0];
    await walkTo(0, 100, 1, {heading: 12, speed: 1.4});
    expect(faces()).toBe(0);
    await walkTo(0, 95, 1, {heading: 181, speed: 1.4});
    expect(faces()).toBe(181);
    await walkTo(0, 95, 1, {heading: 270, speed: 0.1});
    expect(faces()).toBe(0);
    await walkTo(0, 95, 1, {heading: -1, speed: 1.4});
    expect(faces()).toBe(0);
    await walkTo(0, 95, 1, {heading: 181, speed: 1.4});
    await act(async () => jest.advanceTimersByTimeAsync(10_000));
    expect(faces()).toBe(0);
  });

  it('shows the whole route and leaves the map there until asked to follow', async () => {
    await press('See the whole route');
    expect(calls.onWholeRoute).toHaveBeenCalled();
    await act(async () => tree.update(screen('route')));
    easeTo.mockClear();
    await walkTo(0, 100);
    expect(easeTo).not.toHaveBeenCalled();
    await press('Follow me');
    expect(calls.onView).toHaveBeenLastCalledWith('follow');
  });

  it('asks for one new route when off it, and waits before asking again', async () => {
    (fetchRoute as jest.Mock).mockRejectedValue(new Error('down'));
    await walkTo(0, 100);
    for (let i = 0; i < 20; i++) {
      await walkTo(-150, 100);
    }
    expect(fetchRoute).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 70; i++) {
      await walkTo(-150, 100);
    }
    expect(fetchRoute).toHaveBeenCalledTimes(2);
    expect(calls.onRoute).not.toHaveBeenCalled();
  });

  it('takes the new route and says how it compares', async () => {
    const found = {...ROUTE, geometry: {...ROUTE.geometry, coordinates: [at(-150, 100), at(-150, 200), at(300, 200)]}};
    (fetchRoute as jest.Mock).mockResolvedValue(found);
    await walkTo(0, 100);
    for (let i = 0; i < 9; i++) {
      await walkTo(-150, 100);
    }
    expect(calls.onRoute).toHaveBeenCalledWith(found);
    expect(tree.root.findAll(n => /^New route, /.test(String(n.props.children))).length).toBeGreaterThan(0);
  });

  it('shows no distance once the location stops coming', async () => {
    await walkTo(0, 100);
    await act(async () => jest.advanceTimersByTimeAsync(30_000));
    expect(says('350 ft')).toBe(false);
    expect(says('Your location is not coming through')).toBe(true);
  });

  it('ends at the place, with the event the trip was for', async () => {
    await walkTo(0, 150, 60);
    await walkTo(150, 200, 90);
    await walkTo(290, 200, 90);
    expect(says('You’re here')).toBe(true);
    expect(says('It’s on your right')).toBe(true);
    expect(says('Night Market')).toBe(true);
    await press('See event');
    expect(calls.onDone).toHaveBeenCalledWith(EVENT);
  });
});
