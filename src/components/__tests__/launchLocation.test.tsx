import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import Geolocation from '@react-native-community/geolocation';
import {request, check} from 'react-native-permissions';

import App from '../../../App';

const mockEaseTo = jest.fn();
let mockMapProps: Record<string, any> = {};

jest.mock('@maplibre/maplibre-react-native', () => {
  const mockReact = require('react');
  return {
    ...jest.requireActual('../../../__mocks__/@maplibre/maplibre-react-native'),
    Map: (props: any) => {
      mockMapProps = props;
      return props.children;
    },
    Camera: ({ref}: any) => {
      mockReact.useImperativeHandle(ref, () => ({easeTo: mockEaseTo, setStop: jest.fn()}));
      return null;
    },
  };
});

// The provider renders nothing until native reports insets, which Jest never does.
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const locate = Geolocation.getCurrentPosition as jest.Mock;
const fixAt = (longitude: number, latitude: number) => ({
  coords: {longitude, latitude, accuracy: 10},
  timestamp: 0,
});

describe('location at launch', () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  let deliver: (fix: unknown) => void;

  beforeEach(async () => {
    jest.useFakeTimers();
    mockEaseTo.mockClear();
    (check as jest.Mock).mockResolvedValue('denied');
    (request as jest.Mock).mockResolvedValue('granted');
    locate.mockReset().mockImplementation(success => {
      deliver = success;
    });
  });

  afterEach(async () => {
    await act(async () => tree.unmount());
    jest.useRealTimers();
  });

  const launch = () =>
    act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });
  const styleLoads = () => act(async () => mockMapProps.onDidFinishLoadingStyle());
  const fixArrives = (lng: number, lat: number) => act(async () => deliver(fixAt(lng, lat)));

  it('zooms to the user once both the map and the fix are ready', async () => {
    await launch();
    await fixArrives(-87.65, 41.94);
    expect(mockEaseTo).not.toHaveBeenCalled();
    await styleLoads();
    expect(mockEaseTo).toHaveBeenCalledTimes(1);
    expect(mockEaseTo).toHaveBeenCalledWith(
      expect.objectContaining({center: [-87.65, 41.94], zoom: 16}),
    );
  });

  it('leaves the map alone when the user got there first', async () => {
    await launch();
    await styleLoads();
    const button = tree.root.findAll(
      node => node.props.accessibilityLabel === 'Bus and train times' && node.props.onPress,
    )[0]!;
    await act(async () => button.props.onPress());
    await fixArrives(-87.65, 41.94);
    expect(mockEaseTo).not.toHaveBeenCalled();
  });

  it('stays on the city for a user outside Chicago', async () => {
    await launch();
    await styleLoads();
    await fixArrives(-122.4, 37.78);
    expect(mockEaseTo).not.toHaveBeenCalled();
  });

  it('stays on the city when permission is refused', async () => {
    (request as jest.Mock).mockResolvedValue('blocked');
    await launch();
    await styleLoads();
    expect(locate).not.toHaveBeenCalled();
    expect(mockEaseTo).not.toHaveBeenCalled();
  });
});
