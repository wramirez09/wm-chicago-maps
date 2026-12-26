import {filterEvents, NO_FILTERS, partOfDay, sectionsOf} from '../eventFilters';
import {calendarWeeks, type EventGroup} from '../events';

const at = (clock: string) => Date.parse(`2026-12-26T${clock}:00-06:00`);
const event = (title: string, clock: string, more: Partial<EventGroup> = {}): EventGroup => ({
  key: title, title, venue: 'Hall', coordinates: [-87.63, 41.88], url: null, free: false,
  source: 'library', ongoing: false, times: [{start: at(clock), end: null}], ...more,
});
const story = event('Story time', '10:00', {free: true, venue: 'Harold Washington Library'});
const show = event('Show', '14:00', {times: [{start: at('14:00'), end: null}, {start: at('19:30'), end: null}]});
const band = event('Band', '21:30', {coordinates: [-87.655, 41.948]});
const exhibit = event('Exhibit', '09:00', {ongoing: true});
const all = [story, show, band, exhibit];
const HERE = {latitude: 41.948, longitude: -87.655};
const titles = (filters = {}, from: typeof HERE | null = null) =>
  filterEvents(all, {...NO_FILTERS, ...filters}, from).map(({title}) => title);

describe('event filters', () => {
  it('searches titles and venues, whatever the order of the words', () => {
    expect(titles({text: 'library story'})).toEqual(['Story time']);
    expect(titles({text: ' '})).toHaveLength(4);
  });

  it('finds a show by any of its times, and nothing that runs for days', () => {
    expect(titles({time: 'Evening'})).toEqual(['Show']);
    expect(titles({time: 'Late'})).toEqual(['Band']);
  });

  it('measures from the user, and only once they are found', () => {
    expect(titles({within: 1}, HERE)).toEqual(['Band']);
    expect(titles({within: 1})).toHaveLength(4);
    expect(titles({closest: true}, HERE)[0]).toBe('Band');
  });

  it('counts the small hours as late', () => {
    expect([partOfDay(at('00:30')), partOfDay(at('04:00')), partOfDay(at('12:00'))]).toEqual(['Late', 'Morning', 'Afternoon']);
  });

  it('groups a day by when things start', () => {
    expect(sectionsOf(all).map(({title, events}) => [title, events.length])).toEqual([
      ['Before noon', 1], ['Afternoon', 1], ['9 PM and later', 1], ['On for days', 1],
    ]);
  });
});

describe('calendarWeeks', () => {
  it('starts on Sunday, rules out the past and names the new month', () => {
    const [first, second] = calendarWeeks('2026-12-26');
    expect(first.map(({text, past}) => `${text}${past ? '-' : ''}`)).toEqual(['Dec 20-', '21-', '22-', '23-', '24-', '25-', '26']);
    expect(second[5]).toEqual({day: '2027-01-01', text: 'Jan 1', label: 'Friday, January 1', past: false});
  });
});
