# LA Z 1310 — iOS distribution foundation

- `appstore` extends the existing production profile and explicitly targets iOS. The Android `production` profile stays unchanged.
- EAS production: upload `GOOGLE_SERVICE_INFO_PLIST` as a file secret for the exact registered iOS identity `com.neuromarket.laz1310`. No Android JSON is needed to resolve the iOS profile. Existing Web OAuth client ID can be used; iOS URL scheme is extracted by the Google Sign-In plugin from the plist.
- App Check uses App Attest with the existing DeviceCheck fallback (the latter requires Firebase registration if needed); the native production entitlement is set. Firebase APNs production authentication remains external; app entitlement is production.
- Use the next unused positive integer for `LAZ_IOS_BUILD_NUMBER` (first defaults to 1). Final Apple signing must be validated on macOS or EAS with the enrolled account.
- Verify physical iPhone: fresh start, sign in/out with Google and email, session restoration, App Check/FastAPI, stream background playback, push and request account deletion. Before App Store submission, separately implement native Sign in with Apple including nonce and real token revocation/account deletion lifecycle; the Firebase provider alone does not enable the UI. Do not submit until human QA, CI and review requirements are complete.
- Rollback: revert this PR; no backend, Android Play Store or production credential changes.

RNFirebase 26 defaults to SwiftPM on modern React Native. For these profiles, explicitly disable SwiftPM for Firebase and use CocoaPods with static frameworks so the existing Google Sign-In SDK does not introduce overlapping Firebase/Google dependency managers.
