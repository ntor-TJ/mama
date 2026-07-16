# Mama Rider Cockpit Sprint Plan

Date: 9 July 2026

## Product Vision

Mama is a free, rider-first cockpit for drivers and delivery riders who work across Ola, Uber, Rapido, and future platforms. The app helps riders see ride opportunities, compare offers, choose the best ride, and stay focused after accepting a ride.

Mama should optimize for rider comfort:

- [ ] Reduce app switching stress.
- [ ] Help riders compare offers quickly.
- [ ] Keep the UI simple during work hours.
- [ ] Work even when optional permissions are denied.
- [ ] Keep the rider app free.
- [ ] Avoid ads or interruptions during ride mode.

## Hard Product Boundaries

These boundaries protect riders, app-store approval, and platform trust.

- [ ] Do not auto-accept rides in third-party apps.
- [ ] Do not auto-reject or auto-cancel rides in third-party apps.
- [ ] Do not perform hidden tapping or background UI control.
- [ ] Do not use Accessibility APIs for third-party app automation.
- [ ] Do not scrape private messages, contacts, or unrelated notifications.
- [ ] Do not claim official partnerships with Ola, Uber, or Rapido unless approved.
- [ ] Keep notification access optional, consented, and allowlisted to selected ride apps.
- [ ] Process sensitive notification data locally where possible.
- [ ] Give riders clear controls to disable permissions and delete data.

## MVP Definition

The first public MVP is complete when:

- [ ] Rider can open Mama and quickly launch Ola, Uber, and Rapido.
- [ ] Rider can enable optional notification access with clear consent.
- [ ] Mama can detect likely ride-offer notifications from supported platforms.
- [ ] Mama can show offer cards with parsed data and confidence labels.
- [ ] Mama can rank offers using a transparent Mama Score.
- [ ] Rider can manually mark one ride as accepted.
- [ ] Mama enters Busy Shield mode after acceptance.
- [ ] Rider can complete the ride and save ride history.
- [ ] Rider can see simple earnings and platform performance.
- [ ] Rider can use the app without paying.
- [ ] App has privacy, deletion, and permission controls.

## Sprint 0: Product, Compliance, and Architecture

Goal: finalize the revised cockpit direction before major implementation.

Checklist:

- [x] Update product definition to "multi-platform ride decision cockpit".
- [x] Document the no-automation policy.
- [x] Define supported launch platforms: Ola, Uber, Rapido.
- [ ] Confirm package names for supported apps by region/build variant.
- [x] Define app behavior when a platform app is missing.
- [x] Define permission strategy for notification access, location, and app visibility.
- [x] Decide whether location is required, optional, or deferred.
- [x] Draft consent text for notification access.
- [x] Draft privacy policy changes for notification-derived data.
- [x] Define local-first parsing rules.
- [x] Define server sync rules and redaction requirements.
- [x] Define data retention policy for raw notification text and parsed offers.
- [x] Create revised architecture diagram.
- [x] Update backlog epics for cockpit, offer detection, scoring, and Busy Shield.
- [x] Review Play Store policy risks.

Exit criteria:

- [x] Revised product direction is approved.
- [x] Compliance boundaries are documented.
- [x] Engineering has a clear MVP architecture and backlog.

## Sprint 1: Android Cockpit Shell

Goal: build the daily-use rider cockpit foundation.

Checklist:

- [x] Create cockpit home screen.
- [x] Add three platform panels: Ola, Uber, Rapido.
- [x] Add one-tap launch buttons for each platform.
- [x] Detect whether each platform app is installed.
- [x] Show install/help state when platform app is missing.
- [x] Add manual ride state controls: Ready, Accepted, Completed.
- [x] Add simple rider settings screen.
- [x] Add permission education screen.
- [x] Add dark mode and high-contrast defaults.
- [x] Add big-button layout for one-handed use.
- [x] Add basic app telemetry for app open and platform launch events.

Acceptance criteria:

- [x] Rider can open Mama and launch supported ride apps quickly.
- [x] Rider can manually mark a ride as accepted or completed.
- [x] App remains useful without notification permission.
- [x] UI is readable outdoors and usable with one hand.

## Sprint 2: Notification Listener MVP

Goal: detect ride-related notifications safely and transparently.

Checklist:

- [x] Build notification access onboarding screen.
- [x] Explain exactly which apps are monitored and why.
- [x] Implement NotificationListenerService.
- [x] Allowlist supported platform package names only.
- [x] Ignore notifications from all other apps.
- [x] Store notification source, title/text, timestamp, package, and notification ID locally.
- [x] Add notification access status to settings.
- [x] Add permission revoke handling.
- [x] Add local debug screen for recent allowed notifications.
- [x] Add redaction before backend sync.
- [x] Add tests for allowlist filtering.

Acceptance criteria:

- [x] Mama detects notifications from selected ride apps.
- [x] Mama ignores unrelated notifications.
- [x] Rider can disable notification access.
- [x] No unrelated notification data is stored or synced.

## Sprint 3: Offer Detection and Parsing

Goal: convert ride-app notifications into structured ride offers.

Checklist:

- [x] Create RideOffer local model.
- [x] Create parser interface per platform.
- [x] Implement Ola parser v1.
- [x] Implement Uber parser v1.
- [x] Implement Rapido parser v1.
- [x] Extract fare when available.
- [x] Extract pickup text when available.
- [x] Extract drop text when available.
- [x] Extract pickup distance/time when available.
- [x] Detect notification expiry/removal.
- [x] Add parser confidence score.
- [x] Show low-confidence labels instead of guessing.
- [x] Build offer card UI.
- [x] Create parser fixture dataset.
- [x] Add parser unit tests.

Acceptance criteria:

- [x] Mama creates offer cards from likely ride-offer notifications.
- [x] Missing fields are shown as unavailable, not invented.
- [x] Parser confidence is visible in development logs and user-safe UI.
- [x] Parser failures do not interrupt the rider.

## Sprint 4: Mama Score Algorithm

Goal: recommend the best ride with explainable logic.

Checklist:

- [ ] Define scoring inputs and weights.
- [ ] Add fare score.
- [ ] Add pickup distance/time score.
- [ ] Add destination preference score.
- [ ] Add platform preference score.
- [ ] Add confidence penalty.
- [ ] Add time-of-day preference support.
- [ ] Add preferred zones.
- [ ] Add avoid zones.
- [ ] Add minimum fare preference.
- [ ] Add maximum pickup distance preference.
- [ ] Build offer comparison screen.
- [ ] Show top recommendation.
- [ ] Show plain-language score explanation.
- [ ] Add tests for ranking behavior.

Example score:

```text
score =
  fare_score
+ pickup_score
+ destination_score
+ platform_preference
+ time_preference
- low_confidence_penalty
- long_pickup_penalty
```

Acceptance criteria:

- [ ] Every parsed offer receives a Mama Score.
- [ ] Mama explains why one offer is recommended.
- [ ] Rider preferences affect recommendations.
- [ ] Rider can ignore or override the recommendation.

## Sprint 5: Accepted Ride Mode and Busy Shield

Goal: keep the rider focused after choosing a ride.

Checklist:

- [ ] Add "I accepted this ride" action to offer cards.
- [ ] Add active platform state.
- [ ] Open accepted platform app from Mama.
- [ ] Enter Busy Shield mode after acceptance.
- [ ] Suppress Mama's competing-offer recommendations while busy.
- [ ] Continue logging competing notifications as ignored/busy if consented.
- [ ] Add ride timer.
- [ ] Add "Open active ride app" button.
- [ ] Add "Ride completed" action.
- [ ] Add accidental acceptance undo window.
- [ ] Add optional quiet vibration pattern while busy.
- [ ] Add tests for state transitions.

Busy Shield rules:

- [ ] Do not auto-reject other platform offers.
- [ ] Do not click buttons inside third-party apps.
- [ ] Do not distract the rider with nonessential alerts.
- [ ] Keep the active ride app one tap away.

Acceptance criteria:

- [ ] Rider can move from offer to accepted ride smoothly.
- [ ] Mama focuses on the active platform during the ride.
- [ ] New offers do not create confusing recommendations while busy.
- [ ] Rider can complete the ride and return to Ready mode.

## Sprint 6: Ride History and Earnings

Goal: help riders understand their work without extra stress.

Checklist:

- [ ] Create RideSession model.
- [ ] Create EarningsEntry model.
- [ ] Save accepted offer into ride history.
- [ ] Add manual fare confirmation/edit.
- [ ] Add manual platform selection fallback.
- [ ] Add daily ride history screen.
- [ ] Add weekly ride history screen.
- [ ] Add platform-wise totals.
- [ ] Add total earnings summary.
- [ ] Add average fare per ride.
- [ ] Add best platform by day/time.
- [ ] Add local CSV export.
- [ ] Add edit/delete ride entry controls.
- [ ] Add offline-first storage.

Acceptance criteria:

- [ ] Rider can review completed rides.
- [ ] Rider can correct wrong or missing data.
- [ ] Earnings remain useful even when notification parsing is imperfect.
- [ ] Ride history works offline.

## Sprint 7: Rider Comfort and Personalization

Goal: make Mama feel calm, personal, and practical during long workdays.

Checklist:

- [ ] Add language selection foundation.
- [ ] Add Hindi/local-language readiness.
- [ ] Add large text mode.
- [ ] Add low-distraction mode.
- [ ] Add voice readout option for offers.
- [ ] Add vibration-only alert option.
- [ ] Add battery saver mode.
- [ ] Add night work mode.
- [ ] Add preferred working areas.
- [ ] Add avoid areas.
- [ ] Add platform priority settings.
- [ ] Add "pause recommendations" toggle.
- [ ] Add "break mode".
- [ ] Add settings backup/sync if account sync is enabled.

Acceptance criteria:

- [ ] Rider can tune Mama to match personal working style.
- [ ] App is comfortable in daylight, night, and low-battery conditions.
- [ ] Rider can reduce noise while driving.

## Sprint 8: Backend Sync and Account Safety

Goal: safely back up rider data and support future analytics.

Checklist:

- [ ] Implement rider auth or reuse existing auth module.
- [ ] Implement consent ledger for cockpit permissions.
- [ ] Implement ride sync API.
- [ ] Implement offer sync API with redacted payload.
- [ ] Implement earnings sync API.
- [ ] Implement settings sync API.
- [ ] Implement deletion request API.
- [ ] Implement export-my-data API.
- [ ] Implement event ingestion API.
- [ ] Add idempotency keys for mobile sync.
- [ ] Add rate limits.
- [ ] Add PII redaction in logs.
- [ ] Add offline sync retry logic on Android.

Acceptance criteria:

- [ ] Rider data can be backed up safely.
- [ ] Rider can request deletion.
- [ ] Duplicate sync does not create duplicate rides.
- [ ] App continues working when backend is unavailable.

## Sprint 9: Personal Analytics

Goal: turn ride history into useful personal insights.

Checklist:

- [ ] Add daily summary.
- [ ] Add weekly summary.
- [ ] Add platform comparison.
- [ ] Add best earning windows.
- [ ] Add average pickup distance by platform.
- [ ] Add accepted vs ignored offer summary.
- [ ] Add preferred-zone performance.
- [ ] Add avoid-zone feedback.
- [ ] Add confidence warnings for incomplete data.
- [ ] Add simple insight cards.
- [ ] Add privacy explanation for analytics.

Example insights:

- [ ] "Rapido had the shortest pickups today."
- [ ] "Uber gave better fares between 6 PM and 9 PM."
- [ ] "Your accepted rides were strongest near your preferred area."

Acceptance criteria:

- [ ] Rider receives helpful insights from their own data.
- [ ] Insights are explainable and not manipulative.
- [ ] App does not sell or expose personal analytics.

## Sprint 10: Admin, Support, and Quality Tools

Goal: support riders and improve product quality without overexposing data.

Checklist:

- [ ] Build admin login with MFA/OTP.
- [ ] Build role-based admin access.
- [ ] Build aggregated dashboard.
- [ ] Build crash/error dashboard link.
- [ ] Build parser-quality dashboard.
- [ ] Build rider support search using safe identifiers.
- [ ] Build deletion request queue.
- [ ] Build consent status view.
- [ ] Build feature-flag controls.
- [ ] Build package-name configuration.
- [ ] Build parser version configuration.
- [ ] Audit all rider-level admin views.
- [ ] Watermark exports.

Acceptance criteria:

- [ ] Support can help riders without database access.
- [ ] Admin defaults to aggregate data.
- [ ] Sensitive views are role-gated and audited.
- [ ] Parser issues can be diagnosed from consented data only.

## Sprint 11: Pilot Hardening

Goal: prepare for real rider testing.

Checklist:

- [ ] Run full Android QA pass.
- [ ] Test supported Android versions and OEMs.
- [ ] Test battery usage during a full workday.
- [ ] Test notification access denied/enabled/revoked.
- [ ] Test platform app installed/missing states.
- [ ] Test offline mode.
- [ ] Test poor network mode.
- [ ] Test app update migration.
- [ ] Run privacy checklist.
- [ ] Run Play Store policy checklist.
- [ ] Create pilot feedback form.
- [ ] Create support SOP.
- [ ] Add crash reporting.
- [ ] Add monitoring dashboards.
- [ ] Recruit pilot riders.

Pilot success criteria:

- [ ] Riders understand what Mama does.
- [ ] Riders trust the permission requests.
- [ ] Riders report less app-switching stress.
- [ ] Riders find the score/recommendation useful.
- [ ] Battery drain is acceptable.
- [ ] No policy-risk automation is present.

## Sprint 12: Public MVP Release

Goal: launch the free rider app with a focused, safe feature set.

Checklist:

- [ ] Finalize Play Store listing.
- [ ] Finalize screenshots.
- [ ] Finalize privacy policy URL.
- [ ] Finalize account deletion URL/path.
- [ ] Complete Data Safety form.
- [ ] Prepare staged rollout.
- [ ] Prepare release notes.
- [ ] Prepare rollback plan.
- [ ] Verify production backend.
- [ ] Verify monitoring and alerts.
- [ ] Verify support contact path.
- [ ] Launch to limited percentage.
- [ ] Monitor crash-free users, ANRs, battery complaints, and permission opt-in rate.
- [ ] Expand rollout gradually.

MVP release checklist:

- [ ] Cockpit launcher.
- [ ] Optional notification-based offer cards.
- [ ] Mama Score.
- [ ] Busy Shield.
- [ ] Ride history.
- [ ] Earnings summary.
- [ ] Rider preferences.
- [ ] Privacy controls.
- [ ] Free access.

## Post-MVP Roadmap

Future ideas after the MVP proves useful:

- [ ] Wear OS companion alerts.
- [ ] Voice-first ride comparison.
- [ ] Better regional language support.
- [ ] Foldable/tablet optimized cockpit.
- [ ] Shift planner.
- [ ] Fleet/operator dashboard.
- [ ] Anonymous city-level insights with explicit consent.
- [ ] Official platform integrations if partnerships become available.
- [ ] Advanced local ML parser for notifications.

## Cross-Sprint Engineering Checklist

- [ ] Keep all risky capabilities behind feature flags.
- [ ] Use idempotency for mobile sync writes.
- [ ] Log permission state changes.
- [ ] Never log OTPs, tokens, PINs, or raw sensitive data.
- [ ] Redact notification text before backend sync unless explicitly needed and consented.
- [ ] Keep raw notification retention short.
- [ ] Add tests for domain rules and state machines.
- [ ] Add parser fixtures for each supported platform.
- [ ] Keep app usable when permissions are denied.
- [ ] Avoid hidden automation paths.

## Cross-Sprint UX Checklist

- [ ] Use large, clear controls.
- [ ] Avoid distracting UI during active rides.
- [ ] Make recommendations explainable.
- [ ] Keep permission requests honest and specific.
- [ ] Make settings easy to find.
- [ ] Let riders pause Mama.
- [ ] Let riders correct wrong ride data.
- [ ] Keep the app fast on low-end Android phones.
- [ ] Design for sunlight, night, vibration, noise, and one-handed use.

## Cross-Sprint Compliance Checklist

- [ ] No Accessibility-based third-party app control.
- [ ] No hidden tapping.
- [ ] No automated accept/reject/cancel decisions.
- [ ] No collection from unrelated apps.
- [ ] No contact scraping.
- [ ] No private message scraping.
- [ ] No misleading platform partnership claims.
- [ ] Clear privacy policy and consent language.
- [ ] In-app deletion request path.
- [ ] Google Play Data Safety matches actual behavior.
