import {LayerIndex} from '@wm/shared';

import {ApiError, apiFetch, apiRequest, buildUrl, resetColdStart} from '../client';
import {COLD_START_TIMEOUT_MS, REQUEST_TIMEOUT_MS} from '../config';
import {authStorage} from '../storage';
import {mockFetch} from './mockFetch';

afterEach(() => {
  authStorage.clearAll();
  resetColdStart();
});

describe('buildUrl', () => {
  it('prefixes API_URL and drops empty query values', () => {
    expect(buildUrl('/v1/places', {bbox: '1,2,3,4', category: undefined, q: ''})).toBe(
      'http://api.test/v1/places?bbox=1%2C2%2C3%2C4',
    );
  });
});

describe('apiFetch', () => {
  it('sends the stored access token as a Bearer header', async () => {
    authStorage.set('accessToken', 'token-123');
    const {header, restore} = mockFetch([{body: {ok: true}}]);

    await apiFetch('/v1/me');

    expect(header(0, 'Authorization')).toBe('Bearer token-123');
    restore();
  });

  it('sends the client key on every request, signed in, anonymous or neither', async () => {
    const {header, restore} = mockFetch([{body: {}}]);

    await apiFetch('/v1/layers');
    authStorage.set('accessToken', 'token-123');
    await apiFetch('/v1/me');
    await apiFetch('/v1/auth/refresh', {method: 'POST', anonymous: true});

    expect([0, 1, 2].map(i => header(i, 'x-api-key'))).toEqual(Array(3).fill('test-client-key'));
    restore();
  });

  it('sends no Authorization header when signed out or anonymous', async () => {
    const {header, restore} = mockFetch([{body: {}}, {body: {}}]);

    await apiFetch('/v1/layers');
    authStorage.set('accessToken', 'token-123');
    await apiFetch('/v1/auth/refresh', {method: 'POST', anonymous: true});

    expect(header(0, 'Authorization')).toBeUndefined();
    expect(header(1, 'Authorization')).toBeUndefined();
    restore();
  });

  it("carries the backend's statusCode and message on error", async () => {
    const {restore} = mockFetch([
      {status: 404, body: {statusCode: 404, error: 'Not Found', message: 'Place not found'}},
    ]);

    const error = await apiFetch('/v1/places/x').catch(e => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({statusCode: 404, message: 'Place not found'});
    restore();
  });

  // API Gateway answers this for a route that does not exist; it is not the
  // backend's ErrorResponse shape.
  it("produces an ApiError for API Gateway's bare 404", async () => {
    const {restore} = mockFetch([{status: 404, body: {message: 'Not Found'}}]);

    const error = await apiFetch('/v1/areas').catch(e => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.statusCode).toBe(404);
    restore();
  });

  it('still produces an ApiError for a non-JSON error page', async () => {
    const {restore} = mockFetch([{status: 502, raw: '<html>Bad gateway</html>'}]);

    await expect(apiFetch('/v1/layers')).rejects.toMatchObject({statusCode: 502});
    restore();
  });

  it('reports an unreachable API as statusCode 0', async () => {
    const {restore} = mockFetch([{networkError: true}]);

    const error = await apiFetch('/v1/layers').catch(e => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.statusCode).toBe(0);
    expect(error.isNetworkError).toBe(true);
    restore();
  });

  it('resolves a 304 instead of throwing', async () => {
    const {restore} = mockFetch([{status: 304}]);
    await expect(apiFetch('/v1/layers/arterials', {etag: '"abc"'})).resolves.toMatchObject({
      status: 304,
    });
    restore();
  });
});

describe('apiRequest', () => {
  it('returns the schema-parsed body', async () => {
    const body = {
      layers: [{key: 'arterials', featureCount: 3, generatedAt: null, attribution: 'OSM'}],
    };
    const {restore} = mockFetch([{body}]);

    await expect(apiRequest('/v1/layers', LayerIndex)).resolves.toEqual(body);
    restore();
  });

  it('fails loudly when the backend drifts from the contract', async () => {
    const {restore} = mockFetch([{body: {layers: [{key: 'not-a-layer'}]}}]);

    await expect(apiRequest('/v1/layers', LayerIndex)).rejects.toThrow();
    restore();
  });
});

/**
 * The first request after an idle spell can take far longer than a warm one.
 * Timing that out on the usual budget would report the API as unreachable
 * while it was merely starting.
 */
describe('cold start', () => {
  /** A fetch that never settles, so only the abort timer can end the request. */
  function hangingFetch() {
    const original = globalThis.fetch;
    globalThis.fetch = jest.fn(
      (_input: RequestInfo | URL, init: RequestInit = {}) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            const error = new Error('Aborted');
            error.name = 'AbortError';
            reject(error);
          });
        }),
    ) as unknown as typeof fetch;
    return () => {
      globalThis.fetch = original;
    };
  }

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('gives the first request of the session the longer budget', async () => {
    const restore = hangingFetch();

    const pending = apiFetch('/v1/layers');
    jest.advanceTimersByTime(REQUEST_TIMEOUT_MS + 1);
    // Still waiting: the warm timeout has passed and has not fired.
    let settled = false;
    pending.catch(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);

    jest.advanceTimersByTime(COLD_START_TIMEOUT_MS - REQUEST_TIMEOUT_MS);
    await expect(pending).rejects.toThrow(`Request timed out after ${COLD_START_TIMEOUT_MS / 1000}s`);
    restore();
  });

  it('drops to the normal timeout once the API has answered once', async () => {
    const warm = mockFetch([{body: {}}]);
    await apiFetch('/v1/layers');
    warm.restore();

    const restore = hangingFetch();
    const pending = apiFetch('/v1/layers');
    jest.advanceTimersByTime(REQUEST_TIMEOUT_MS + 1);

    await expect(pending).rejects.toThrow(`Request timed out after ${REQUEST_TIMEOUT_MS / 1000}s`);
    restore();
  });
});
