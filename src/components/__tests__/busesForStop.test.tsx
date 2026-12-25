import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

import App from '../../../App';
import {BusOverlay} from '../overlays/BusOverlay';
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

  const press = (label: string) =>
    act(async () =>
      tree.root
        .findAll(n => n.props.accessibilityLabel === label && n.props.accessibilityRole)[0]!
        .props.onPress(),
    );
  const busesOn = () => tree.root.findByType(BusOverlay).props.visible;
  const toggleBuses = async () => {
    await press('Map layers');
    await press('Buses');
  };
  const showStop = () =>
    act(async () => tree.root.findByType(TimesPanel).props.onShowStop(STOP, '22'));
  const closeCard = () => press('Dismiss');

  it('go away with the card', async () => {
    expect(busesOn()).toBe(false);
    await showStop();
    expect(busesOn()).toBe(true);
    await closeCard();
    expect(busesOn()).toBe(false);
  });

  it('stay when the user had turned Buses on', async () => {
    await toggleBuses();
    await showStop();
    await closeCard();
    expect(busesOn()).toBe(true);
  });

  it('turn off from the Layers panel in one tap', async () => {
    await showStop();
    await toggleBuses();
    expect(busesOn()).toBe(false);
  });

  it('switching a layer keeps the open card', async () => {
    await showStop();
    await toggleBuses();
    await press('Close map layers');
    expect(tree.root.findAll(n => n.props.accessibilityLabel === 'Dismiss')).not.toHaveLength(0);
  });
});
