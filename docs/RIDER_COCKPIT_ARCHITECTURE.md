# Mama Rider Cockpit Architecture

Date: 9 July 2026

## Product Definition

Mama is a multi-platform ride decision cockpit for riders who work across Ola,
Uber, Rapido, and future ride platforms. Mama helps riders open platforms,
notice ride offers, compare offers, choose one ride, and stay focused until the
ride is complete.

Mama is an independent rider tool. It is not an official partner app for Ola,
Uber, or Rapido unless a future written partnership is approved.

## Supported Launch Platforms

Initial allowlist:

| Platform | Android package | Notes |
|----------|-----------------|-------|
| Uber | `com.ubercab.driver` | Driver app package used for launch intent checks. |
| Ola | `com.olacabs.customer` | Placeholder package until regional driver package is confirmed. |
| Rapido | `com.rapido.passenger` | Placeholder package until regional captain package is confirmed. |

Package names are configuration, not business logic. They must be reviewed
before pilot because app package names can vary by country, rider role, and app
distribution channel.

## Android App Shape

Core mobile modules:

- Cockpit home screen.
- Platform launcher, using Android launch intents only.
- Manual ride state controls: ready, accepted, completed.
- Optional notification listener, disabled by default until a reviewed pilot.
- Offer parser and Mama Score, once notification access is enabled.
- Busy Shield, which suppresses Mama recommendations during an accepted ride.
- Ride history and earnings.
- Permission and privacy controls.

## Data Flow

```text
Rider opens Mama
  -> Cockpit displays platform launch panels
  -> Rider opens Ola/Uber/Rapido with launch intent
  -> Optional notification listener detects allowlisted ride-app notifications
  -> Local parser creates RideOffer with confidence score
  -> Mama Score ranks offers
  -> Rider manually marks an accepted ride
  -> Busy Shield focuses on the active platform
  -> Rider completes ride
  -> Ride session and earnings are saved locally and synced when available
```

## No-Automation Rule

Mama must not:

- Auto-accept ride offers.
- Auto-reject ride offers.
- Auto-cancel ride offers.
- Tap third-party app UI.
- Use Accessibility APIs to control another app.
- Use overlays to mislead riders or imitate third-party controls.

Busy Shield is guidance and focus management inside Mama only. It does not
control third-party apps.

## Runtime Modes

### Ready Mode

The rider is available. Mama shows Ola, Uber, and Rapido launch panels and, in
later sprints, active offer cards.

### Offer Mode

Mama has detected one or more likely ride offers. Mama shows comparable offer
cards, confidence labels, and a transparent recommendation.

### Accepted Ride Mode

The rider has marked one platform as accepted. Mama records the active platform,
keeps the active platform one tap away, and suppresses competing offer
recommendations.

### Completed Mode

The rider marks the ride complete. Mama saves the ride, prompts for earnings if
needed, and returns to Ready Mode.

## Backend Shape

The existing NestJS backend remains the system of record for account, consent,
entitlement, ride sessions, events, and analytics. Cockpit-specific additions
should be additive:

- `ride_offers`
- `ride_decisions`
- parser version metadata
- cockpit preference fields
- redacted notification-derived event records

All mobile writes that can be retried must use idempotency keys.

## Feature Flags

Default MVP flags:

| Flag | Default | Purpose |
|------|---------|---------|
| `FF_NOTIFICATION_PARSER` | `false` | Enables optional, allowlisted notification processing. |
| `FF_SCREENSHOT_UPLOAD` | `false` | Reserved for future reviewed pilots only. |
| `FF_VOICE_READOUT` | `false` | Future rider comfort feature. |

## Sprint 0 Open Follow-Ups

- Confirm production package names for Ola and Rapido rider apps.
- Confirm launch geography and supported languages.
- Decide whether coarse location is required for MVP scoring or deferred.
- Finalize privacy policy wording before any notification pilot.
