import React from 'react';
import {Text, TextInput} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

import {mockFetch, type ScriptedResponse} from '../../api/__tests__/mockFetch';
import {getCurrentPosition, requestLocationPermission} from '../../lib/device/location';
import {BusTimes} from '../BusTimes';

jest.mock('../../lib/device/location', () => ({
  requestLocationPermission: jest.fn(),
  getCurrentPosition: jest.fn(),
}));

const STOP = {id: '1827', name: 'Clark & Belmont', coordinates: [-87.6502, 41.9399]};
const ARRIVALS = {
  speech: 'The southbound 22 at Clark and Belmont comes in 4 minutes, then 12.',
  answer: {kind: 'ARRIVALS', routeId: '22', direction: 'S', stopId: '1827', stopName: 'Clark & Belmont', minutes: [4, 12], delayed: false, directionAssumed: true, destination: 'Harrison'},
  stop: STOP,
};

const ARRIVALS_SHOWN = expect.objectContaining({answer: expect.objectContaining({routeId: '22'})});

async function setup(responses: ScriptedResponse[]) {
  const {requests, restore} = mockFetch(responses);
  const onShowStop = jest.fn();
  const onAnswer = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(() => {
    renderer = ReactTestRenderer.create(<BusTimes visible directions={{'12': ['E', 'W'], '22': ['N', 'S'], '44': ['N', 'S'], '9': ['N', 'S'], '79': ['E', 'W']}} onShowStop={onShowStop} onAnswer={onAnswer} />);
  });
  const type = (index: number, text: string) =>
    act(() => renderer.root.findAllByType(TextInput)[index].props.onChangeText(text));
  const press = (label: string) =>
    act(async () => {
      renderer.root
        .find(n => n.props.onPress && (n.props.accessibilityLabel === label || n.findAllByType(Text).some(t => t.props.children === label)))
        .props.onPress();
      await new Promise<void>(resolve => setTimeout(resolve, 20));
    });
  const texts = () => renderer.root.findAllByType(Text).map(n => [n.props.children].flat().join(''));
  const query = (i: number) => Object.fromEntries(new URL(requests[i].url).searchParams);
  return {requests, restore, onShowStop, onAnswer, type, press, texts, query};
}

describe('BusTimes', () => {
  beforeEach(() => jest.clearAllMocks());

  it('asks about a named stop and shows the times', async () => {
    const {type, press, texts, query, onShowStop, onAnswer, restore} = await setup([{body: ARRIVALS}]);
    await type(0, ' 22 ');
    await type(1, 'Clark and Belmont');
    await press('Get bus times');

    expect(query(0)).toEqual({route: '22', stop: 'Clark and Belmont'});
    expect(requestLocationPermission).not.toHaveBeenCalled();
    expect(texts()).toEqual(
      expect.arrayContaining(['Bus 22 southbound toward Harrison', 'at Clark & Belmont', '4 min', 'then 12 min']),
    );

    expect(onAnswer).toHaveBeenLastCalledWith(ARRIVALS_SHOWN);

    await press('Show stop and directions');
    expect(onShowStop).toHaveBeenCalledWith(STOP, '22');

    // Editing the question clears the answer, and the buses with it.
    await type(0, '2');
    expect(onAnswer).toHaveBeenLastCalledWith(null);
    restore();
  });

  it('uses the closest stop when no place is given, and re-asks for a direction', async () => {
    jest.mocked(requestLocationPermission).mockResolvedValue('granted');
    jest.mocked(getCurrentPosition).mockResolvedValue({longitude: -87.6273, latitude: 41.8715} as never);
    const {type, press, query, restore} = await setup([{body: ARRIVALS}, {body: ARRIVALS}]);
    await type(0, '22');
    await press('Get bus times');
    await press('Northbound');

    expect(query(0)).toEqual({route: '22', near: '-87.6273,41.8715'});
    expect(query(1)).toEqual({route: '22', near: '-87.6273,41.8715', direction: 'north'});
    restore();
  });

  it('offers only the directions the bus runs', async () => {
    const {type, press, texts, query, restore} = await setup([{body: ARRIVALS}]);
    const offered = () => texts().filter(t => ['Any', 'North', 'South', 'East', 'West'].includes(t));
    expect(offered()).toEqual(['Any', 'North', 'South', 'East', 'West']);
    await type(0, '44');
    expect(offered()).toEqual(['Any', 'North', 'South']);
    await press('Northbound');

    // North was for the 44. The 79 doesn't run it, so it isn't sent.
    await type(0, ' 79 ');
    expect(offered()).toEqual(['Any', 'East', 'West']);
    await type(1, 'Halsted');
    await press('Get bus times');
    expect(query(0)).toEqual({route: '79', stop: 'Halsted'});

    // A bus we know nothing about keeps every option.
    await type(0, 'X9');
    expect(offered()).toEqual(['Any', 'North', 'South', 'East', 'West']);

    // Nor does North come back once a bus could run it again.
    await press('Get bus times');
    expect(query(1)).toEqual({route: 'X9', stop: 'Halsted'});
    restore();
  });

  it("shows the backend's sentence when it can't pick a stop", async () => {
    const speech = "I couldn't find Clark and Mars on the 22.";
    const {type, press, texts, restore} = await setup([
      {body: {speech, answer: {kind: 'STOP_NOT_FOUND', routeId: '22', place: 'Clark and Mars'}}},
    ]);
    await type(0, '22');
    await type(1, 'Clark and Mars');
    await press('Get bus times');

    expect(texts()).toContain(speech);
    expect(texts()).not.toContain('Show stop and directions');
    restore();
  });

  it('says when there is no such bus, instead of blaming the stop', async () => {
    const {type, press, texts, restore} = await setup([
      {body: {speech: "I couldn't find a 999 stop there.", answer: {kind: 'STOP_NOT_FOUND', routeId: '999'}}},
    ]);
    await type(0, '999');
    await type(1, 'Clark & Belmont');
    await press('Get bus times');
    expect(texts()).toContain("There's no CTA bus 999. Check the number.");
    restore();
  });

  it('sends "&" as the word the backend understands', async () => {
    const {type, press, query, restore} = await setup([{body: ARRIVALS}]);
    await type(0, '22');
    await type(1, 'Clark & Belmont');
    await press('Get bus times');

    expect(query(0)).toEqual({route: '22', stop: 'Clark and Belmont'});
    restore();
  });

  it('asks for cross streets when no stop is close', async () => {
    const {type, press, texts, restore} = await setup([
      {body: {speech: 'x', answer: {kind: 'NO_STOP_NEARBY', routeId: '12'}}},
    ]);
    await type(0, '12');
    await type(1, 'Here');
    await press('Get bus times');

    expect(texts()).toContain('No 12 stop within a 5-minute walk of you. Enter the cross streets instead.');
    restore();
  });

  it('asks for a stop when location is refused, without a request', async () => {
    jest.mocked(requestLocationPermission).mockResolvedValue('denied');
    const {type, press, texts, requests, restore} = await setup([]);
    await type(0, '22');
    await press('Get bus times');

    expect(texts()).toContain('Enter a stop, or allow location to use the closest one.');
    expect(requests).toHaveLength(0);
    restore();
  });

  it('hides server errors behind a plain message', async () => {
    const {type, press, texts, restore} = await setup([{status: 404, body: {message: 'Not Found'}}]);
    await type(0, '22');
    await type(1, 'Clark and Belmont');
    await press('Get bus times');

    expect(texts()).toContain('Bus times are unavailable right now.');
    restore();
  });
});
