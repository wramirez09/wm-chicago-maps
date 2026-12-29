import React from 'react';
import {Dimensions} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

import App from '../../../App';
import {apiRequest} from '../../api/client';
import {settingsStorage} from '../../api/storage';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('../../api/client', () => ({...jest.requireActual('../../api/client'), apiRequest: jest.fn()}));

const listing = (title: string, startsAt: string, free = false, source = 'library') => ({
  type: 'Feature',
  geometry: {type: 'Point', coordinates: [-87.63, 41.88]},
  properties: {
    id: title, title, startsAt, endsAt: null, venueName: 'Hall', placeId: null, source, url: null, free,
  },
});
const turn = (width: number, height: number) => {
  const size = {width, height, scale: 2, fontScale: 1};
  Dimensions.set({window: size, screen: size});
};

describe('on a tablet', () => {
  const phone = Dimensions.get('window');
  let tree: ReactTestRenderer.ReactTestRenderer;
  const settle = () => act(async () => { await jest.advanceTimersByTimeAsync(50); });
  const find = (label: string) =>
    tree.root.findAll(n => n.props.accessibilityRole && n.props.accessibilityLabel?.startsWith(label))[0];
  const press = async (label: string) => {
    await act(async () => find(label).props.onPress());
    await settle();
  };
  const open = async (width: number, height: number) => {
    turn(width, height);
    await act(async () => { tree = ReactTestRenderer.create(<App />); });
    await settle();
  };

  beforeEach(() => {
    jest.useFakeTimers({now: Date.parse('2026-12-26T18:00:00Z')});
    settingsStorage.clearAll();
    (apiRequest as jest.Mock).mockImplementation(async (path: string) => {
      if (path === '/v1/events') {
        return {
          type: 'FeatureCollection',
          features: [listing('Matinee', '2026-12-26T19:00:00Z', true), listing('Concert', '2026-12-27T04:00:00Z')],
        };
      }
      throw new Error('not in this test');
    });
  });
  afterEach(async () => {
    await act(async () => tree.unmount());
    Dimensions.set({window: phone, screen: phone});
    jest.useRealTimers();
  });

  it('on its side, lists what is on beside the map and opens an event next to the list', async () => {
    await open(1194, 834);
    expect(find('Matinee')).toBeDefined();
    await press('Concert');
    expect(find('Close event')).toBeDefined();
    expect(find('Matinee')).toBeDefined();
    await press('Directions');
    expect(find('Close event')).toBeUndefined();
    expect(find('Walking directions here')).toBeDefined();
  });

  it('upright, keeps the first event open beside the list', async () => {
    await open(834, 1194);
    await press('Events');
    expect(find('Close event')).toBeUndefined();
    expect(find('Matinee').props.accessibilityState).toEqual({selected: true});
    await press('Concert');
    expect(find('Concert').props.accessibilityState).toEqual({selected: true});
  });

  it('filters the list, and lists them all by when they start', async () => {
    await open(834, 1194);
    await press('See all events');
    expect(find('9 PM and later') ?? tree.root.findAll(n => n.props.children === '9 PM and later')[0]).toBeDefined();
    await press('More filters');
    await press('Late');
    expect(find('Show 1 event')).toBeDefined();
    await press('Show 1 event');
    expect(find('Matinee')).toBeUndefined();
    expect(find('More filters').props.accessibilityState).toEqual({selected: true});
  });

  it('keeps the open event when it is turned', async () => {
    await open(1194, 834);
    await press('Events');
    await press('Concert');
    await act(async () => turn(834, 1194));
    await settle();
    expect(find('Concert').props.accessibilityState).toEqual({selected: true});
  });

  it('credits JamBase once on each screen that shows its events', async () => {
    (apiRequest as jest.Mock).mockImplementation(async (path: string) => {
      if (path === '/v1/events') {
        return {type: 'FeatureCollection', features: [listing('Gig', '2026-12-27T04:00:00Z', false, 'jambase')]};
      }
      throw new Error('not in this test');
    });
    const credits = () =>
      tree.root.findAll(n => typeof n.type === 'string' && n.props.accessibilityLabel === 'Concert data by JamBase').length;
    await open(1194, 834);
    expect(credits()).toBe(1);
    await press('Events');
    expect(credits()).toBe(1);
    // The open event hides the map's credit.
    await press('Gig');
    expect(find('Close event')).toBeDefined();
    expect(credits()).toBe(1);
    await act(async () => turn(834, 1194));
    await settle();
    expect(credits()).toBe(1);
  });
});
