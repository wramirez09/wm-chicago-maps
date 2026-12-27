/**
 * Where the API lives.
 *
 * API_URL is inlined from .env by react-native-config at NATIVE build time —
 * changing it needs a rebuild, not a Metro reload. It defaults to the deployed
 * backend, which also needs API_CLIENT_KEY; point it at a local backend by
 * setting API_URL. See .env.example for the values a device,
 * simulator and emulator each need.
 */
import Config from 'react-native-config';

/** The deployed backend (AWS API Gateway, us-east-1). */
const DEFAULT_API_URL = 'https://gd82qob484.execute-api.us-east-1.amazonaws.com';

const env = Config as Record<string, string | undefined>;

export const API_URL = (env.API_URL || DEFAULT_API_URL).replace(/\/+$/, '');

/**
 * Sent as `x-api-key` on every request; undefined when unset, as for a local
 * backend that does not ask for one. It ships inside the app bundle, so it
 * identifies the app but is not a secret. The deployed backend answers 403
 * without it.
 */
export const API_CLIENT_KEY = env.API_CLIENT_KEY?.trim() || undefined;

/**
 * Where people sign in: an Amazon Cognito domain, and this app's client ID
 * there. Neither is a secret. Undefined when unset, and then sign-in is off.
 */
export const AUTH_DOMAIN = env.AUTH_DOMAIN?.trim().replace(/\/+$/, '') || undefined;
export const AUTH_CLIENT_ID = env.AUTH_CLIENT_ID?.trim() || undefined;

/** Registered with Cognito, and its scheme in Info.plist and build.gradle. */
export const AUTH_REDIRECT_URL = 'com.wramirez.chicagomaps://auth/callback';

/** Requests give up after this. */
export const REQUEST_TIMEOUT_MS = 10_000;

/**
 * The budget for the first request of the session.
 *
 * The backend runs on Lambda, so the first request after an idle spell can pay
 * a cold start on top of a slow mobile connection. Timing that one out would
 * show "could not reach the API" on a backend that is merely starting. Once
 * any request has come back, the normal timeout applies.
 */
export const COLD_START_TIMEOUT_MS = 30_000;
