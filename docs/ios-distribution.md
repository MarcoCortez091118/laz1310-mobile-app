# LA Z 1310 — iOS distribution foundation

- `appstore` extends the existing production profile and explicitly targets iOS. The Android `production` profile stays unchanged.
- EAS production: upload `GOOGLE_SERVICE_INFO_PLIST` as a file secret for the exact registered iOS identity `com.neuromarket.laz1310`. No Android JSON is needed to resolve the iOS profile. Existing Web OAuth client ID can be used; iOS URL scheme is extracted by the Google Sign-In plugin from the plist.
- App Check uses App Attest with the existing DeviceCheck fallback (the latter requires Firebase registration if needed); the native production entitlement is set. Firebase APNs production authentication remains external; app entitlement is production.
- Use the next unused positive integer for `LAZ_IOS_BUILD_NUMBER` (first defaults to 1). Final Apple signing must be validated on macOS or EAS with the enrolled account.
- Verify physical iPhone: fresh start, sign in/out with Google and email, session restoration, App Check/FastAPI, stream background playback, push and request account deletion. Before App Store submission, separately implement native Sign in with Apple including nonce and real token revocation/account deletion lifecycle; the Firebase provider alone does not enable the UI. Do not submit until human QA, CI and review requirements are complete.
- Rollback: revert this PR; no backend, Android Play Store or production credential changes.

## Preflight before a cloud build
- Use `npm ci` (the tracked package-lock is authoritative). Do not skip EAS lockfile checks or use --legacy-peer-deps. Reanimated, Worklets and Gesture Handler are aligned with SDK 57 to avoid incompatible automatic peer resolution.
- Keep the production File Secret in EAS. Separately download the same Firebase iOS plist on your Mac, outside the repository, and export its absolute path as `GOOGLE_SERVICE_INFO_PLIST`.
- With the variable exported, run `npx eas-cli@latest env:exec production "npm run check:ios-preflight"`. This reads the production Google web client ID, validates local Firebase file identity and invokes the actual Expo native config introspection. It does not launch a build or print credentials.
- CI runs the same check with `--fixture` using dummy values and validates frozen npm installation. Once both checks pass, run `npx eas-cli@latest build --platform ios --profile appstore`.
- The app-store profile explicitly sets `ITSAppUsesNonExemptEncryption=false` based on the operator's standard/exempt encryption answer. Re-evaluate if crypto dependencies or usage change; the declaration applies to linked libraries as well.
- Build version source is local, preserving the prior build-number model. Do not change existing Android credentials.

This validates native configuration generation, not a full Xcode archive. A physical iPhone/TestFlight smoke test and the Sign in with Apple/deletion/revocation release gate above remain required.

### Sign in with Apple release gate

Enable Sign in with Apple for the existing App ID and the Apple provider in Firebase Authentication. Regenerate the provisioning profile with the Apple sign-in entitlement if needed. Run npm run check:apple-auth and the native preflight with the real production plist before the next build. On TestFlight, verify initial sign-in, returning sign-in, cancellation, session synchronization and account deletion request with Apple reauthentication and token revocation. The protected FastAPI deletion request remains the authority; pending review is not completed deletion. Verify Google and email on iOS and Android. Do not submit until these checks pass.
