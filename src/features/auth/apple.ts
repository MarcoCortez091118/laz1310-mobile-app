// iOS only. Apple gets a SHA-256 nonce; Firebase receives the original nonce.
// Raw tokens, authorization codes and nonces never leave the native auth flow.
import { Platform } from 'react-native';
import type { Auth, User } from '@react-native-firebase/auth';

function nativeError(code: string): Error & { code: string } {
  return Object.assign(new Error('Apple authentication could not be completed.'), { code });
}

export async function appleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  try {
    const apple = require('expo-apple-authentication') as typeof import('expo-apple-authentication');
    return await apple.isAvailableAsync();
  } catch { return false; }
}

async function appleCredential(requestName: boolean) {
  if (!(await appleSignInAvailable())) throw nativeError('auth/apple-unavailable');
  const apple = require('expo-apple-authentication') as typeof import('expo-apple-authentication');
  const crypto = require('expo-crypto') as typeof import('expo-crypto');
  const bytes = await crypto.getRandomBytesAsync(32);
  const rawNonce = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  const nonce = await crypto.digestStringAsync(crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  const state = crypto.randomUUID();
  try {
    const result = await apple.signInAsync({
      nonce, state,
      requestedScopes: requestName ? [apple.AppleAuthenticationScope.FULL_NAME, apple.AppleAuthenticationScope.EMAIL] : [],
    });
    if (result.state !== state || !result.identityToken || !result.user) {
      throw nativeError('auth/apple-invalid-response');
    }
    const sdk = require('@react-native-firebase/auth') as typeof import('@react-native-firebase/auth');
    const credential = new sdk.OAuthProvider('apple.com').credential({
      idToken: result.identityToken, rawNonce,
      ...(requestName && result.fullName ? { fullName: result.fullName } : {}),
    });
    return { result, credential };
  } catch (error) {
    if ((error as { code?: string } | null)?.code === 'ERR_REQUEST_CANCELED') return null;
    throw error;
  }
}

export async function signInApple(auth: Auth): Promise<User | null> {
  const response = await appleCredential(true);
  if (!response) return null;
  const sdk = require('@react-native-firebase/auth') as typeof import('@react-native-firebase/auth');
  const signedIn = await sdk.signInWithCredential(auth, response.credential);
  return signedIn.user;
}

/** Revoke only the Apple identity bound to the current Firebase account.
 * No signInWithCredential here (it could switch users). Native revokeToken is
 * iOS-only; never invoke its no-op Android bridge or use web revokeAccessToken.
 * Cancel returns null. On failure, do not claim revocation or deletion.
 */
export async function requestDeletionWithApple<T>(auth: Auth, submit: () => Promise<T>): Promise<T | null> {
  const user = auth.currentUser;
  if (!user) throw nativeError('auth/apple-no-current-user');
  const linked = user.providerData.find(provider => provider.providerId === 'apple.com');
  if (!linked) return submit();
  if (Platform.OS !== 'ios') throw nativeError('auth/apple-revocation-requires-ios');
  const response = await appleCredential(false);
  if (!response) return null;
  if (response.result.user !== linked.uid || !response.result.authorizationCode ||
      auth.currentUser?.uid !== user.uid) throw nativeError('auth/apple-account-mismatch');
  const sdk = require('@react-native-firebase/auth') as typeof import('@react-native-firebase/auth');
  const verified = await sdk.reauthenticateWithCredential(user, response.credential);
  if (verified.user.uid !== user.uid || auth.currentUser?.uid !== user.uid) {
    throw nativeError('auth/apple-account-mismatch');
  }
  // First register the authorized, idempotent request. A rejected server
  // request (staff account, App Check, network) must not revoke credentials.
  const request = await submit();
  try {
    if (auth.currentUser?.uid !== user.uid) throw nativeError('auth/apple-account-mismatch');
    await sdk.revokeToken(auth, response.result.authorizationCode);
  } catch {
    // Intake remains pending. No claim that Apple was revoked; retry the
    // same request with fresh Apple authorization or contact support.
    throw nativeError('auth/apple-revocation-pending');
  }
  return request;
}
