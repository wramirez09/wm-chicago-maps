import React from 'react';
import {StatusBar} from 'react-native';
import * as ReactNative from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

import App from '../../../App';
import {CHICAGO_CENTER} from '../../config/map';
import {THEMES} from '../../config/theme';

let mockMapProps: Record<string, any> = {};
const mockStarts: any[] = [];

jest.mock('@maplibre/maplibre-react-native', () => {
  const {useState} = require('react');
  return {
    ...jest.requireActual('../../../__mocks__/@maplibre/maplibre-react-native'),
    Map: (props: any) => {
      mockMapProps = props;
      return props.children;
    },
    // Like the native camera, only the first value counts.
    Camera: ({initialViewState}: any) => {
      useState(() => mockStarts.push(initialViewState));
      return null;
    },
  };
});

// The provider renders nothing until native reports insets, which Jest never does.
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

it('changes look with the phone, and keeps the map where it was', async () => {
  jest.useFakeTimers();
  const scheme = jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('light');
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  expect(mockMapProps.mapStyle).toBe(THEMES.day.mapStyle);
  expect(mockStarts).toEqual([expect.objectContaining({center: CHICAGO_CENTER})]);

  const view = {center: [-87.65, 41.94], zoom: 15, bearing: 30, pitch: 50};
  await act(async () =>
    mockMapProps.onRegionDidChange({nativeEvent: {...view, bounds: [-87.7, 41.9, -87.6, 42]}}),
  );
  scheme.mockReturnValue('dark');
  await act(async () => tree.update(<App />));

  expect(mockMapProps.mapStyle).toBe(THEMES.night.mapStyle);
  expect(mockStarts).toEqual([expect.anything(), view]);
  expect(tree.root.findByType(StatusBar).props.barStyle).toBe('light-content');

  await act(async () => tree.unmount());
  jest.useRealTimers();
});
