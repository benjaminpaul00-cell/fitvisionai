import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import * as AppleAuthentication from 'expo-apple-authentication';
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from 'expo-crypto';

export type Session = { id: string; token: string; refresh: string; preview?: boolean };
const key = 'fitvision.session';
const apiKey = (Platform.OS === 'ios' && process.env.EXPO_PUBLIC_FIREBASE_IOS_API_KEY) ||
  process.env.EXPO_PUBLIC_FIREBASE_API_KEY;
const googleId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const authDomain = process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN;
const native = Platform.OS === 'android' || Platform.OS === 'ios';
const expoGo = Constants.executionEnvironment === 'storeClient';
export const canPreview = __DEV__ && (expoGo || !native || !apiKey);
export const canSignIn = native && Boolean(apiKey && authDomain) &&
  (Platform.OS === 'ios' || (!expoGo && Boolean(googleId)));

async function identity(method: string, body: object) {
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${method}?key=${encodeURIComponent(apiKey ?? '')}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error('identity');
  return response.text().then(text => text ? JSON.parse(text) : {});
}

async function authenticate() {
  if (!canSignIn) throw new Error('unavailable');
  let provider: string;
  let token: string | null;
  let nonce: string | undefined;
  let authorizationCode: string | null = null;
  if (Platform.OS === 'ios') {
    provider = 'apple.com';
    if (!(await AppleAuthentication.isAvailableAsync())) throw new Error('unavailable');
    try {
      nonce = `${randomUUID()}${randomUUID()}`;
      const credential = await AppleAuthentication.signInAsync({ nonce: await digestStringAsync(CryptoDigestAlgorithm.SHA256, nonce) });
      token = credential.identityToken;
      authorizationCode = credential.authorizationCode;
    } catch (error) {
      if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') return null;
      throw error;
    }
  } else {
    provider = 'google.com';
    const { GoogleSignin, isCancelledResponse } = await import('@react-native-google-signin/google-signin');
    GoogleSignin.configure({ webClientId: googleId });
    await GoogleSignin.hasPlayServices();
    const result = await GoogleSignin.signIn();
    if (isCancelledResponse(result)) return null;
    token = result.data.idToken;
  }
  if (!token) throw new Error('token');
  const credentials = new URLSearchParams({ id_token: token, providerId: provider });
  if (nonce) credentials.set('nonce', nonce);
  const data = await identity('signInWithIdp', {
    postBody: credentials.toString(),
    requestUri: `https://${authDomain}`, returnSecureToken: true, returnIdpCredential: false,
  });
  if (!data.localId || !data.idToken || !data.refreshToken) throw new Error('identity');
  const session: Session = { id: data.localId, token: data.idToken, refresh: data.refreshToken };
  return { session, authorizationCode };
}

export async function signIn() {
  const result = await authenticate();
  if (!result) return null;
  const { session } = result;
  await SecureStore.setItemAsync(key, JSON.stringify({ id: session.id, refresh: session.refresh }));
  return session;
}

let refreshing: Promise<Session | null> | undefined;
let clearing = false;

export function restore(): Promise<Session | null> {
  if (clearing) return Promise.resolve(null);
  return refreshing ??= refreshSession().finally(() => { refreshing = undefined; });
}

async function refreshSession(): Promise<Session | null> {
  if (!native || !apiKey) return null;
  const raw = await SecureStore.getItemAsync(key);
  if (!raw) return null;
  const previous = JSON.parse(raw) as Pick<Session, 'id' | 'refresh'>;
  if (!previous || typeof previous.id !== 'string' || !previous.id || typeof previous.refresh !== 'string' || !previous.refresh) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  const response = await fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: previous.refresh }).toString(),
    signal: controller.signal,
  }).catch(() => undefined).finally(() => clearTimeout(timeout));
  if (!response || response.status >= 500) return { ...previous, token: '' };
  if (!response.ok) {
    if (response.status === 400 || response.status === 401) await SecureStore.deleteItemAsync(key);
    else throw new Error('session');
    return null;
  }
  const data = await response.json();
  if (data.user_id !== previous.id || typeof data.id_token !== 'string' || !data.id_token ||
    typeof data.refresh_token !== 'string' || !data.refresh_token) throw new Error('account');
  const session = { id: previous.id, token: data.id_token, refresh: data.refresh_token };
  await SecureStore.setItemAsync(key, JSON.stringify({ id: session.id, refresh: session.refresh }));
  return session;
}

export async function deleteAccount(session: Session, erase: () => Promise<void>) {
  if (session.preview) { await erase(); return true; }
  const result = await authenticate();
  if (!result) return false;
  if (result.session.id !== session.id) throw new Error('account');
  const idToken = result.session.token;
  if (Platform.OS === 'ios') {
    if (!result.authorizationCode) throw new Error('authorization');
    await identity('revokeToken', { idToken, providerId: 'apple.com', tokenType: '3', token: result.authorizationCode });
  }
  await erase();
  await identity('delete', { idToken });
  return true;
}

export async function clearSession() {
  clearing = true;
  try {
    await refreshing?.catch(() => null);
    if (native) await SecureStore.deleteItemAsync(key);
    if (Platform.OS === 'android' && canSignIn) {
      const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
      await GoogleSignin.signOut().catch(() => {});
    }
  } finally {
    clearing = false;
  }
}
