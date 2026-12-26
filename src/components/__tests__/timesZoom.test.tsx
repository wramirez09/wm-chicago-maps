import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

import App from '../../../App';
import {ApiError, apiRequest} from '../../api/client';
import {PLACE_ZOOM} from '../../config/map';
import {SearchPinOverlay} from '../overlays/SearchPinOverlay';
import {TimesPanel} from '../TimesPanel';
import {VehicleOverlay} from '../overlays/VehicleOverlay';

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
  let approaching: () => unknown;
  let asked: string[];

  beforeEach(async () => {
    jest.useFakeTimers();
    asked = [];
    approaching = () => {
      throw new ApiError(503, 'not in this test', '');
    };
    (apiRequest as jest.Mock).mockReset().mockImplementation(async (path: string, _schema: unknown, options: any) => {
      asked.push(path);
      if (path === '/v1/transit/approaching') {
        expect(options.query.stop).toBe(options.query.mode === 'bus' ? STOP.id : '41320');
        return approaching();
      }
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

  const markers = (mode: string) =>
    tree.root.findAllByType(VehicleOverlay).find(n => n.props.mode === mode)!.props.vehicles;
  const shows = (text: string) =>
    tree.root.findAll(n => [n.props.children].flat().join('') === text).length > 0;
  const coming = (id: string | null, minutes: number, coordinates: unknown = [-87.64, 41.93]) => ({
    id, minutes, destination: 'Howard', coordinates, heading: 342,
  });

  it('shows the next buses each way instead of the whole route', async () => {
    answer = {speech: 'x', answer: {kind: 'ARRIVALS', routeId: '22', minutes: [4]}, stop: STOP};
    approaching = () => ({
      route: '22',
      directions: [
        {direction: 'Southbound', toward: 'Harrison', vehicles: [coming('a', 3), coming('b', 9, null)]},
        {direction: 'Northbound', vehicles: []},
      ],
    });
    await askBus();
    expect(markers('bus').map(({id, minutes}: any) => [id, minutes])).toEqual([['a', 3]]);
    expect(asked).not.toContain('/v1/transit/vehicles');
    expect(shows('Southbound to Harrison')).toBe(true);
    expect(shows('then 9 min')).toBe(true);
    expect(shows('None on the way right now')).toBe(true);
    // Out to see it, and back in on the stop.
    const toggle = (text: string) =>
      act(async () => {
        expect(shows(text)).toBe(true);
        tree.root
          .findAll(n => n.props.onPress && n.props.accessibilityRole === 'button')
          .find(n => n.findAll(t => t.props.children === text).length > 0)!
          .props.onPress();
      });
    await toggle('See the next bus · 22');
    expect(mockEaseTo.mock.lastCall![0].zoom).toBeLessThan(PLACE_ZOOM);
    await toggle('Back to the stop');
    expect(mockEaseTo.mock.lastCall![0].zoom).toBe(PLACE_ZOOM);
    expect(shows('See the next bus · 22')).toBe(true);

    // Kept current while the panel is open, and not after.
    const polls = () => asked.filter(path => path === '/v1/transit/approaching').length;
    const before = polls();
    await act(async () => jest.advanceTimersByTimeAsync(31_000));
    expect(polls()).toBe(before + 1);
    await act(async () => find('Close times').props.onPress());
    await act(async () => jest.advanceTimersByTimeAsync(65_000));
    expect(polls()).toBe(before + 1);
    expect(markers('bus')).toEqual([]);
  });

  it('falls back to the whole route when those are unavailable', async () => {
    answer = {speech: 'x', answer: {kind: 'ARRIVALS', routeId: '22', minutes: [4]}, stop: STOP};
    await askBus();
    expect(markers('bus').map(({id}: any) => id)).toEqual(['b1']);
    expect(shows('4 min')).toBe(true);
  });

  it('asks about each line at a station', async () => {
    approaching = () => ({route: 'Red', directions: [{direction: 'Toward Howard', vehicles: [coming('909', 2)]}]});
    const station = {id: '41320', name: 'Belmont', lines: ['Red', 'Brown'], coordinates: AT};
    await act(async () => {
      tree.root.findByType(TimesPanel).props.onTrainAnswer({station, lines: ['Red', 'Brown']});
      tree.root.findByType(TimesPanel).props.onModeChange('train');
    });
    await act(async () => jest.advanceTimersByTimeAsync(100));
    expect(asked.filter(path => path === '/v1/transit/approaching')).toHaveLength(2);
    expect(markers('rail').map(({id}: any) => id)).toEqual(['909']);
  });
});
