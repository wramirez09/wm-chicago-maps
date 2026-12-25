import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

import type {RouteData} from '../../api/route';
import {DirectionsAction} from '../DirectionsAction';

const ROUTE: RouteData = {
  mode: 'transit',
  distanceMeters: 10201,
  durationSeconds: 1920,
  geometry: {type: 'LineString', coordinates: [[-87.6273, 41.8715], [-87.6553, 41.9484]]},
  legs: [
    {mode: 'walk', distanceMeters: 298, durationSeconds: 300, instructions: ['Walk 0.2 mi to Harrison']},
    {mode: 'subway', distanceMeters: 9500, durationSeconds: 1260, instructions: ['Board Red Line toward Howard at Harrison']},
  ],
};

const BUS_TRIP: RouteData = {
  ...ROUTE,
  legs: [
    {mode: 'walk', distanceMeters: 500, durationSeconds: 480, instructions: ['Head south on S State St.']},
    {
      mode: 'bus',
      distanceMeters: 1900,
      durationSeconds: 480,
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
    {mode: 'walk', distanceMeters: 20, durationSeconds: 20, instructions: []},
  ],
};

async function render(props: Partial<React.ComponentProps<typeof DirectionsAction>> = {}) {
  const onRequest = jest.fn();
  const onClear = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(() => {
    renderer = ReactTestRenderer.create(
      <DirectionsAction
        mode={null}
        route={null}
        loading={false}
        error={null}
        onRequest={onRequest}
        onClear={onClear}
        {...props}
      />,
    );
  });
  const button = (label: string) =>
    renderer.root.find(n => n.props.accessibilityLabel === label && n.props.onPress);
  const texts = () =>
    renderer.root.findAllByType(Text).map(n => [n.props.children].flat().join(''));
  const pressText = (text: string) =>
    act(() => {
      renderer.root
        .find(n => n.props.onPress && n.findAllByType(Text).some(t => t.props.children === text))
        .props.onPress();
    });
  return {onRequest, onClear, button, texts, pressText};
}

describe('DirectionsAction', () => {
  it('offers walking, transit and driving, and requests the one tapped', async () => {
    const {button, onRequest} = await render();

    for (const label of ['Walking directions here', 'Public transit directions here', 'Driving directions here']) {
      button(label).props.onPress();
    }

    expect(onRequest.mock.calls).toEqual([['walk'], ['transit'], ['drive']]);
  });

  it('lets another mode be chosen while one is loading', async () => {
    const {button} = await render({mode: 'transit', loading: true});

    expect(button('Public transit directions here').props.disabled).toBe(true);
    expect(button('Walking directions here').props.disabled).toBe(false);
  });

  it('shows time and distance, with the steps behind a tap', async () => {
    const {texts, pressText, onClear} = await render({mode: 'transit', route: ROUTE});

    expect(texts()).toContain('32 min · 6.3 mi');
    expect(texts().join()).not.toContain('Board Red Line');

    await pressText('Steps');
    // Legs without the detailed fields fall back to their instructions.
    expect(texts()).toEqual(expect.arrayContaining(['🚶 Walk', '🚇 Train', '21 min', 'Board Red Line toward Howard at Harrison']));

    await pressText('Clear');
    expect(onClear).toHaveBeenCalled();
  });

  it('groups a transit trip into walk, ride, walk', async () => {
    const {texts, pressText} = await render({mode: 'transit', route: BUS_TRIP});
    await pressText('Steps');

    expect(texts()).toEqual(
      expect.arrayContaining([
        '🚶 Walk to Roosevelt & State',
        '🚌 Bus 12 toward Central/Harrison',
        '7:51 AM · Board at Roosevelt & State',
        '12:05 PM · Get off at Roosevelt & Morgan',
        'Scheduled times, not live',
        '🚶 Walk',
        // 20 seconds: never "0 min".
        '1 min',
      ]),
    );
    expect(texts()).not.toContain('Roosevelt & Canal');
    expect(texts()).not.toContain('Head south on S State St.');

    await pressText('Ride 2 stops');
    expect(texts()).toContain('Roosevelt & Canal');

    await pressText('Show turns');
    expect(texts()).toContain('Head south on S State St.');
  });

  it('joins two walks in a row into one', async () => {
    const [walk, ...rest] = BUS_TRIP.legs;
    const legs = [
      {...walk, instructions: ['Head south', 'Arrive at the entrance.']},
      {...walk, durationSeconds: 60, instructions: ['Go inside']},
      ...rest,
    ];
    const {texts, pressText} = await render({mode: 'transit', route: {...BUS_TRIP, legs}});
    await pressText('Steps');

    // The first is the mode button.
    expect(texts().filter(t => t.startsWith('🚶')).slice(1)).toEqual(['🚶 Walk to Roosevelt & State', '🚶 Walk']);
    expect(texts()).toContain('9 min');
    await pressText('Show turns');
    expect(texts()).toEqual(expect.arrayContaining(['Head south', 'Go inside']));
    expect(texts()).not.toContain('Arrive at the entrance.');
  });

  it('keeps a numbered list for walking and driving', async () => {
    const legs = [{mode: 'drive', distanceMeters: 1, durationSeconds: 60, instructions: ['Head north', 'Turn left']}];
    const {texts, pressText} = await render({mode: 'drive', route: {...ROUTE, mode: 'drive', legs}});
    await pressText('Steps');

    expect(texts()).toEqual(expect.arrayContaining(['1. Head north', '2. Turn left']));
  });

  it('allows a retry of the same mode after an error', async () => {
    const {button, texts} = await render({mode: 'drive', error: 'Driving directions are unavailable right now.'});

    expect(texts()).toContain('Driving directions are unavailable right now.');
    expect(button('Driving directions here').props.disabled).toBe(false);
  });
});
