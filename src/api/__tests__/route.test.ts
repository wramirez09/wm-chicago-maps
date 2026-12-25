import {fetchRoute} from '../route';
import {mockFetch} from './mockFetch';

const ROUTE = {
  mode: 'walk',
  distanceMeters: 7392,
  durationSeconds: 5220,
  geometry: {type: 'LineString', coordinates: [[-87.6298, 41.8781], [-87.6553, 41.9484]]},
  legs: [{mode: 'walk', distanceMeters: 7392, durationSeconds: 5220, instructions: ['Head north']}],
};

describe('fetchRoute', () => {
  it('requests a route with lng,lat pairs', async () => {
    const {requests, restore} = mockFetch([{body: ROUTE}]);

    const route = await fetchRoute('walk', [-87.6298, 41.8781], [-87.6553, 41.9484]);

    expect(route.distanceMeters).toBe(7392);
    const url = new URL(requests[0].url);
    expect(url.pathname).toBe('/v1/route');
    expect(url.searchParams.get('from')).toBe('-87.6298,41.8781');
    expect(url.searchParams.get('to')).toBe('-87.6553,41.9484');
    expect(url.searchParams.get('mode')).toBe('walk');
    restore();
  });

  it('keeps ride details, and drops a malformed one without failing the route', async () => {
    const ride = {mode: 'subway', distanceMeters: 1, durationSeconds: 60, instructions: ['Board'], line: 'Red', color: 'red', fromStop: {name: 'Harrison'}};
    const {restore} = mockFetch([{body: {...ROUTE, mode: 'transit', legs: [ride]}}]);

    const route = await fetchRoute('transit', [-87.63, 41.87], [-87.65, 41.95]);

    expect(route.legs[0]).toMatchObject({line: 'Red', fromStop: {name: 'Harrison'}});
    expect(route.legs[0].color).toBeUndefined();
    restore();
  });

  it('replaces a 5xx such as "valhalla unavailable" with a readable message', async () => {
    // The exact body the local backend returns when no routing engine is set.
    const {restore} = mockFetch([
      {status: 502, body: {statusCode: 502, error: 'Bad Gateway', message: 'valhalla unavailable'}},
    ]);

    await expect(fetchRoute('walk', [-87.63, 41.88], [-87.65, 41.95])).rejects.toMatchObject({
      statusCode: 502,
      message: 'Walking directions are unavailable right now.',
    });
    restore();
  });

  it.each([403, 404])('reports directions as unavailable on a %i', async status => {
    const {restore} = mockFetch([{status, body: {message: 'Not Found'}}]);

    await expect(fetchRoute('walk', [-87.63, 41.88], [-87.65, 41.95])).rejects.toMatchObject({
      statusCode: status,
      message: 'Walking directions are unavailable right now.',
    });
    restore();
  });

  it("keeps the backend's message for a 400", async () => {
    const {restore} = mockFetch([
      {status: 400, body: {statusCode: 400, error: 'Bad Request', message: 'from is outside Chicago'}},
    ]);

    await expect(fetchRoute('walk', [-122.4, 37.8], [-87.65, 41.95])).rejects.toMatchObject({
      statusCode: 400,
      message: 'from is outside Chicago',
    });
    restore();
  });

  it.each(['walk', 'transit', 'drive'] as const)('asks the backend for mode=%s', async mode => {
    const {requests, restore} = mockFetch([{body: {...ROUTE, mode}}]);

    await fetchRoute(mode, [-87.63, 41.88], [-87.65, 41.95]);

    expect(new URL(requests[0].url).searchParams.get('mode')).toBe(mode);
    restore();
  });

  // The planner answering "nothing runs now" is not an outage, and must not
  // read like one. Only the backend's own error shape means that.
  it("tells the backend's 404 apart from a route that is not deployed", async () => {
    const {restore} = mockFetch([
      {status: 404, body: {statusCode: 404, error: 'Not Found', message: 'no transit itinerary found'}},
      {status: 404, body: {message: 'Not Found'}},
    ]);
    const ask = () => fetchRoute('transit', [-87.63, 41.88], [-87.65, 41.95]);

    await expect(ask()).rejects.toMatchObject({message: 'No transit route found right now.'});
    await expect(ask()).rejects.toMatchObject({
      message: 'Transit directions are unavailable right now.',
    });
    restore();
  });
});
