import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

import type {RouteResult} from '../../api/types';
import {DirectionsAction} from '../DirectionsAction';

const ROUTE: RouteResult = {
  mode: 'transit',
  distanceMeters: 10201,
  durationSeconds: 1920,
  geometry: {type: 'LineString', coordinates: [[-87.6273, 41.8715], [-87.6553, 41.9484]]},
  legs: [
    {mode: 'walk', distanceMeters: 298, durationSeconds: 300, instructions: ['Walk 0.2 mi to Harrison']},
    {mode: 'subway', distanceMeters: 9500, durationSeconds: 1260, instructions: ['Board Red Line toward Howard at Harrison']},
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
    expect(texts()).toContain('2. Board Red Line toward Howard at Harrison');

    await pressText('Clear');
    expect(onClear).toHaveBeenCalled();
  });

  it('allows a retry of the same mode after an error', async () => {
    const {button, texts} = await render({mode: 'drive', error: 'Driving directions are unavailable right now.'});

    expect(texts()).toContain('Driving directions are unavailable right now.');
    expect(button('Driving directions here').props.disabled).toBe(false);
  });
});
