import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const variables = ['EAS_BUILD','EAS_BUILD_PROFILE','EAS_BUILD_PLATFORM','NODE_ENV','LAZ_STORE_TARGET','LAZ_IOS_BUILD_NUMBER','GOOGLE_SERVICES_JSON','GOOGLE_SERVICE_INFO_PLIST'];
function config(overrides) {
  const env = { ...process.env };
  for (const name of variables) delete env[name];
  Object.assign(env, overrides);
  return JSON.parse(execFileSync(process.execPath, ['-e', "console.log(JSON.stringify(require('./app.config.js')({config:{}})))"], { env, encoding:'utf8' }));
}
const eas = JSON.parse(readFileSync('eas.json', 'utf8'));
const profile = eas.build;
test('App Store profile is isolated and resolves locally without encrypted files', () => {
  assert.equal(eas.cli.appVersionSource, 'local');
  assert.equal(profile.appstore.extends, 'production');
  assert.equal(profile.appstore.env.LAZ_STORE_TARGET, 'ios');
  assert.equal(profile.production.environment, 'production');
  assert.equal(profile.production.autoIncrement, true);
  const c = config({ LAZ_STORE_TARGET:'ios' });
  assert.equal(c.ios.bundleIdentifier, 'com.neuromarket.laz1310');
  assert.equal(c.ios.infoPlist.ITSAppUsesNonExemptEncryption, false);
  assert.equal(c.ios.entitlements['aps-environment'], 'production');
  assert.deepEqual(c.plugins.find(p => Array.isArray(p) && p[0] === '@react-native-firebase/app'), ['@react-native-firebase/app', {ios:{disableSPM:true}}]);
  assert.equal(c.ios.entitlements['com.apple.developer.devicecheck.appattest-environment'], 'production');
});
test('App Store remote runner requires only the iOS plist', () => {
  const env = { LAZ_STORE_TARGET:'ios', EAS_BUILD:'true', EAS_BUILD_PLATFORM:'ios', EAS_BUILD_PROFILE:'appstore' };
  const c = config({ ...env, GOOGLE_SERVICE_INFO_PLIST:'/private/GoogleService-Info.plist', LAZ_IOS_BUILD_NUMBER:'3' });
  assert.equal(c.ios.googleServicesFile, '/private/GoogleService-Info.plist');
  assert.equal(c.ios.buildNumber, '3');
  assert.equal(c.android.googleServicesFile, undefined);
  assert.equal(c.extra.firebaseNativeConfigured, true);
  for (const [override, expected] of [
    [{}, /Production iOS Firebase requires GOOGLE_SERVICE_INFO_PLIST/],
    [{ EAS_BUILD_PLATFORM:'android' }, /supports iOS builds only/],
    [{ LAZ_IOS_BUILD_NUMBER:'0' }, /positive integer/]
  ]) {
    const testEnv = { ...process.env };
    for (const name of variables) delete testEnv[name];
    Object.assign(testEnv, env, override);
    const result = spawnSync(process.execPath, ['-e', "require('./app.config.js')({config:{}})"], {env:testEnv, encoding:'utf8'});
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, expected);
  }
});
test('Android production uses the existing package and credentials', () => {
  const c = config({ EAS_BUILD:'true', EAS_BUILD_PLATFORM:'android', EAS_BUILD_PROFILE:'production', GOOGLE_SERVICES_JSON:'/private/google-services.json' });
  assert.equal(c.android.package, 'com.neuromarket.laz1310');
  assert.equal(c.android.googleServicesFile, '/private/google-services.json');
});
test('Google Play Services is invoked exclusively on Android', () => {
  assert.match(readFileSync('src/features/auth/google.ts','utf8'), /if \(Platform\.OS === 'android'\) \{\s*await GoogleSignin\.hasPlayServices/);
});
