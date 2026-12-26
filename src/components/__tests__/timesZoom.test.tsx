import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

import App from '../../../App';
import {ApiError, apiRequest} from '../../api/client';
import {PLACE_ZOOM} from '../../config/map';
import {SearchPinOverlay} from '../overlays/SearchPinOverlay';
import {TimesPanel} from '../TimesPanel';

const mockEaseTo = jest.fn();
jest.mock('@maplibre/maplibre-react-native', () => {
  const {useImperativeHandle} = require('react');
  return {
    ...jest.requireActual('../../../__mocks__/@maplibre/maplibre-react-native'),
    Camera: ({ref}: any) => {
      useImperativeHandle(ref, () => ({easeTo: mockEaseTo, setStop: jest.fn()}));
      return null;
    },
  };
});
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../../api/client', () => ({
  ...jest.requireActual('../../api/client'),
  apiRequest: jest.fn(),
}));

const AT: [number, number] = [-87.651, 41.94];
const STOP = {id: '1828', name: 'Clark & Belmont', coordinates: AT};
/** Three miles off, so fitting it on screen would mean zooming well out. */
const FAR_BUS = {id: 'b1', route: '22', coordinates: [-87.63, 41.9]};

describe('asking for times', () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  let answer: unknown;

  beforeEach(async () => {
    jest.useFakeTimers();
    (apiRequest as jest.Mock).mockReset().mockImplementation(async (path: string) => {
      if (path === '/v1/transit/next-bus') {
        return answer;
      }
      if (path === '/v1/transit/vehicles') {
        return {fetchedAt: '2026-12-26T12:00:00Z', vehicles: [FAR_BUS]};
      }
      throw new ApiError(503, 'not in this test', '');
    });
    await act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });
    await act(async () => find('Bus and train times').props.onPress());
    mockEaseTo.mockClear();
  });
  afterEach(async () => {
    await act(async () => tree.unmount());
    jest.useRealTimers();
  });

  const find = (label: string) =>
    tree.root.findAll(n => n.props.accessibilityLabel === label && n.props.onPress)[0]!;
  const pin = () => tree.root.findByType(SearchPinOverlay).props;
  const type = (label: string, text: string) =>
    act(async () =>
      tree.root
        .findAll(n => n.props.accessibilityLabel === label && n.props.onChangeText)[0]!
        .props.onChangeText(text),
    );
  const askBus = async () => {
    await type('Bus number', '22');
    await type('Stop or cross streets. Leave empty for the closest stop', 'Clark & Belmont');
    await act(async () => find('Get bus times').props.onPress());
    await act(async () => jest.advanceTimersByTimeAsync(2000));
  };

  it.each(['ARRIVALS', 'NO_ARRIVALS'])('closes in on the stop and pins it: %s', async kind => {
    answer = {speech: 'x', answer: {kind, routeId: '22', minutes: [4]}, stop: STOP};
    await askBus();
    // Once: the bus three miles off must not zoom it back out.
    expect(mockEaseTo).toHaveBeenCalledTimes(1);
    expect(mockEaseTo).toHaveBeenCalledWith(expect.objectContaining({zoom: PLACE_ZOOM}));
    expect(pin().at).toEqual(AT);
    // A new question takes the old stop's pin away.
    await type('Bus number', '8');
    expect(pin().at).toBeNull();
  });

  it('leaves the map alone when no stop was found', async () => {
    answer = {speech: 'Which corner?', answer: {kind: 'STOP_NOT_FOUND'}};
    await askBus();
    expect(mockEaseTo).not.toHaveBeenCalled();
    expect(pin().at).toBeNull();
  });

  it('closes in on a station and pins it', async () => {
    const station = {id: '41320', name: 'Belmont', lines: ['Red'], coordinates: AT};
    await act(async () => {
      tree.root.findByType(TimesPanel).props.onTrainAnswer({station, lines: ['Red']});
      tree.root.findByType(TimesPanel).props.onModeChange('train');
    });
    expect(mockEaseTo).toHaveBeenLastCalledWith(expect.objectContaining({zoom: PLACE_ZOOM}));
    expect(pin().at).toEqual(AT);
  });
});
