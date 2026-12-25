import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import React from 'react';
import {Text, TextInput} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

import {mockFetch, type ScriptedResponse} from '../../api/__tests__/mockFetch';
import {getCurrentPosition, requestLocationPermission} from '../../lib/device/location';
import type {Station} from '../../lib/stations';
import {TrainTimes} from '../TrainTimes';

jest.mock('../../lib/device/location', () => ({
  requestLocationPermission: jest.fn(),
  getCurrentPosition: jest.fn(),
}));

const RED: Station = {id: '41320', name: 'Belmont (Red/Brown/Purple)', lines: ['Red', 'Brown', 'Purple'], coordinates: [-87.653, 41.94]};
const BLUE: Station = {id: '40060', name: 'Belmont (Blue)', lines: ['Blue'], coordinates: [-87.712, 41.939]};

const train = (route: string, destination: string, minutes: number, extra = {}) => ({
  route, destination, minutes, arrivesAt: `2026-12-25T15:${10 + minutes}:00Z`, live: true, delayed: false, ...extra,
});
const ARRIVALS = {
  body: {
    stop: '41320', mode: 'rail', fetchedAt: '2026-12-25T15:06:00Z',
    arrivals: [train('Red', 'Howard', 5), train('Red', 'Howard', 16), train('Brown', 'Loop', 0, {delayed: true})],
  },
};

let cleanup = () => {};
async function setup(responses: ScriptedResponse[], stations = [RED, BLUE]) {
  const {requests, restore} = mockFetch(responses);
  const client = new QueryClient({defaultOptions: {queries: {retry: false}}});
  const onAnswer = jest.fn();
  const onShowStation = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(() => {
    renderer = ReactTestRenderer.create(
      <QueryClientProvider client={client}>
        <TrainTimes visible stations={stations} onAnswer={onAnswer} onShowStation={onShowStation} />
      </QueryClientProvider>,
    );
  });
  cleanup = () => {
    act(() => renderer.unmount());
    client.clear();
    restore();
  };
  const type = (text: string) =>
    act(() => renderer.root.findByType(TextInput).props.onChangeText(text));
  const settle = () => act(() => new Promise<void>(resolve => setTimeout(resolve, 30)));
  const press = async (label: string) => {
    await act(async () => {
      renderer.root
        .find(n => n.props.onPress && (n.props.accessibilityLabel === label || n.findAllByType(Text).some(t => t.props.children === label)))
        .props.onPress();
    });
    // The render that starts a request only commits when the act above ends.
    await settle();
  };
  const texts = () => renderer.root.findAllByType(Text).map(n => [n.props.children].flat().join(''));
  return {requests, onAnswer, onShowStation, type, press, texts};
}

describe('TrainTimes', () => {
  beforeEach(() => jest.clearAllMocks());
  afterEach(() => cleanup());

  it('offers the stations matching the name, and shows trains by destination', async () => {
    const {requests, onAnswer, onShowStation, type, press, texts} = await setup([ARRIVALS]);
    await type('belmont');
    await press('Get train times');
    expect(texts()).toContain('More than one station matches. Pick one above.');
    expect(requests).toHaveLength(0);

    await press('Belmont (Red/Brown/Purple), Red, Brown, Purple');
    expect(Object.fromEntries(new URL(requests[0].url).searchParams)).toEqual({stop: '41320', mode: 'rail'});
    expect(texts()).toEqual(
      expect.arrayContaining(['Brown to Loop', 'Due', 'Delayed', 'Red to Howard', '5 min', 'then 16 min']),
    );
    expect(onAnswer).toHaveBeenLastCalledWith({station: RED, lines: RED.lines});

    // Narrowing to a line needs no new request, and narrows the map too.
    await press('Red Line');
    expect(texts()).not.toContain('Brown to Loop');
    expect(onAnswer).toHaveBeenLastCalledWith({station: RED, lines: ['Red']});
    await press('Purple Line');
    expect(texts()).toContain('No Purple Line trains listed right now.');
    expect(requests).toHaveLength(1);

    await press('Show station and directions');
    expect(onShowStation).toHaveBeenCalledWith(RED);

    await type('belm');
    expect(onAnswer).toHaveBeenLastCalledWith(null);
  });

  it('uses the closest station when none is given', async () => {
    jest.mocked(requestLocationPermission).mockResolvedValue('granted');
    jest.mocked(getCurrentPosition).mockResolvedValue({longitude: -87.65, latitude: 41.94} as never);
    const {press, texts, onAnswer} = await setup([ARRIVALS]);
    await press('Get train times');

    expect(texts()).toContain('Closest station · 0.2 mi away');
    expect(onAnswer).toHaveBeenLastCalledWith({station: RED, lines: RED.lines});
  });

  it('asks for a station when location is refused', async () => {
    jest.mocked(requestLocationPermission).mockResolvedValue('denied');
    const {press, texts, requests} = await setup([]);
    await press('Get train times');

    expect(texts()).toContain('Enter a station, or allow location to use the closest one.');
    expect(requests).toHaveLength(0);
  });

  it('says when there is no such station, or no stations yet', async () => {
    const named = await setup([]);
    await named.type('Mars');
    await named.press('Get train times');
    expect(named.texts()).toContain('No CTA station called "Mars".');
    cleanup();

    const empty = await setup([], []);
    await empty.press('Get train times');
    expect(empty.texts()).toContain("Stations haven't loaded yet. Try again in a moment.");
  });

  it('hides server errors behind a plain message', async () => {
    const {type, press, texts} = await setup([{status: 404, body: {message: 'Not Found'}}]);
    await type('belmont blue');
    await press('Get train times');
    expect(texts()).toContain('Train times are unavailable right now.');
  });
});
