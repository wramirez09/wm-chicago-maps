import {authorize} from 'react-native-app-auth';

import {isSignedIn, refresh, signIn, signOut} from '../auth';
import {apiFetch} from '../client';
import {authStorage} from '../storage';
import {getAccessToken, getRefreshToken, setTokens} from '../tokens';
import {mockFetch} from './mockFetch';

jest.mock('react-native-app-auth', () => ({authorize: jest.fn()}));
const authorizeMock = authorize as jest.Mock;

const PAIR = {accessToken: 'access-1', refreshToken: 'refresh-1', expiresIn: 900};
const ROTATED = {access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 900};
const REFUSED = {status: 400, body: {error: 'invalid_grant'}};
const UNAUTHORIZED = {status: 401, body: {statusCode: 401, error: 'Unauthorized', message: 'jwt expired'}};

const bodyOf = (init: RequestInit) => Object.fromEntries(new URLSearchParams(String(init.body)));

beforeEach(() => {
  authStorage.clearAll();
  authorizeMock.mockReset();
});

describe('signIn', () => {
  it('goes straight to the provider and stores the tokens', async () => {
    authorizeMock.mockResolvedValue({
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
      accessTokenExpirationDate: new Date(Date.now() + 900_000).toISOString(),
    });

    await expect(signIn('apple')).resolves.toBe(true);

    expect(authorizeMock).toHaveBeenCalledWith(
      expect.objectContaining({
        clientId: 'test-auth-client',
        redirectUrl: 'com.wramirez.chicagomaps://auth/callback',
        additionalParameters: {identity_provider: 'SignInWithApple'},
      }),
    );
    // PKCE is on unless turned off, and an app must never hold a client secret.
    const config = authorizeMock.mock.calls[0][0];
    expect(config.usePKCE).not.toBe(false);
    expect(config).not.toHaveProperty('clientSecret');
    expect(getAccessToken()).toBe('access-1');
    expect(getRefreshToken()).toBe('refresh-1');
    expect(isSignedIn()).toBe(true);
  });

  it.each([
    ['iOS', 'authentication_failed', 'The operation couldn’t be completed. (org.openid.appauth.general error -3.)'],
    ['Android', 'authentication_error', 'User cancelled flow'],
  ])('resolves false when the person closes the sheet on %s', async (_, code, message) => {
    authorizeMock.mockRejectedValue(Object.assign(new Error(message), {code}));
    await expect(signIn('google')).resolves.toBe(false);
    expect(isSignedIn()).toBe(false);
  });

  it('passes on any other failure', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    authorizeMock.mockRejectedValue(Object.assign(new Error('no'), {code: 'access_denied'}));
    await expect(signIn('google')).rejects.toThrow('no');
    expect(isSignedIn()).toBe(false);
  });
});

describe('401 handling in the client', () => {
  it('refreshes once and retries the request with the new access token', async () => {
    setTokens(PAIR);
    const {requests, header, restore} = mockFetch([UNAUTHORIZED, {body: ROTATED}, {body: {ok: true}}]);

    await expect(apiFetch('/v1/me')).resolves.toMatchObject({status: 200});

    expect(requests.map(r => new URL(r.url).pathname)).toEqual(['/v1/me', '/oauth2/token', '/v1/me']);
    expect(requests[1].url).toBe('https://auth.test/oauth2/token');
    expect(bodyOf(requests[1].init)).toEqual({
      grant_type: 'refresh_token',
      refresh_token: 'refresh-1',
      client_id: 'test-auth-client',
    });
    // The app's API key is for our own API only.
    expect(header(1, 'x-api-key')).toBeUndefined();
    expect(header(2, 'Authorization')).toBe('Bearer access-2');
    expect(getRefreshToken()).toBe('refresh-2');
    restore();
  });

  it('gives up after one retry: a second 401 propagates and does not refresh again', async () => {
    setTokens(PAIR);
    const {requests, restore} = mockFetch([UNAUTHORIZED, {body: ROTATED}, UNAUTHORIZED]);

    await expect(apiFetch('/v1/me')).rejects.toMatchObject({statusCode: 401});
    expect(requests.filter(r => r.url.endsWith('/oauth2/token'))).toHaveLength(1);
    restore();
  });

  it('ends the session when the refresh token is rejected', async () => {
    setTokens(PAIR);
    const {restore} = mockFetch([UNAUTHORIZED, REFUSED]);

    await expect(apiFetch('/v1/me')).rejects.toMatchObject({statusCode: 401});
    expect(getAccessToken()).toBeUndefined();
    expect(getRefreshToken()).toBeUndefined();
    restore();
  });

  it('keeps the session when the refresh fails for a network reason', async () => {
    setTokens(PAIR);
    const {restore} = mockFetch([UNAUTHORIZED, {networkError: true}]);

    await expect(apiFetch('/v1/me')).rejects.toMatchObject({statusCode: 401});
    expect(getRefreshToken()).toBe('refresh-1');
    restore();
  });

  it.each([400, 403, 404, 429, 500])('keeps the session when the refresh answers %i', async status => {
    setTokens(PAIR);
    const {restore} = mockFetch([UNAUTHORIZED, {status, body: {error: 'invalid_client'}}]);

    await expect(apiFetch('/v1/me')).rejects.toMatchObject({statusCode: 401});
    expect(getRefreshToken()).toBe('refresh-1');
    restore();
  });

  it('shares one refresh between concurrent 401s, because refresh tokens rotate', async () => {
    setTokens(PAIR);
    const {requests, restore} = mockFetch([
      UNAUTHORIZED,
      UNAUTHORIZED,
      {body: ROTATED},
      {body: {ok: true}},
      {body: {ok: true}},
    ]);

    await Promise.all([apiFetch('/v1/me'), apiFetch('/v1/places/x')]);

    // Two refreshes would present refresh-1 twice; the second would be revoked.
    expect(requests.filter(r => r.url.endsWith('/oauth2/token'))).toHaveLength(1);
    expect(getRefreshToken()).toBe('refresh-2');
    restore();
  });

  it('stays signed out when that happens during a refresh', async () => {
    setTokens(PAIR);
    const {restore} = mockFetch([{body: ROTATED}]);
    const refreshing = refresh();
    authStorage.clearAll();
    await expect(refreshing).resolves.toBe(false);
    expect(isSignedIn()).toBe(false);
    restore();
  });

  it('keeps the old refresh token when no new one is sent', async () => {
    setTokens(PAIR);
    const {restore} = mockFetch([{body: {access_token: 'access-2', expires_in: 900}}]);
    await expect(refresh()).resolves.toBe(true);
    expect(getAccessToken()).toBe('access-2');
    expect(getRefreshToken()).toBe('refresh-1');
    restore();
  });

  it('does not try to refresh when signed out', async () => {
    const {requests, restore} = mockFetch([UNAUTHORIZED]);

    await expect(apiFetch('/v1/me')).rejects.toMatchObject({statusCode: 401});
    expect(requests).toHaveLength(1);
    restore();
  });
});

describe('refresh', () => {
  it('resolves false with no session, without a request', async () => {
    const {requests, restore} = mockFetch([{body: ROTATED}]);
    await expect(refresh()).resolves.toBe(false);
    expect(requests).toHaveLength(0);
    restore();
  });
});

describe('signOut', () => {
  it('revokes the refresh token server-side and clears local tokens', async () => {
    setTokens(PAIR);
    const {requests, restore} = mockFetch([{status: 204}]);

    await signOut();

    expect(requests[0].url).toBe('https://auth.test/oauth2/revoke');
    expect(bodyOf(requests[0].init)).toEqual({token: 'refresh-1', client_id: 'test-auth-client'});
    expect(isSignedIn()).toBe(false);
    restore();
  });

  it('signs out locally even when the logout request fails', async () => {
    setTokens(PAIR);
    const {restore} = mockFetch([{networkError: true}]);

    await expect(signOut()).resolves.toBeUndefined();
    expect(isSignedIn()).toBe(false);
    restore();
  });
});
