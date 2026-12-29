import React from 'react';
import {BackHandler, Linking} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

import {EventCollection} from '@wm/shared';

import App from '../../../App';
import {apiRequest} from '../../api/client';
import {settingsStorage} from '../../api/storage';
import {LayersPanel} from '../LayersPanel';
import {LandmarkOverlay} from '../overlays/LandmarkOverlay';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../../api/client', () => ({
  ...jest.requireActual('../../api/client'),
  apiRequest: jest.fn(),
}));

const UUID = 'af6a5de9-a890-5c74-b279-bb7175484a14';
const NOW = Date.parse('2026-12-26T18:00:00Z'); // noon in Chicago
const listing = (title: string, startsAt: string, free: boolean | null = null, source = 'ticketmaster') => ({
  type: 'Feature',
  geometry: {type: 'Point', coordinates: [-87.6, 41.9]},
  properties: {
    id: title, title, startsAt, endsAt: null, venueName: 'Hall', placeId: null,
    source, url: 'https://www.ticketmaster.com/x', free,
  },
});

describe('events and reviews', () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  const settle = () => act(async () => { await jest.advanceTimersByTimeAsync(50); });
  const find = (label: string) => {
    const labelled = tree.root.findAll(n => n.props.accessibilityLabel && n.props.accessibilityRole);
    return (
      labelled.find(n => n.props.accessibilityLabel === label) ??
      labelled.find(n => n.props.accessibilityLabel.startsWith(`${label},`))
    );
  };
  const press = async (label: string) => {
    await act(async () => find(label)!.props.onPress());
    await settle();
  };
  const says = (text: string) => tree.root.findAll(n => n.props.children === text).length > 0;

  beforeEach(async () => {
    jest.useFakeTimers({now: NOW});
    settingsStorage.clearAll();
    (apiRequest as jest.Mock).mockImplementation(async (path: string) => {
      if (path === '/v1/events') {
        return {
          type: 'FeatureCollection',
          features: [listing('Matinee', '2026-12-26T17:30:00Z', true), listing('Concert', '2026-12-27T02:00:00Z')],
        };
      }
      throw new Error('not in this test');
    });
    await act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });
    await settle();
  });
  afterEach(async () => {
    await act(async () => tree.unmount());
    jest.useRealTimers();
  });

  it('asks for one Chicago day, filters it, and gives directions', async () => {
    await press('Events');
    expect(apiRequest).toHaveBeenCalledWith(
      '/v1/events',
      expect.anything(),
      expect.objectContaining({
        query: expect.objectContaining({from: '2026-12-26T06:00:00.000Z', to: '2026-12-27T06:00:00.000Z'}),
      }),
    );
    expect(find('Concert')).toBeDefined();
    await press('Free');
    expect(find('Concert')).toBeUndefined();
    await press('Matinee');
    await press('Directions');
    expect(find('Walking directions here')).toBeDefined();
    expect(find('Map')!.props.accessibilityState).toEqual({selected: true});
  });

  it('asks for the newer sources, and credits JamBase wherever its events are', async () => {
    const newer = EventCollection.parse({
        type: 'FeatureCollection',
        features: [
          {...listing('Bar gig', '2026-12-27T03:00:00Z', null, 'jambase'), id: UUID},
          {...listing('Story time', '2026-12-26T20:00:00Z', true, 'library'), id: UUID},
        ].map(feature => ({...feature, properties: {...feature.properties, id: UUID}})),
      });
    (apiRequest as jest.Mock).mockImplementation(async (path: string) => {
      if (path === '/v1/events') {
        return newer;
      }
      throw new Error('not in this test');
    });
    await press('Events');
    expect(apiRequest).toHaveBeenCalledWith(
      '/v1/events',
      expect.anything(),
      expect.objectContaining({query: expect.objectContaining({include: 'library,jambase'})}),
    );
    expect(find('Concert data by JamBase')).toBeDefined();
    await press('Free');
    expect(find('Concert data by JamBase')).toBeUndefined();
    await press('All');
    await press('Bar gig');
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await press('Concert data by JamBase');
    expect(openURL).toHaveBeenCalledWith('https://www.jambase.com');
    await press('Close event');
    await press('Map');
    expect(find('Concert data by JamBase')).toBeUndefined();
    await press('Map layers');
    await act(async () => tree.root.findByType(LayersPanel).props.onToggle('events'));
    await press('Close map layers');
    expect(find('Concert data by JamBase')).toBeDefined();
  });

  it('keeps a review as a draft on the phone, and says it is not posted', async () => {
    await press('Events');
    await press('Matinee');
    await press('Write a review');
    expect(find('Save draft')!.props.disabled).toBe(true);
    await press('Yes');
    for (const sticker of ['Loud', 'Quiet', 'Go solo', 'Long wait']) {
      await press(sticker);
    }
    await press('Save draft');
    expect(says('Your draft, not posted')).toBe(true);
    await press('Close event');
    await press('Reviews');
    expect(says('Would go back · Loud · Quiet · Go solo')).toBe(true);
    expect(settingsStorage.getString('review-drafts')).toContain('Matinee');
    await press('Delete review of Matinee');
    expect(settingsStorage.getString('review-drafts')).toBe('[]');
  });

  it('does not take a review of something that has not started', async () => {
    await press('Events');
    await press('Concert');
    expect(find('Write a review')).toBeUndefined();
  });

  it('offers a review on a landmark card', async () => {
    await act(async () =>
      tree.root.findByType(LandmarkOverlay).props.onPress({
        nativeEvent: {
          features: [
            {geometry: {type: 'Point', coordinates: [-87.6, 41.9]}, properties: {id: '1', name: 'The Bean', independence: 'excluded'}},
          ],
        },
      }),
    );
    await press('See reviews');
    await press('Write a review');
    expect(says('Would you go back?')).toBe(true);
  });

  it("closes from the top down with Android's back button", async () => {
    jest.spyOn(BackHandler, 'addEventListener');
    await press('Events');
    await press('Matinee');
    const back = () =>
      act(async () => {
        const [, handler] = (BackHandler.addEventListener as jest.Mock).mock.calls.at(-1)!;
        handler();
      });
    await back();
    expect(find('Close event')).toBeUndefined();
    await back();
    expect(find('Map')!.props.accessibilityState).toEqual({selected: true});
  });
});
