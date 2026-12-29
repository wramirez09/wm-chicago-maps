import React from 'react';
import {BackHandler} from 'react-native';
import {authorize} from 'react-native-app-auth';
import ReactTestRenderer, {act} from 'react-test-renderer';

import App from '../../../App';
import {isSignedIn} from '../../api/auth';
import {apiRequest} from '../../api/client';
import {authStorage} from '../../api/storage';
import {mockFetch} from '../../api/__tests__/mockFetch';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-app-auth', () => ({authorize: jest.fn()}));
jest.mock('../../api/client', () => ({...jest.requireActual('../../api/client'), apiRequest: jest.fn()}));

const TOKENS = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  accessTokenExpirationDate: new Date(Date.now() + 900_000).toISOString(),
};

describe('signing in', () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  const find = (label: string) =>
    tree.root.findAll(n => n.props.accessibilityRole && n.props.accessibilityLabel === label)[0];
  const says = (text: RegExp) =>
    tree.root.findAll(n => typeof n.props.children === 'string' && text.test(n.props.children)).length > 0;
  const press = (label: string) => act(async () => { await find(label).props.onPress(); });

  beforeEach(async () => {
    authStorage.clearAll();
    (apiRequest as jest.Mock).mockRejectedValue(new Error('not in this test'));
    (authorize as jest.Mock).mockReset();
    await act(async () => { tree = ReactTestRenderer.create(<App />); });
  });
  afterEach(() => act(async () => tree.unmount()));

  it('goes from the map to the account page, and back out by signing out', async () => {
    (authorize as jest.Mock).mockResolvedValue(TOKENS);
    await press('Sign in');
    await press('Continue with Google');
    expect(says(/You’re signed in/)).toBe(true);
    expect(find('Your account')).toBeDefined();

    const {restore} = mockFetch([{status: 200}]);
    await press('Sign out');
    restore();
    expect(isSignedIn()).toBe(false);
    expect(find('Close account')).toBeUndefined();
    expect(find('Sign in')).toBeDefined();
  });

  it('says so when it fails, but not when the person just closes the page', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    await press('Sign in');
    (authorize as jest.Mock).mockRejectedValueOnce(new Error('(org.openid.appauth.general error -3.)'));
    await press('Continue with Apple');
    expect(says(/couldn’t sign you in/)).toBe(false);

    (authorize as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    await press('Continue with Apple');
    expect(says(/couldn’t sign you in/)).toBe(true);
    expect(isSignedIn()).toBe(false);
  });

  it('closes with Not now', async () => {
    await press('Sign in');
    await press('Not now');
    expect(find('Continue with Apple')).toBeUndefined();
  });

  it('closes with Android’s back button', async () => {
    const listen = jest.spyOn(BackHandler, 'addEventListener');
    await press('Sign in');
    await act(async () => { expect((listen.mock.calls.at(-1)![1] as () => boolean)()).toBe(true); });
    listen.mockRestore();
    expect(find('Continue with Apple')).toBeUndefined();
  });
});
