## 22/12/26 — Remediation status

- [ ] **Startup delay (mobile)** — Implemented on 22/12/26 and passing simulated tests, on branch `feature/faster-startup`. Not merged or released. Next: iPhone and Android checks (cached, fresh install, slow, offline, age screen, notification link), then OTA for runtime 1.0.19.
- [ ] **Decide OTA restart timing** — A downloaded update still restarts the app immediately. The long intro used to hide most of that. Consider applying routine updates on the next launch.
- [ ] **Audit items 1 and 2** — Handled in the Wix repository. Status is tracked privately.
- [x] **Audit item 4, restock alerts** — Fixed in Wix. The owner confirmed a live alert on 23/12/26.
- [ ] **Audit item 3, order alerts** — Wix fix drafted, not live. The app half links signed-in customers' phones at launch and unlinks them at sign-out (`components/Notifications/PushTokenSync.js`, on `feature/faster-startup`). Needs a live test order once both are out.
- [ ] **Asked to sign in again after reopening the app** — Fixed on `feature/faster-startup` on 23/12/26, awaiting phone tests and release. On some launches a guest session replaced the restored login in memory (also on `main`). Requests now wait for the saved login, and a brief connection problem no longer signs members out. Test: sign in, close the app fully, reopen and check Account, about 10 times on each phone.

## 22/12/26 — Wix audit follow-up

### Wix audit actions

Keep the current website running. **Defer Headless migration and production catalogue changes** pending Wix confirmation and a tested mobile rollout. Live delivery tracking remains parked. See [audit notes](MEMORY.md#website-audit-snapshot) and [mobile findings](MEMORY.md#catalogue-compatibility-and-pagination).

#### Immediate priorities in the Wix repository

- [ ] **1. Privileged notifications** — Address the first access-control finding in the private audit. Verify server-side staff authorisation and review logs privately.
- [ ] **2. Member privacy** — Address the second access-control finding. Verify that each caller can access only authorised information and test older app versions.
- [ ] **3. Order notifications** — Trace the reported event failure from a test order to the intended test device. Verify correct order links and no duplicate messages.
- [x] **4. Restock notifications** — Live and confirmed by the owner on 23/12/26. If the store ever moves to the V3 catalogue, check the equivalent events again.
- [ ] **5. Existing website** — Investigate cart delivery options and slow mobile Home loading while the storefront migration is deferred.

#### Mobile app work

- [ ] **6. Critical mobile issues** — Prioritise the [seven existing risks](#critical-issues), especially exact order matching, confirmation, stock quantities, failed cart loads and shared-device privacy.
- [ ] **7. Full catalogue paging** — Replace the 1,000-item stopping rules in AppIntroScreen, HomeScreen and SearchScreen. Preserve restricted-product filtering and use unfiltered page size or API pagination metadata to determine completion.
- [ ] **8. Catalogue regression tests** — Check 999, 1,000, 1,001 and 1,014 products, filtered pages, duplicates, stale caches and final-page search results. Compare eligible product IDs before and after refresh.
- [ ] **9. Startup and UI** — Measure the [intro delay](#startup-and-ota), separate first render from catalogue loading and continue the [UI backlog](#ui-and-ux-improvements) independently of website migration.
- [ ] **10. V1 and V3 support** — Inventory catalogue callers, build a shared version-aware service and align product IDs, categories, images, prices, stock, options and cart references.
- [ ] **11. Separate V3 test store** — Compare browsing, search, filters, favourites, restrictions, variants, cart, checkout, reorder and notifications with the existing V1 flow on iOS and Android.
- [ ] **12. Release readiness** — Check OTA compatibility versus a native build, update adoption, older-client handling and recovery options before any production catalogue switch.

#### Wix eligibility and migration decision

- [ ] **13. Verify site-specific eligibility** — Check Dashboard → Catalog → Store Products for a new catalogue banner. Record any Headless requirements and unsupported apps without accepting an upgrade.
- [ ] **14. Ask Wix Support** — Confirm the reported V1 status, whether and when this store can move to V3, whether the change is reversible and whether current hosting costs would change.
- [ ] **15. Validate integrations** — Confirm Starshipit, Tips, Checkout Requirements, WebMCP, Afterpay, forms and chat. Map the approximately 1,050 reported URLs and preserve app dependencies.
- [ ] **16. Revisit the storefront decision** — Resume the Wix-hosted plan once eligibility and app readiness are confirmed. Consider external hosting only if needed and review its costs and domain routing first.

## 22/12/26 — Custom storefront with Wix hosting

The owner chose a custom website using the existing Wix business. Target roughly NZ$50/month total for the current subscription and $0 additional recurring hosting fees, pending account checks. See [website costs and architecture](MEMORY.md#website-costs-and-architecture) and [migration dependencies](MEMORY.md#migration-dependencies-and-launch).

### Website migration checklist

- [x] **Confirm direction** — Keep Wix hosting, inventory, members, ordering, dashboard and hosted checkout. Build the customer-facing storefront in code.
- [x] **Locate the migration option** — The owner’s screenshot shows Start Migration in Headless Settings. No migration or launch has been confirmed.
- [ ] **Before migration** — Review the setup screens with the owner after the [Wix audit actions](#wix-audit-actions). Record any remaining app, plan or catalogue warnings before proceeding.
- [ ] **Check costs** — Confirm that the current plan covers Wix-managed hosting, the domain and online payments. Identify any optional paid replacements before agreeing to additional costs.
- [ ] **Check catalogue compatibility** — Verify the custom domain and Wix Stores catalogue version. Test the mobile app’s product, collection, variant, stock and restricted-product logic before changing catalogue versions.
- [ ] **Audit Wix integrations** — Map Velo page code, web modules, HTTP functions, scheduled jobs, forms, chat, emails and automations. Identify what must be rebuilt.
- [ ] **Protect mobile routes** — Test login, password reset, chat, shared product links, policies, checkout return, push registration, admin notifications, restock alerts, analytics and app configuration.
- [ ] **Prepare the website project** — Use the existing site’s setup prompt. Confirm the proposed Astro, React, TypeScript and Tailwind stack. Keep website code in a separate `GL-Website` repository.
- [ ] **Build the shopping experience** — Preview responsive home, search, categories, product details, cart, account, order history and receipts against the shared Wix data.
- [ ] **Verify fulfilment and checkout** — Test eligibility, fees, slots, pickup, nationwide shipping, age declarations, discounts, stock handling, guest and member payments, Afterpay returns and order confirmation.
- [ ] **Preserve search traffic** — Inventory existing URLs, match pages or add 301 redirects, check metadata, indexing, analytics and campaign links.
- [ ] **Test before launch** — Keep the existing website live. Check the new preview on desktop and mobile, and regression-test the installed iOS and Android apps. Record issues and the recovery plan.
- [ ] **Launch only after owner approval** — Back up the website source first. Switching back deletes the Headless site. After publishing, verify the domain, checkout, orders, integrations and analytics.

## 22/12/26 — Potential issues and improvements

Open findings and proposals for Grafton Liquor 1.0.19. See [MEMORY.md](MEMORY.md) for code references, evidence and test cases. No release is scheduled.

[Critical issues](#critical-issues) · [High-priority issues](#high-priority-issues) · [UI and UX improvements](#ui-and-ux-improvements) · [Business checks](#business-checks) · [Startup and OTA](#startup-and-ota)

### Critical issues

- [ ] **1. Wrong order after a failed lookup** — Fixed on `feature/faster-startup` on 23/12/26, awaiting phone tests and release. Only an exact match is shown, with Try again or a sign-in prompt otherwise.
- [ ] **2. Premature Delivered status** — Fixed on `feature/faster-startup` on 23/12/26, awaiting phone tests and release. Fulfilled now shows as Shipped, or Fulfilled for pickup. Wix does not report actual delivery, so Out for Delivery and Delivered were removed.
- [ ] **3. Unverified order confirmation** — Handle a missing order ID or denied access separately from a confirmed order. Let customers check the payment outcome before trying again.
- [ ] **4. Incorrect quantity added** — Show the actual quantity Wix accepted. If only two of three items were added, say so and update the badge and subtotal accordingly.
- [ ] **5. Cart appears empty after a network failure** — Distinguish loading errors from an empty basket. Preserve the same shopper’s last known cart and offer Retry.
- [ ] **6. Age checks and alcohol handover** — “Leave at door” replaced with “ring the intercom” on `feature/faster-startup`. Still to do: check buyer and recipient declarations in hosted checkout, add an ID reminder and review missed or refused handovers.
- [ ] **7. Shared-device privacy** — On `feature/faster-startup`, sign-out clears the inbox, delivered alerts and cached orders, and unlinks the phone. Still to do: signing out offline may not stick, and favourites, searches, recently viewed products and chat stay on the phone. Test two accounts and a guest on one phone.

### High-priority issues

- [ ] **8. Delivery eligibility** — Check address, delivery radius, available slots, closures, basket contents and discounts before promising same-day or free delivery.
- [ ] **9. Inconsistent pricing and stock** — Use the same sale price, variant price and availability across cards, search, filters, product details, cart and reorder.
- [ ] **10. View All stops at 20 items** — Load subsequent collection pages. Check that customers can find item 21 and later eligible products.
- [ ] **11. Filters miss grouped products** — Apply sorting, stock and sale filters to All and grouped categories as well as the main grid. Verify counts and reset.
- [ ] **12. First saved address selected automatically** — Let customers choose a default, confirm or change the address per order and retain edits through checkout.
- [ ] **13. Delivery notes can fail silently** — Restore existing instructions, support clearing them, show save failures and verify what staff receive.
- [ ] **14. Conflicting delivery information** — Reconcile local estimates, pickup readiness, nationwide shipping times and the exact $200 free-delivery boundary across FAQs, Home, Cart, Wix and the website.
- [ ] **15. Reorder can lose product options** — Restore or reconfirm original variants. Show changed prices, unavailable items and confirmed quantities before checkout.

### UI and UX improvements

Proposed changes to evaluate. See [the design notes and suggested priorities](MEMORY.md#ui-and-process-improvements-proposed).

#### Home and shopping

- [ ] **Homepage layout** — Compact the logo and header, keep favourites and inbox accessible, add prominent search and categories, shrink the banner and show products sooner. Preserve scroll position.
- [ ] **Returning customers** — Surface active order status, Buy Again, offers and recently viewed products. Use actual sales data for trending badges.
- [ ] **Delivery selector** — Offer local delivery, nationwide shipping or Click & Collect on Home. Show address, estimated fee, available times and product restrictions before checkout.
- [ ] **Product cards** — Standardise images, show pack size, volume, ABV and sale prices, reduce overlapping badges, distinguish sold-out items and add a favourite button.
- [ ] **One-tap add** — Add a single-option item directly, then show minus, quantity and plus controls with Undo. Open Choose options for variants.
- [ ] **Floating cart summary** — Show confirmed item count, subtotal and View Cart above the tabs. Hide it on empty baskets, Cart and checkout.
- [ ] **Search** — Suggest brands, tolerate typos, match whisky/whiskey and 700ml/700 ml, rank exact matches first and keep recent successful searches.
- [ ] **Filters** — Add brand, volume, pack size, price shortcuts and delivery eligibility. Show removable filters, Clear all, result counts and useful empty and retry states.
- [ ] **Product details** — Add swipeable images, pinch zoom, sharing, clear variant and stock information, collapsible descriptions and a sticky quantity and Add to cart area with the current total.

#### Cart, checkout and orders

- [ ] **Cart layout** — Consolidate progress bars and repeated messages into one delivery summary. Show the estimated fee and total, stock warnings and an accessible checkout button.
- [ ] **Cart editing** — Support variant edits, swipe to remove with Undo, Save for later and shortcuts to shopping or favourites from an empty basket.
- [ ] **Order review** — Confirm customer details, address, delivery or pickup window, instructions, ID reminder and total before Wix payment.
- [ ] **Checkout recovery** — Show loading progress, preserve edits on back, support zoom and keyboard use, prevent duplicate submissions and test Afterpay returns. Pause cart reminders while payment is pending.
- [ ] **Confirmation and pickup** — Show verified order number, method and time window. Make View Order primary and Continue Shopping secondary. Include pickup-ready alerts and directions where applicable.
- [ ] **Order history** — Prioritise active orders, receipts, order-specific help and a review of previous selections before reordering.

#### Account, navigation and accessibility

- [ ] **Account** — Group shopping, addresses, preferences, security, help and policies. Return customers to the intended task after sign-in. Offer Retry on temporary profile failures.
- [ ] **Navigation** — Test the existing tabs against Home, Search, Favourites, Orders and Cart. Evaluate Chat usage before moving Help or Account. Preserve deep links, badges and tab behaviour on both platforms.
- [ ] **Support and inbox** — Open the matching order from each alert. Show unread updates, response hours and call, message or email options with the order reference.
- [ ] **Notifications** — Separate order alerts from promotions and offer restock alerts for the selected variant.
- [ ] **Brand and motion** — Keep the brown and white identity, use consistent icons, spacing and typography, reduce repeated animations and honour reduced motion.
- [ ] **Accessibility and screen sizes** — Test contrast, icon labels, touch targets, large text, VoiceOver, TalkBack, tablet grids, narrow phones and clearance above the keyboard and tabs.
- [ ] **Later options** — Evaluate scheduled delivery, personalised recommendations, shareable shopping lists, product comparison, dark mode and home screen quick actions.

### Business checks

- [ ] Verify the current licence and published copy with the licence holder. The displayed June 2025 date alone does not establish renewal status.
- [ ] Review the remote-sale age process in issue 6 against the actual hosted checkout.
- [ ] Replace public Nominatim autocomplete with a supported NZ address service and keep manual entry available.
- [ ] Request location and notification permissions when customers use the relevant feature. Keep shopping and order access available if they decline.
- [ ] Regression-test restricted products across all entry points, including cached items, reorder, recommendations and WebViews.

### Startup and OTA

- [ ] **Reduce startup delay** — Minimum, timeout and catalogue wait removed in code on 22/12/26, with a 200 ms fade, on branch `feature/faster-startup`. Awaiting device checks and release. The parked logo-shine branch edits the same file and will need reworking.
- [ ] **Improve loading** — Show cached products promptly, refresh in the background, remove duplicate requests, optimise images and keep existing content visible during refresh.
- [ ] **Avoid a second intro** — Evaluate applying routine downloaded updates on the next launch. Protect checkout and preserve the urgent update path.
- [ ] **Verify on devices** — Measure cold start, cached launch, resume, offline use and notification links on iOS and Android. See [timing estimates](MEMORY.md#startup-delay-and-ota-behaviour).
- [ ] **Plan releases** — Check which changes fit runtime 1.0.19, which require Wix work and which need a native build. See [OTA options and proposed batches](MEMORY.md#ota-versus-new-builds).

**Parked by owner** — [Live delivery tracking](MEMORY.md#parked-live-delivery-tracking) for the store’s own drivers, including dispatch, GPS, map and ETA. Leave this out of the current UI work.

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
