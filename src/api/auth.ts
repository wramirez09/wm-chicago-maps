/**
 * Signing in and out, with Amazon Cognito. No screens yet.
 *
 * The app opens Apple's or Google's page in a browser sheet, through Cognito,
 * and gets back Cognito's own tokens (OAuth's authorization code flow with
 * PKCE, so the app holds no secret). The client attaches the access token and
 * refreshes on a 401; see client.ts.
 */
import {authorize} from 'react-native-app-auth';

import {refreshSession} from './client';
import {AUTH_CLIENT_ID, AUTH_DOMAIN, AUTH_REDIRECT_URL} from './config';
import {revokeToken} from './oauth';
import {clearTokens, getAccessToken, getRefreshToken, setTokens} from './tokens';

export {getAccessToken, getRefreshToken} from './tokens';

export type SignInProvider = 'apple' | 'google';

/** Cognito's names for them. Naming one skips Cognito's own page. */
const PROVIDERS: Record<SignInProvider, string> = {apple: 'SignInWithApple', google: 'Google'};

/** Whether this build knows where to sign in. */
export const canSignIn = Boolean(AUTH_DOMAIN && AUTH_CLIENT_ID);

/** Resolves true once signed in, or false if the person closed the sheet. */
export async function signIn(provider: SignInProvider): Promise<boolean> {
  if (!AUTH_DOMAIN || !AUTH_CLIENT_ID) {
    throw new Error('Sign-in is not set up in this build');
  }
  try {
    const result = await authorize({
      clientId: AUTH_CLIENT_ID,
      redirectUrl: AUTH_REDIRECT_URL,
      scopes: ['openid', 'email', 'profile'],
      serviceConfiguration: {
        authorizationEndpoint: `${AUTH_DOMAIN}/oauth2/authorize`,
        tokenEndpoint: `${AUTH_DOMAIN}/oauth2/token`,
        revocationEndpoint: `${AUTH_DOMAIN}/oauth2/revoke`,
      },
      additionalParameters: {identity_provider: PROVIDERS[provider]},
      // No cookies left behind, so signing out really does let someone else sign in.
      iosPrefersEphemeralSession: true,
      androidPrefersEphemeralSession: true,
    });
    setTokens({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresIn: Math.max(0, (Date.parse(result.accessTokenExpirationDate) - Date.now()) / 1000),
    });
    return true;
  } catch (error) {
    if ((error as {code?: string})?.code === 'user_cancelled') {
      return false;
    }
    throw error;
  }
}

/** True with fresh tokens stored; false with no session, or if it could not be refreshed. */
export function refresh(): Promise<boolean> {
  return refreshSession();
}

/**
 * Local tokens are cleared *before* the request: someone who taps "Sign out"
 * on a train with no signal is signed out on the device regardless.
 */
export async function signOut(): Promise<void> {
  const refreshToken = getRefreshToken();
  clearTokens();
  if (refreshToken) {
    await revokeToken(refreshToken);
  }
}

export function isSignedIn(): boolean {
  return Boolean(getAccessToken() || getRefreshToken());
}
