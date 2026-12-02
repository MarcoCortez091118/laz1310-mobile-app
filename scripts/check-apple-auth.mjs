import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = ts.transpileModule(readFileSync('src/features/auth/apple.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
function setup({ platform = 'ios', cancel = false, mismatch = false, revokeFails = false, linked = true, badState = false } = {}) {
  const calls = [];
  const user = { uid: 'firebase-user', providerData: linked ? [{ providerId: 'apple.com', uid: 'apple-user' }] : [] };
  const auth = { currentUser: user };
  const modules = {
    'react-native': { Platform: { OS: platform } },
    'expo-crypto': { getRandomBytesAsync: async () => new Uint8Array(32), digestStringAsync: async (_, nonce) => { assert.equal(nonce.length, 64); return 'hashed'; }, CryptoDigestAlgorithm: { SHA256: 'SHA256' }, randomUUID: () => 'request-state' },
    'expo-apple-authentication': {
      isAvailableAsync: async () => true,
      AppleAuthenticationScope: { FULL_NAME: 1, EMAIL: 2 },
      signInAsync: async options => {
        calls.push('apple');
        assert.equal(options.nonce, 'hashed');
        if (cancel) throw Object.assign(new Error('cancel'), { code: 'ERR_REQUEST_CANCELED' });
        return { state: badState ? 'wrong' : options.state, identityToken: 'synthetic-token', user: mismatch ? 'other' : 'apple-user', authorizationCode: 'synthetic-code' };
      },
    },
    '@react-native-firebase/auth': {
      OAuthProvider: class { credential(options) { assert.equal(options.rawNonce.length, 64); return 'credential'; } },
      signInWithCredential: async () => { calls.push('signin'); return { user }; },
      reauthenticateWithCredential: async () => { calls.push('reauth'); return { user }; },
      revokeToken: async (_, code) => { calls.push('revoke'); assert.equal(code, 'synthetic-code'); if (revokeFails) throw Error('failure'); },
    },
  };
  const exports = {};
  runInNewContext(source, { exports, require: name => modules[name] });
  return { ...exports, auth, calls, submit: async () => { calls.push('submit'); return 'pending'; } };
}
test('Apple sign-in uses nonce and Firebase credential; cancellation is benign', async () => {
  const a = setup(); assert.equal(await a.signInApple(a.auth), a.auth.currentUser); assert.deepEqual(a.calls, ['apple','signin']);
  const b = setup({ cancel: true }); assert.equal(await b.signInApple(b.auth), null); assert.deepEqual(b.calls, ['apple']);
});
test('Apple identity and state mismatch cannot submit deletion', async () => {
  for (const options of [{ mismatch: true }, { badState: true }]) {
    const a = setup(options); await assert.rejects(a.requestDeletionWithApple(a.auth, a.submit)); assert.deepEqual(a.calls, ['apple']);
  }
});
test('Deletion reauthenticates current account, submits then revokes; no account switch', async () => {
  const a = setup(); assert.equal(await a.requestDeletionWithApple(a.auth, a.submit), 'pending'); assert.deepEqual(a.calls, ['apple','reauth','submit','revoke']);
  const b = setup({ revokeFails: true }); await assert.rejects(b.requestDeletionWithApple(b.auth,b.submit), { code:'auth/apple-revocation-pending' });
  const c = setup(); await assert.rejects(c.requestDeletionWithApple(c.auth, async () => { throw Error('API unavailable'); })); assert.deepEqual(c.calls, ['apple','reauth']);
});
test('Android cannot invoke Apple native revocation; non-Apple deletion remains available', async () => {
  const a = setup({ platform:'android' }); await assert.rejects(a.requestDeletionWithApple(a.auth,a.submit), { code:'auth/apple-revocation-requires-ios' }); assert.deepEqual(a.calls, []);
  const b = setup({ platform:'android', linked:false }); assert.equal(await b.requestDeletionWithApple(b.auth,b.submit),'pending'); assert.deepEqual(b.calls,['submit']);
});
