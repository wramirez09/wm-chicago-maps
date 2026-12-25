import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

import App from '../../../App';
import {LayerToggle} from '../LayerToggle';
import {TimesPanel} from '../TimesPanel';

// The provider renders nothing until native reports insets, which Jest never does.
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const STOP = {id: '1828', name: 'Clark & Belmont', coordinates: [-87.651, 41.94]} as any;

describe('buses shown for a stop opened from bus times', () => {
  let tree: ReactTestRenderer.ReactTestRenderer;

  beforeEach(async () => {
    jest.useFakeTimers();
    await act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });
  });

  afterEach(async () => {
    await act(async () => tree.unmount());
    jest.useRealTimers();
  });

  const busesOn = () => tree.root.findByType(LayerToggle).props.visibility.bus;
  const toggle = (key: string) =>
    act(async () => tree.root.findByType(LayerToggle).props.onToggle(key));
  const showStop = () =>
    act(async () => tree.root.findByType(TimesPanel).props.onShowStop(STOP, '22'));
  const closeCard = () =>
    act(async () =>
      tree.root
        .findAll(n => n.props.accessibilityLabel === 'Dismiss' && n.props.onPress)[0]!
        .props.onPress(),
    );

  it('go away with the card', async () => {
    expect(busesOn()).toBe(false);
    await showStop();
    expect(busesOn()).toBe(true);
    await closeCard();
    expect(busesOn()).toBe(false);
  });

  it('stay when the user had turned Buses on', async () => {
    await toggle('bus');
    await showStop();
    await closeCard();
    expect(busesOn()).toBe(true);
  });

  it('turn off from the chip in one tap', async () => {
    await showStop();
    await toggle('bus');
    expect(busesOn()).toBe(false);
  });
});
