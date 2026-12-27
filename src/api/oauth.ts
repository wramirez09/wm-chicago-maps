/**
 * The two OAuth calls to Amazon Cognito that need no browser: trading a
 * refresh token for new tokens, and revoking one at sign-out. Signing in,
 * which does need a browser, is in auth.ts.
 *
 * Kept apart from auth.ts so dependencies run one way: auth.ts -> client.ts ->
 * oauth.ts.
 */
import {z} from 'zod';

import {AUTH_CLIENT_ID, AUTH_DOMAIN, REQUEST_TIMEOUT_MS} from './config';
import type {TokenPairData} from './tokens';

const Tokens = z.object({
  access_token: z.string(),
  expires_in: z.number(),
  /** Sent when refresh tokens rotate; otherwise the old one stays good. */
  refresh_token: z.string().optional(),
});

/** Posts a form to Cognito. Throws only when no answer arrives. */
async function post(path: string, fields: Record<string, string>) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${AUTH_DOMAIN}${path}`, {
      method: 'POST',
      headers: {Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded'},
      body: Object.entries({...fields, client_id: AUTH_CLIENT_ID ?? ''})
        .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
        .join('&'),
      signal: controller.signal,
    });
    return {ok: response.ok, text: await response.text()};
  } finally {
    clearTimeout(timer);
  }
}

/**
 * New tokens for a refresh token. `ended` means Cognito refused the token
 * itself, so the session is over. `failed` says nothing about the token (no
 * signal, throttling, an outage), so it is worth trying again later.
 */
export async function refreshTokens(refreshToken: string): Promise<TokenPairData | 'ended' | 'failed'> {
  if (!AUTH_DOMAIN || !AUTH_CLIENT_ID) {
    return 'failed';
  }
  try {
    const {ok, text} = await post('/oauth2/token', {
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });
    const json = JSON.parse(text);
    if (!ok) {
      return json?.error === 'invalid_grant' ? 'ended' : 'failed';
    }
    const tokens = Tokens.parse(json);
    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? refreshToken,
      expiresIn: tokens.expires_in,
    };
  } catch {
    return 'failed';
  }
}

/** Ends a session on Cognito's side. Best effort: offline, the token expires by itself. */
export async function revokeToken(refreshToken: string): Promise<void> {
  if (!AUTH_DOMAIN || !AUTH_CLIENT_ID) {
    return;
  }
  try {
    await post('/oauth2/revoke', {token: refreshToken});
  } catch {
    // Best effort; see above.
  }
}
