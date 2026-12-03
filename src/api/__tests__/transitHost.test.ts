import {apiFetch, buildUrl, isTransitRequest, resetColdStart} from '../client';
import {authStorage} from '../storage';
import {mockFetch} from './mockFetch';

// The mocked react-native-config sets API_URL=http://api.test,
// TRANSIT_API_URL=http://transit.test and TRANSIT_API_KEY=test-key.

afterEach(() => {
  authStorage.clearAll();
  resetColdStart();
});

describe('transit API routing', () => {
  it('sends bus stops and bus arrivals to the transit API', () => {
    expect(buildUrl('/v1/layers/bus-stops')).toBe('http://transit.test/v1/layers/bus-stops');
    expect(buildUrl('/v1/transit/arrivals', {stop: '1184', mode: 'bus'})).toBe(
      'http://transit.test/v1/transit/arrivals?stop=1184&mode=bus',
    );
  });

  it('keeps rail and Metra arrivals and every other layer on API_URL', () => {
    expect(isTransitRequest('/v1/transit/arrivals', {stop: '40850', mode: 'rail'})).toBe(false);
    expect(isTransitRequest('/v1/transit/arrivals', {stop: 'RAVENSWOOD', mode: 'metra'})).toBe(false);
    expect(buildUrl('/v1/layers/bus-routes')).toBe('http://api.test/v1/layers/bus-routes');
    expect(buildUrl('/v1/places')).toBe('http://api.test/v1/places');
  });

  it('sends the app key, never the user session token, to the transit API', async () => {
    authStorage.set('accessToken', 'token-123');
    const {header, restore} = mockFetch([{body: {}}, {body: {}}]);

    await apiFetch('/v1/layers/bus-stops');
    await apiFetch('/v1/places');

    expect(header(0, 'x-api-key')).toBe('test-key');
    expect(header(0, 'Authorization')).toBeUndefined();
    expect(header(1, 'Authorization')).toBe('Bearer token-123');
    expect(header(1, 'x-api-key')).toBeUndefined();
    restore();
  });

  it('does not refresh the session on a transit 401', async () => {
    authStorage.set('accessToken', 'token-123');
    authStorage.set('refreshToken', 'refresh-123');
    const {requests, restore} = mockFetch([{status: 401, body: {message: 'Unauthorized'}}]);

    await expect(apiFetch('/v1/layers/bus-stops')).rejects.toMatchObject({statusCode: 401});
    expect(requests).toHaveLength(1);
    restore();
  });
});
