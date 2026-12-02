const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
const googleServiceInfoPlist = process.env.GOOGLE_SERVICE_INFO_PLIST;
const appStoreOnly = process.env.LAZ_STORE_TARGET === 'ios';
const productionPush =
  appStoreOnly || process.env.EAS_BUILD_PROFILE === 'production' || process.env.NODE_ENV === 'production';
const iosBuildNumber = process.env.LAZ_IOS_BUILD_NUMBER ?? '1';
if (appStoreOnly && !/^[1-9][0-9]*$/.test(iosBuildNumber)) {
  throw new Error('LAZ_IOS_BUILD_NUMBER must be a positive integer.');
}
if (process.env.EAS_BUILD === 'true') {
  if (appStoreOnly && process.env.EAS_BUILD_PLATFORM !== 'ios') {
    throw new Error('The appstore profile supports iOS builds only.');
  }
  if (productionPush && process.env.EAS_BUILD_PLATFORM === 'ios' && !googleServiceInfoPlist) {
    throw new Error('Production iOS Firebase requires GOOGLE_SERVICE_INFO_PLIST.');
  }
}

module.exports = ({ config }) => ({
  ...config,
  owner: 'neuromarket-llc',
  name: 'LA Z 1310',
  slug: 'laz1310-mobile-app',
  scheme: 'laz1310',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  icon: './assets/brand/la-z-launcher-icon.png',
  ios: {
    supportsTablet: false,
    usesAppleSignIn: true,
    bundleIdentifier: 'com.neuromarket.laz1310',
    ...(appStoreOnly ? { buildNumber: iosBuildNumber } : {}),
    entitlements: {
      'aps-environment': productionPush ? 'production' : 'development',
      ...(productionPush ? { 'com.apple.developer.devicecheck.appattest-environment': 'production' } : {}),
    },
    infoPlist: {
      UIBackgroundModes: ['remote-notification'],
      // Only iOS platform/exempt encryption; reviewed for this distribution.
      ...(appStoreOnly ? { ITSAppUsesNonExemptEncryption: false } : {}),
    },
    ...(googleServiceInfoPlist
      ? { googleServicesFile: googleServiceInfoPlist }
      : {}),
  },
  android: {
    package: 'com.neuromarket.laz1310',
    permissions: ['android.permission.POST_NOTIFICATIONS'],
    ...(!appStoreOnly && googleServicesFile ? { googleServicesFile } : {}),
    adaptiveIcon: {
      foregroundImage: './assets/brand/la-z-adaptive-foreground.png',
      backgroundColor: '#050101',
    },
  },
  plugins: [
    'expo-router',
    'expo-apple-authentication',
    ['@react-native-firebase/app', { ios: { disableSPM: true } }],
    '@react-native-google-signin/google-signin',
    '@react-native-firebase/auth',
    '@react-native-firebase/app-check',
    '@react-native-firebase/messaging',
    [
      'expo-notifications',
      {
        enableBackgroundRemoteNotifications: true,
      },
    ],
    [
      'expo-build-properties',
      {
        ios: {
          useFrameworks: 'static',
        },
      },
    ],
    [
      'expo-audio',
      {
        enableBackgroundPlayback: true,
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#050101',
        image: './assets/brand/logo-negative.png',
        imageWidth: 220,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    ...config.extra,
    firebaseNativeConfigured: Boolean(
      (appStoreOnly ? googleServiceInfoPlist : googleServicesFile || googleServiceInfoPlist),
    ),
    eas: {
      ...(config.extra?.eas ?? {}),
      projectId: '1ff31374-2489-46a3-a611-2113e37ea275',
    },
  },
});
