import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

import App from '../../../App';
import {settingsStorage} from '../../api/storage';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

describe('3D view', () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  const open = async () => {
    await act(async () => { tree = ReactTestRenderer.create(<App />); });
    await act(async () => option('Map layers').props.onPress());
  };
  const close = () => act(async () => tree.unmount());
  const option = (label: string) =>
    tree.root.findAll(n => n.props.accessibilityLabel === label && n.props.accessibilityRole)[0]!;
  const button = () => option('3D');
  const settleAt = (pitch: number) =>
    act(async () =>
      tree.root
        .findAll(n => n.props.onRegionDidChange)[0]!
        .props.onRegionDidChange({
          nativeEvent: {bounds: [-87.7, 41.8, -87.6, 41.9], zoom: 15, center: [-87.65, 41.85], pitch, bearing: 0},
        }),
    );

  beforeEach(() => {
    jest.useFakeTimers();
    settingsStorage.clearAll();
  });
  afterEach(async () => {
    await close();
    jest.useRealTimers();
  });

  it('switches, and is remembered at the next launch', async () => {
    await open();
    expect(button().props.accessibilityState).toEqual({checked: false});
    await act(async () => button().props.onPress());
    expect(button().props.accessibilityState).toEqual({checked: true});
    await close();
    await open();
    expect(button().props.accessibilityState).toEqual({checked: true});
  });

  it('follows a tilt made with two fingers', async () => {
    await open();
    await settleAt(50);
    expect(button().props.accessibilityState).toEqual({checked: true});
    await settleAt(0);
    expect(button().props.accessibilityState).toEqual({checked: false});
  });
});
