## 22/12/26 — Potential issues and improvements

See [project memory for 22 December 2026](MEMORY.md) for all 15 findings, screen-by-screen suggestions, startup timings, OTA options, test cases and sources. Review only. Implementation and release decisions are open.

- [ ] Investigate order matching, delivery status, payment confirmation, cart quantities, failed cart loads, adult handover and shared-device privacy (issues 1–7).
- [ ] Verify delivery rules, prices, catalogue completeness, filters, address selection, notes, FAQ copy and reorder variants (issues 8–15).
- [ ] Check the published licence, hosted age declarations, address lookup provider, permission prompts and restricted-product coverage.
- [ ] Measure startup on iOS and Android. Evaluate removing the fixed 2.8-second wait, keeping the age gate and loading products in the background. Reconcile with the separate parked logo-shine branch.
- [ ] Review the proposed UI changes and staged OTA plan for runtime 1.0.19. No rollout scheduled.
- **Parked by owner** — Live delivery tracking for the store’s own drivers, including dispatch, GPS, map and ETA. Leave out of the current UI work.

## Status 2026-12-03 — 1.0.19 submitted
- [ ] ⚠️ Apple ITMS-90725 (warning on 1.0.19 build 22): from **April 2027** iOS uploads must use the **iOS 27 SDK / Xcode 27** — likely needs an Expo SDK upgrade (app is on SDK 54) + EAS build image update; plan together with the certificate renewal in Jan 2027
- [x] Age Rating answers updated (Social Media/Under-13/Shared Location: No) during 1.0.19 submission
- [ ] Confirm China mainland is NOT in availability (else Security Assessment + AIGC declaration due 2027-01-31)
- [ ] ⚠️ Apple distribution certificate expires **2027-02-06** (team QG6UXC9495) — renew before then
- [x] Android **1.0.19 / versionCode 24** built (release/1.0.19 @ 81daac2): https://expo.dev/artifacts/eas/GewRja_lDkUu-xiK-miuBQxtfFL3XKyhdRgekPY_rHs.aab — on Internal testing (track inactive while suspended; no pre-launch report), owner promoting to Production + Send for review
- [x] 2026-12-03: production release 24 (100%) + trader status submitted for Google review
- [x] Google approved 1.0.19 (versionCode 24) — app reinstated and live on Google Play
- [x] iOS **1.0.19 / build 22** built, uploaded to App Store Connect (ascAppId 6758839608) and verified on iPhone via TestFlight (2026-12-03)
- [x] 2026-12-03: App Store version 1.0.19 (build 22) submitted for Apple review
- [x] Apple rejected 1.0.19 (2.1a, iPad Air): demo account password had changed + login failed silently. Fixed: login errors shown, Forgot password added (OTA v2026-12-03.1 to 1.0.19 + 1.0.18); verified on TestFlight
- [x] 2026-12-03: demo account password restored in Wix (same as in App Review Information), replied to Apple, resubmitted build 22
- [x] 2026-12-04: Apple 2.3.6 (Accurate Metadata): age rating said app has In-App Controls (Age Assurance/Parental Controls) — the 18+ screen is a self-declaration, not age assurance → set both to "None", reply, resubmit build 22
- [x] 2026-12-06: Apple approved 1.0.19 (build 22) — live on the App Store
- [ ] **Parked:** logo shine (slow, soft sweep) + logo-before-progress-bar fix on branch `feature/logo-shine` @ f347fbe — owner-approved look; merge into release/1.0.19 and publish as OTA after Apple approves 1.0.19 (JS only, no build needed)
- [x] 2026-12-06: merged `release/1.0.19` into `main` (main = live 1.0.19); OTAs now from `main` for runtime 1.0.19
- [ ] Optional: make camera optional (`uses-feature android.hardware.camera required=false`) to regain ~450 camera-less devices (Chromebooks, tablets, cars) — needs a build
- [ ] Reply to the Play review (logged out / empty cart) once live
- Note: versionCodes 22/23 were cancelled builds (never uploaded); EAS build numbers never go back

# TODO / Parked Tasks

Keep this file up to date and pushed — Codespace-local notes are lost when a Codespace is deleted.

## Status 2026-12-02
- Google Play appeal **conditionally accepted** (ticket 2-5576000041697): upload compliant build on the same track(s) as versionCode 21, set 21 to "Not included", 100% rollout, check store listing for tobacco, then **Send for review** in Publishing overview.
- [ ] Android production build 1.0.18 / **versionCode 22** from `main` @ 146abe8 — https://expo.dev/accounts/saipolice/projects/grafton-liquor/builds/c3ff1f45-84b0-436c-b15e-a7e9290f0574 → upload to Play
- [x] OTA `v2026-12-02.1` published (group 2fb1f1d1, runtime 1.0.18): login/cart session fix, Cart V2 checkout + stock check, NZ phone/region prefill, reorder fix, profile phone fix
- [x] Cart V2 verified on device with a real order (#17810): thank-you screen + cart emptied
- [x] Native iOS tab bar + small launch logo verified on iPhone dev build (`release/1.0.19`)
- [ ] Android dev build of `release/1.0.19` (pill tab bar, launch logo, React Navigation 7) — test on Android phone
- [ ] ⚠️ Apple distribution certificate expires **2027-02-06** (team QG6UXC9495) — renew before then or iOS store builds fail
- [ ] Reply to the Play review about being logged out / empty cart once versionCode 22 is live

## 🚨 Google Play suspension — tobacco (2026-11-10)

- Android app (nz.co.graftonliquor.app, versionCode 21) **suspended** by Google Play: "Tobacco and Alcohol" policy — app sold cigarettes (Wix "Smokes" collection `smokes-1`, 10 products). Suspension = strike on developer account.
- Apple guideline 1.4.3 has the same rule, so tobacco is removed on **both** platforms. Website still sells them.
- Fix on branch `hotfix/remove-tobacco` (OTA_VERSION `2026-11-10.1`): central filter in `utils/restrictedProducts.js` wraps the Wix client (products, collections, getProduct), Smokes category removed, cached/favorites/recently-viewed filtered, in-app WebViews block website store pages.
- [x] Merged to `main`; OTA `v2026-11-10.1` published 2026-11-10 (group `f0f217a7`, runtime 1.0.18, android+ios)
- [x] Appeal submitted 2026-11-10 (ticket 2-5576000041697) — acknowledged 11 Nov, no decision as of 2026-12-01 (followed up 19 + 24 Nov)
- [x] Play Console support ticket created 2026-12-01 ("appeal in progress >7 days"), asking for written confirmation that we may publish the corrected app under a NEW package name while the appeal is pending
  - Play Console AI said: appeals don't lift suspensions for real violations; publish a new app with a new package name (unconfirmed by a human)
- [ ] When Google confirms: new package name (e.g. `nz.co.graftonliquor.shop`), new listing (18+, no tobacco anywhere incl. screenshots), build from `main`
- [ ] If appeal instead granted: upload compliant build to existing listing
- [ ] New Android production build (1.0.18, next versionCode) + submit to Play; deactivate versionCode 21 per Google's resubmit steps
- [x] Checkout session fix (Sentry GL-MOBILE-APP-A, `SESSION_BY_ID_NOT_FOUND_OR_NOT_ACTIVE`) — OTA `2026-11-10.2`
- [ ] Ask Google (appeal / Play Console help) whether the suspended listing can be restored or a new app is required
- [x] Merge hotfix into `release/1.0.19` too

## ⏰ Wix checkout API deprecation — before 2027-02-01
- [x] Re-check Wix docs for the removal date of Cart V1 / Checkout V1 — confirmed 1 Feb 2027
- [x] Migrate cart/checkout to Cart V2 — branch `feature/cart-v2` (`services/cart.js`), live-probed against the store; JS only, can ship as OTA
- [ ] Cart V2: test on device before merging — add/update/remove, tab badge, checkout page opens in WebView with name/phone/email/NZ address prefilled, delivery note, thank-you redirect + cart cleared, Afterpay, Buy now, reorder
- [ ] Consider hybrid native checkout at the same time (investigation report incomplete: payment must stay on Wix-hosted page)

## ✅ RESTORED and merged to `main` (2026-10-16)

- Store version: **1.0.18** on both App Store (iOS) and Google Play (Android). Live OTA: **v2026-07-16.2** (`f162fdcd`, published 2 Sep 2026, runtime 1.0.18).
- Repo HEAD (`1dd82b7`, 2026-04-22) only contains OTAs up to 22 Apr 2026.
- Source for the 5 Jun → 2 Sep 2026 OTAs (18 updates below) was never pushed and was lost with deleted Codespace "super fishstick" (deleted ~2 Oct 2026).
- 2026-10-15: all source restored from the decompiled live bundle. Rebuilt app matches live **3411/3411 modules** (identical bytecode modulo jump offsets).
- `main` now contains the live code. Publish OTAs only with `npm run ota -- "message"` (blocks dirty/unpushed/older-than-live).

### Missing changes (from `eas update:list`, oldest first)
- [x] 5 Jun — fix: handle SESSION_REVOKED error on checkout redirect session (`d52fd61d`)
- [x] 14 Jul — Crash fixes, error boundary, UI polish, variant pricing, address prefill, cart reminders, notification inbox (v2026-07-13.1, `edc7eed6`)
- [x] 14 Jul — Skeleton loading on pull-to-refresh, launch screen progress bar (v2026-07-14.1, `27974923`)
- [x] 14 Jul — Floating glass-style pill tab bar, compact height (v2026-07-14.2, `14f44cc7`) ← expo-blur needed for real glass
- [x] 14 Jul — Floating pill overlay (content scrolls behind), in-cart product badges, opacity tune, launch fixes (v2026-07-14.3, `1460ab4d`)
- [x] 15 Jul — Session-expiry fix, distinct stock badges + cart badges everywhere, tab selection state (v2026-07-15.1, `5b4f07c1`)
- [x] 15 Jul — Tab selection blob refinement (v2026-07-15.2, `d21032f9`)
- [x] 15 Jul — Sliding tab selection blob with stretch animation (v2026-07-15.3, `009e9d92`)
- [x] 15 Jul — Capsule tab blob (full slot width), dark brown selection (v2026-07-15.4, `7a6baa8e`)
- [x] 15 Jul — Wider capsule tab blob matching reference proportions (v2026-07-15.5, `23d533bb`)
- [x] 15 Jul — Compact tab bar: reduced vertical padding, wider-reading blob (v2026-07-15.6, `2c183b8d`)
- [x] 15 Jul — WEB order channel (edit experiment), white-chip stock badges (v2026-07-15.7, `73a58667`)
- [x] 7 Aug — Fix white space under category rows + Recently Viewed hidden by tab bar (v2026-07-15.8, `8773bd88`, republished `583f7cb6`, `64f5af53`)
- [x] 2 Sep — Force-update store fallback fix + quieter thank-you diagnostics (v2026-07-15.9, `2938678b`)
- [x] 2 Sep — Dedupe startup API calls, remove debug logging, small-phone scaling (v2026-07-16.1, `9ef0270d`)
- [x] 2 Sep — Fix tab bar overflow on small phones (v2026-07-16.2, `f162fdcd`)

### Recovery steps
- [x] ~~Look for another local clone~~ — not needed, restored from live bundle instead
- [x] `eas update:list --json` — full messages (see list above)
- [x] Download + decompile `f162fdcd` Android bundle (Hermes bytecode v96) — verified it contains the lost features
  - Recipe: fetch `https://u.expo.dev/update/<update-id>` with headers `expo-platform: android`, `expo-protocol-version: 1`, `accept: multipart/mixed`;
    download `launchAsset.url` with the `authorization` header from `extra.assetRequestHeaders[<asset key>]`;
    decompile with P1sec/hermes-dec `hbc-decompiler`
- [x] Re-implement each change (44 files), verified by recompiling vs live; pushed to `restore/jun-sep-2026`
- [x] Bump `constants/otaVersion.js` to match live (`2026-07-16.2`)
- [x] ~~Check on device~~ — not needed: store app already runs identical code (Expo Go on iOS only supports latest SDK)
- [x] Merge `restore/jun-sep-2026` into `main`

## Next store build: v1.0.19

- [x] Restore all missing changes above first
- [x] ~~Add `expo-blur` glass to the pill tab bar~~ — replaced by the native iOS tab bar (below); expo-blur / expo-glass-effect removed
- [ ] Native iOS tab bar — branch `feature/native-tabs` (react-native-bottom-tabs 1.5.1, React Navigation 7). Native module: needs a new iOS build, never OTA it to a binary without it. Test on device before merging:
  - iOS 26: Liquid Glass bar + draggable lens; iOS 18: standard bar; SF Symbols (filled when selected), brown active tint, Cart badge updates on add/remove
  - tab bar hidden on Checkout + thank-you, back from checkout (cart and "Buy now"), "Continue Shopping", re-tapping a tab pops its stack
  - bottom of Home/Search/Chat/Account/Cart/Order details not hidden behind the bar (iOS clearance 90pt)
  - deep links: `graftonliquor://store/checkout/thank-you?orderId=…` (Afterpay), `graftonliquor://store/cart`, order notification tap → Order details
  - Android unchanged: pill, lens bubble, magnify-on-press, badge, hides on keyboard/checkout
- [ ] Update Expo/React Native to latest SDK 54 patches (`npx expo install --fix`; e.g. expo 54.0.33 → 54.0.37) — Sentry GL-MOBILE-APP-E native crash `EXC_BAD_ACCESS` in `RuntimeScheduler_Modern::updateRendering` during background launch (iPhone 17 Pro Max, iOS 27.0.1, App Store 1.0.18+21, 2026-11-03, 1 event)
- [ ] Make EAS build upload React Native dSYMs to Sentry (React.framework frames currently unsymbolicated: "ZTUM", "Unknown function")
- [x] Add session-not-active retry to product "Buy now" checkout (ProductScreen) — done in `feature/cart-v2`
- [x] Bump `app.json` version to 1.0.19 (done on `release/1.0.19` — never OTA this branch to 1.0.18: ExpoBlur native module missing there)
- [ ] Test on a development build (not Expo Go) — `expo-dev-client` already added
  - [x] Register iPhone: `npx eas-cli device:create` (iOS Stolen Device Protection may add a 1-hour security delay to installing the profile away from home/work)
  - [ ] `npx eas-cli build --profile development --platform ios`
- [ ] `eas build --platform all --profile production`
- [ ] `eas submit` to App Store / Google Play
