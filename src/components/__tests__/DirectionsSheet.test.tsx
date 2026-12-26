import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

import type {RouteData} from '../../api/route';
import {DirectionsAction} from '../DirectionsAction';
import {DirectionsSheet} from '../DirectionsSheet';
import {readableOn} from '../TripTimeline';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const base = {distanceMeters: 500, durationSeconds: 480};
const BUS_TRIP: RouteData = {
  mode: 'transit',
  distanceMeters: 10201,
  durationSeconds: 1920,
  geometry: {type: 'LineString', coordinates: [[-87.6273, 41.8715], [-87.6553, 41.9484]]},
  legs: [
    {...base, mode: 'walk', instructions: ['Head south on S State St. Go for 0.3 mi.', 'Arrive at the entrance.']},
    {...base, mode: 'walk', durationSeconds: 60, instructions: ['Go inside']},
    {
      ...base,
      mode: 'bus',
      instructions: ['Board bus 12 toward Central/Harrison at Roosevelt & State'],
      line: '12',
      headsign: 'Central/Harrison',
      departAt: '2026-12-25T07:51:00-06:00',
      arriveAt: '2026-12-25T12:05:00-06:00',
      timesAre: 'scheduled',
      fromStop: {name: 'Roosevelt & State'},
      toStop: {name: 'Roosevelt & Morgan'},
      stops: [{name: 'Roosevelt & Canal'}],
    },
    {...base, mode: 'walk', durationSeconds: 20, instructions: ['Arrive at Morgan. Your destination is on the right.']},
  ],
};
const DRIVE: RouteData = {
  ...BUS_TRIP,
  mode: 'drive',
  legs: [{...base, mode: 'drive', instructions: ['Head north on S State St. Go for 1.1 mi.', 'Turn left. Go for 72 ft.', 'Arrive at Kimball.']}],
};

async function render(props: Partial<React.ComponentProps<typeof DirectionsSheet>> = {}) {
  const calls = {onRequest: jest.fn(), onClear: jest.fn(), onStart: jest.fn(), onSteps: jest.fn(), onDown: jest.fn(), onHeight: jest.fn()};
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(() => {
    renderer = ReactTestRenderer.create(
      <DirectionsSheet
        destination="Canal Yard" mode="transit" route={null} askedAt={Date.parse('2026-12-25T07:00:00-06:00')}
        times={{}} loading={false} error={null} steps={false} down={false} maxHeight={600} {...calls} {...props}
      />,
    );
  });
  const text = (children: unknown): string =>
    [children].flat(5).map(c => (React.isValidElement(c) ? text((c.props as any).children) : (c ?? ''))).join('');
  const texts = () => renderer.root.findAllByType(Text).map(n => text(n.props.children).replace(/\s+/g, ' '));
  const button = (label: string) =>
    renderer.root.findAll(n => n.props.accessibilityLabel?.startsWith(label) && n.props.onPress)[0];
  const press = (label: string) => act(() => button(label).props.onPress());
  return {...calls, texts, button, press};
}

it('offers walking, transit and driving on a card', async () => {
  const onRequest = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(() => {
    renderer = ReactTestRenderer.create(<DirectionsAction onRequest={onRequest} />);
  });
  for (const label of ['Walking directions here', 'Public transit directions here', 'Driving directions here']) {
    renderer.root.find(n => n.props.accessibilityLabel === label && n.props.onPress).props.onPress();
  }
  expect(onRequest.mock.calls).toEqual([['walk'], ['transit'], ['drive']]);
});

describe('DirectionsSheet', () => {
  it('offers Start only once there is a route', async () => {
    expect((await render({loading: true})).button('Start')).toBeUndefined();
    const {onStart, press} = await render({route: DRIVE, mode: 'drive'});
    await press('Start');
    expect(onStart).toHaveBeenCalled();
  });

  it('shows a time only for the ways already asked about, and lets another be chosen while one loads', async () => {
    const {button, onRequest, press} = await render({loading: true, times: {walk: 2040}});
    expect(button('Walk').props.accessibilityLabel).toBe('Walk, 34 min');
    expect(button('Drive').props.accessibilityLabel).toBe('Drive');
    expect(button('Transit').props.disabled).toBe(true);
    await press('Drive');
    expect(onRequest).toHaveBeenCalledWith('drive');
  });

  it('outlines a transit trip: when to leave, its parts and the first thing to do', async () => {
    const {texts, onSteps, press} = await render({route: BUS_TRIP});
    expect(texts()).toEqual(
      expect.arrayContaining([
        // Nine minutes of walking before a 7:51 bus.
        'Leave by', '7:42 AM', 'Get there', '12:05 PM', 'Scheduled times, not live',
        '9', 'Bus 12, 8', 'First, walk to Roosevelt & State', 'Head south on S State St',
      ]),
    );
    expect(texts()).not.toContain('Board at Roosevelt & State');
    await press('All steps');
    expect(onSteps).toHaveBeenCalledWith(true);
  });

  it('lists every step of a transit trip, with turns in view and stops behind a tap', async () => {
    const {texts, press} = await render({route: BUS_TRIP, steps: true});
    expect(texts()).toEqual(
      expect.arrayContaining([
        '32 min to Canal Yard', 'Leave your location', 'Walk 9 min 0.6 mi', 'Head south on S State St, 0.3 mi', 'Go inside',
        'Board at Roosevelt & State', 'Bus 12', 'Toward Central/Harrison', 'Ride 2 stops, 8 min', 'Scheduled times, not live',
        'Get off at Roosevelt & Morgan', 'The stop after Roosevelt & Canal',
        // 20 seconds: never "0 min".
        'Walk 1 min 0.3 mi', 'Canal Yard', 'On your right',
      ]),
    );
    expect(texts().join()).not.toContain('Arrive at');
    expect(texts()).not.toContain('Roosevelt & Canal');
    await press('Ride 2 stops');
    expect(texts()).toContain('Roosevelt & Canal');
  });

  it('says live only for real-time answers', async () => {
    const legs = BUS_TRIP.legs.map(leg => (leg.line ? {...leg, timesAre: 'realtime' as const} : leg));
    const {texts} = await render({route: {...BUS_TRIP, legs}, steps: true});
    expect(texts()).toContain('Live');
    expect(texts()).not.toContain('Scheduled times, not live');
  });

  it('falls back to the wording it was given when a ride has no details', async () => {
    const legs = [{...base, mode: 'subway', instructions: ['Board Red Line toward Howard at Harrison']}];
    const outline = await render({route: {...BUS_TRIP, legs}});
    expect(outline.texts()).toEqual(expect.arrayContaining(['32 min, 6.3 mi', 'First, board the Train']));
    const {texts} = await render({route: {...BUS_TRIP, legs}, steps: true});
    expect(texts()).toEqual(
      expect.arrayContaining(['Board the Train', 'Board Red Line toward Howard at Harrison', 'Ride 8 min', 'Get off']),
    );
    expect(texts()).not.toContain('Scheduled times, not live');
  });

  it('shows a drive turn by turn at once', async () => {
    const {texts, button} = await render({mode: 'drive', route: DRIVE});
    expect(texts()).toEqual(
      expect.arrayContaining(['6.3 mi, get there 7:32 AM', 'Head north on', 'S State St', '1.1 mi', 'Turn left', '72 ft', 'Canal Yard']),
    );
    expect(button('All steps')).toBeUndefined();
  });

  it('says so when transit turns out to be a walk, and can be asked again', async () => {
    const walk = {...DRIVE, legs: [{...DRIVE.legs[0], mode: 'walk'}]};
    const {texts, press, onRequest} = await render({mode: 'transit', route: walk});
    expect(texts()).toContain('No bus or train gets you there sooner than walking.');
    await press('Transit');
    expect(onRequest).toHaveBeenCalledWith('transit');
    expect((await render({mode: 'walk', route: walk})).texts().join()).not.toContain('No bus or train');
  });

  it('pulls down to a title, and can be cleared', async () => {
    const down = await render({route: BUS_TRIP, steps: true, down: true});
    expect(down.texts()).toEqual(['32 min to Canal Yard']);
    await down.press('Show directions');
    expect(down.onDown).toHaveBeenCalledWith(false);
    const {press, onClear} = await render({route: BUS_TRIP});
    await press('Clear');
    expect(onClear).toHaveBeenCalled();
  });

  it('allows a retry of the same way after an error', async () => {
    const {button, texts} = await render({mode: 'drive', error: 'Driving directions are unavailable right now.'});
    expect(texts()).toContain('Driving directions are unavailable right now.');
    expect(button('Drive').props.disabled).toBe(false);
  });
});

it('writes on a line colour in whichever of ink and white reads better', () => {
  expect(readableOn('#f9e300')).not.toBe('#ffffff');
  expect(readableOn('#62361b')).toBe('#ffffff');
});
