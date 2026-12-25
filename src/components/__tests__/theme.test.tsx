import React from 'react';
import {StatusBar} from 'react-native';
import * as ReactNative from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

import App from '../../../App';
import {settingsStorage} from '../../api/storage';
import {CHICAGO_CENTER} from '../../config/map';
import {THEMES} from '../../config/theme';
import {zoomForPitch} from '../../lib/tilt';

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

beforeEach(() => settingsStorage.clearAll());
afterEach(() => jest.restoreAllMocks());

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
  // The zoom allows for how iOS applies a tilt; see zoomForPitch.
  const zoom = zoomForPitch(view.zoom, 0, view.pitch, ReactNative.Platform.OS);
  expect(mockStarts).toEqual([expect.anything(), {...view, zoom}]);
  expect(tree.root.findByType(StatusBar).props.barStyle).toBe('light-content');

  await act(async () => tree.unmount());
  jest.useRealTimers();
});

describe('theme choice', () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  const open = () =>
    act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });
  const close = () => act(async () => tree.unmount());
  const option = (label: string) =>
    tree.root.findAll(n => n.props.accessibilityLabel === label && n.props.accessibilityRole)[0]!;
  const openLayers = () => act(async () => option('Map layers').props.onPress());

  beforeEach(() => jest.useFakeTimers());
  afterEach(async () => {
    await close();
    jest.useRealTimers();
  });

  it('switches the look, and is remembered at the next launch', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('light');
    await open();
    await openLayers();
    expect(option('Summer day').props.accessibilityState).toEqual({checked: true});
    await act(async () => option('Neon night').props.onPress());
    expect(mockMapProps.mapStyle).toBe(THEMES.night.mapStyle);
    expect(tree.root.findByType(StatusBar).props.barStyle).toBe('light-content');

    await close();
    await open();
    await openLayers();
    expect(option('Neon night').props.accessibilityState).toEqual({checked: true});
  });

  it('keeps a tilt that was still on its way', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('light');
    await open();
    await openLayers();
    await act(async () => option('3D').props.onPress());
    await act(async () => option('Neon night').props.onPress());
    expect(mockStarts.at(-1)).toMatchObject({pitch: 55, bearing: 30});
  });

  it("wins over the phone's setting", async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('dark');
    await open();
    await openLayers();
    await act(async () => option('Summer day').props.onPress());
    expect(mockMapProps.mapStyle).toBe(THEMES.day.mapStyle);
    expect(settingsStorage.getString('theme')).toBe('day');
  });

  it('keeps a night choice saved by the first night theme', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('light');
    settingsStorage.set('theme', 'neon');
    await open();
    expect(mockMapProps.mapStyle).toBe(THEMES.night.mapStyle);
  });
});
