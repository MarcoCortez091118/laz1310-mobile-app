# Theme regression — iOS QA (#93)

## Reproduction
Appetize iPhone simulators: select Dark in Profile > Settings > Appearance.
The content changed palette, but the canvas stayed light and white headings
became unreadable. In Light, Programs' reminder/detail buttons had white text
on pale surfaces. Reported on multiple simulator device configurations.

## Fix
- Apply the app preference to Expo Router's navigation theme and native stack
  canvas; render the editorial background inside each scene via screenLayout.
- Blend published background art into an opaque themed canvas; keep approved
  corner brushes, shared bootstrap fetch per release, disabled/fallback behavior.
- Sync native iOS appearance and status-bar style; delay splash dismissal until
  preference hydration. Android's native system appearance is unchanged.
- Distinguish red button foreground from secondary-surface foreground and use
  accessible red text tokens on themed surfaces. Keep the brand red for fills.
- Preserve the weather detail scene with white header/system icons, and use
  theme foregrounds for unavailable weather data and error cards.
- Keep local preference storage key and default; tolerate storage errors and
  prevent delayed reads from undoing a user selection.

## Acceptance matrix (manual, not completed by automated tests)
Use an iOS simulator build from the reviewed commit (e.g. existing EAS appetize
profile with `ios.simulator: true`). Repeat on a small and large iPhone and
Android. Do not use the App Store IPA in Appetize.

- [ ] Clean install defaults to Dark; Home, radio, explore, profile, settings,
      programs, program detail, prizes, weather, contact and auth match it.
- [ ] Switch to Light; Home heading, status bar, bottom nav, Programs buttons
      and reminder modal remain readable; active red buttons retain white text.
- [ ] Switch back to Dark, navigate forward/back, open modal, close/relaunch;
      background and controls stay synchronized and preference is persisted.
- [ ] Published background enabled/disabled and image-load failure maintain
      readable canvas; weather detail retains independent scene.
- [ ] Verify radio audio and mini-player continue during appearance changes.
- [ ] Check Android appearance, navigation, auth and playback regression.
- [ ] Repeat on a physical iPhone using a new signed TestFlight build number;
      test Apple/Google sign-in, App Check, foreground/background audio and push
      as separately required for release.

Run `npm run check:theme-contrast`, `npm run typecheck` and the existing CI
workflow. The new tests exercise component props, storage logic and color
contrast in Node with native modules mocked; they are not a native UI test.

## Deployment and rollback
No API contracts, Firebase credentials, permissions, assets, build profiles,
signing or package identifiers changed. No rollout from this draft PR. After
manual review and successful QA, merge, build an iOS simulator binary first,
then prepare the signed TestFlight build with a fresh build number. Revert the
PR if a regression requires rollback.
