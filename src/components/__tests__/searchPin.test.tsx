import React from 'react';
import {Linking} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

import App from '../../../App';
import {ApiError, apiRequest} from '../../api/client';
import {PLACE_ZOOM} from '../../config/map';
import {LandmarkOverlay} from '../overlays/LandmarkOverlay';
import {SearchPinOverlay} from '../overlays/SearchPinOverlay';
import {SearchBar} from '../SearchBar';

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

const AT: [number, number] = [-87.6233, 41.8827];
const SPOT = {id: 'a', lookupId: 'amzn-1', name: 'Lou’s Diner', title: 'Lou’s Diner', subtitle: '1 W Lake St, Chicago', center: AT};

describe('searching for a place', () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  let details: () => unknown;
  let geocoded: unknown[];

  beforeEach(async () => {
    jest.useFakeTimers();
    mockEaseTo.mockClear();
    geocoded = [];
    details = () => {
      throw new ApiError(404, 'Not found', '');
    };
    (apiRequest as jest.Mock).mockReset().mockImplementation(async (path: string) => {
      if (path === '/v1/geocode/details') {
        return details();
      }
      if (path === '/v1/geocode') {
        return {type: 'FeatureCollection', features: geocoded};
      }
      throw new ApiError(503, 'not in this test', '');
    });
    await act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });
  });
  afterEach(async () => {
    await act(async () => tree.unmount());
    jest.useRealTimers();
  });

  const search = () => tree.root.findByType(SearchBar).props;
  const pin = () => tree.root.findByType(SearchPinOverlay).props;
  const find = (label: string) =>
    tree.root.findAll(n => n.props.accessibilityLabel === label && n.props.onPress)[0];
  const press = (label: string) => act(async () => find(label)!.props.onPress());
  const settle = () => act(async () => jest.advanceTimersByTimeAsync(50));
  const says = (text: string) => tree.root.findAll(n => n.props.children === text).length > 0;
  const result = {
    id: 'landmark:1', title: 'Cloud Gate', subtitle: 'Landmark', kind: 'landmark', layer: 'landmarks',
    accent: '#fff', center: AT, zoom: PLACE_ZOOM, live: {kind: 'place', id: 'p1'},
  };

  it('zooms in and drops a pin, which brings the card back after it is closed', async () => {
    await act(async () => search().onSelect(result));
    expect(mockEaseTo).toHaveBeenLastCalledWith(expect.objectContaining({center: AT, zoom: PLACE_ZOOM}));
    expect(pin().at).toEqual(AT);
    await press('Dismiss');
    expect(find('Dismiss')).toBeUndefined();
    expect(pin().at).toEqual(AT);
    await act(async () => pin().onPress({}));
    expect(find('Dismiss')).toBeDefined();
    expect(says('Cloud Gate')).toBe(true);
  });

  it('takes the pin and its card away when the search is cleared', async () => {
    await act(async () => search().onSelectAddress(SPOT));
    await act(async () => search().onClear());
    expect(pin().at).toBeNull();
    expect(find('Dismiss')).toBeUndefined();
  });

  it('shows where a place is, its phone and website, and opens its reviews', async () => {
    details = () => ({name: 'Lou’s Diner', address: '1 W Lake St', phone: '+13125550100', website: 'https://www.lous.example/menu'});
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await act(async () => search().onSelectAddress(SPOT));
    await settle();
    expect(apiRequest).toHaveBeenCalledWith(
      '/v1/geocode/details', expect.anything(), expect.objectContaining({query: {id: 'amzn-1'}}),
    );
    expect(says('1 W Lake St, Chicago')).toBe(true);
    await press('Call (312) 555-0100');
    expect(open).toHaveBeenLastCalledWith('tel:+13125550100');
    await press('Open lous.example');
    expect(open).toHaveBeenLastCalledWith('https://www.lous.example/menu');
    await press('See reviews');
    expect(says('No reviews yet')).toBe(true);
    expect(find('Write a review')).toBeDefined();
    await press('Close reviews');
    expect(find('See reviews')).toBeDefined();
  });

  it('leaves the name and the country out of a looked-up address', async () => {
    geocoded = [{type: 'Feature', id: 'x', geometry: {type: 'Point', coordinates: AT}, properties: {name: 'Cloud Gate', label: 'Cloud Gate, Chicago'}}];
    details = () => ({name: 'Cloud Gate', address: 'Cloud Gate, 201 E Randolph St, Chicago, IL 60602, United States', phone: null, website: null});
    await act(async () => search().onSelect(result));
    await settle();
    expect(says('201 E Randolph St, Chicago, IL 60602')).toBe(true);
  });

  it('never opens anything but a web page from a website', async () => {
    details = () => ({name: null, address: null, phone: null, website: 'tel:5550100'});
    await act(async () => search().onSelectAddress(SPOT));
    await settle();
    expect(says('No phone or website listed')).toBe(true);
  });

  it('finds a landmark by name only where it is, never a namesake far away', async () => {
    const at = (lng: number, lat: number, label: string) => ({
      type: 'Feature', id: `id-${label.split(' ')[2]}`, geometry: {type: 'Point', coordinates: [lng, lat]}, properties: {name: 'Cloud Gate', label},
    });
    geocoded = [at(-87.7, 41.95, 'Cloud Gate, 9 Far St, Chicago'), at(-87.62327, 41.88271, 'Cloud Gate, 201 E Randolph St, Chicago')];
    await act(async () => search().onSelect(result));
    await settle();
    expect(says('201 E Randolph St, Chicago')).toBe(true);
    expect(says('Phone and website unavailable right now')).toBe(true);
    const asked = (apiRequest as jest.Mock).mock.calls.filter(([path]) => path === '/v1/geocode/details');
    expect(asked.map(([, , {query}]) => query)).toEqual([{id: 'id-201'}]);
  });

  it('offers no contacts or reviews for a plain address', async () => {
    await act(async () => search().onSelectAddress({...SPOT, name: null, title: '1060 W Addison St'}));
    await settle();
    expect(pin().at).toEqual(AT);
    expect(says('Contact')).toBe(false);
    expect(find('See reviews')).toBeUndefined();
  });

  it('hides the pin while directions lead somewhere else', async () => {
    await act(async () => search().onSelectAddress(SPOT));
    await press('Walking directions here');
    expect(pin().at).toEqual(AT);
    await press('Clear');
    await act(async () =>
      tree.root.findByType(LandmarkOverlay).props.onPress({
        nativeEvent: {features: [{geometry: {type: 'Point', coordinates: [-87.6, 41.9]}, properties: {id: '1', name: 'The Bean'}}]},
      }),
    );
    expect(pin().at).toEqual(AT);
    await press('Walking directions here');
    expect(pin().at).toBeNull();
    await press('Clear');
    expect(pin().at).toEqual(AT);
  });

  it('shows all of a street or line, without a pin', async () => {
    await act(async () => search().onSelectAddress(SPOT));
    await act(async () =>
      search().onSelect({...result, live: undefined, layer: 'arterials', bounds: [-87.7, 41.8, -87.6, 41.95]}),
    );
    expect(mockEaseTo.mock.calls.at(-1)[0].zoom).toBeLessThan(PLACE_ZOOM);
    expect(pin().at).toBeNull();
  });
});
