# Mama Rider App (Android)

Kotlin + Jetpack Compose. Onboarding/OTP, app lock, weekly re-verification, ride
logging, manual earnings, referral/share unlock, and offline sync.

## Open & run

1. Open `android/` in Android Studio (Giraffe+). Let it generate the Gradle wrapper
   jar if missing (`gradle wrapper`), or run from the CLI with a local Gradle 8.7.
2. Pick the `dev` flavor. The emulator reaches a local backend at `http://10.0.2.2:3000/v1`
   (see `BuildConfig.API_BASE`).
3. Run on an API 26+ device/emulator.

## Architecture

| Concern            | Where |
|--------------------|-------|
| Entry / DI         | `MamaApplication`, `data/ServiceLocator` |
| Navigation / UI    | `ui/MamaNavHost`, `ui/screens/*`, `ui/RiderViewModel` |
| Networking         | `data/network/ApiClient`, `MamaApi` (Retrofit + Moshi) |
| Secure storage     | `data/local/SecureStore` (EncryptedSharedPreferences / Keystore) |
| Offline queue      | `data/local/EventQueue` (Room) |
| Background sync     | `sync/SyncWorker` (WorkManager, backoff, battery-aware) |
| App lock           | `security/AppLock` (BiometricPrompt + device credential) |
| Platform shortcuts | `platform/PlatformLauncher` (launch intents only) |

## Compliance guardrails (enforced)

- **No Accessibility service.** The app never controls/taps third-party apps.
  CI runs `scripts/manifest-audit.sh` to block any such declaration (ADR 0005).
- **NotificationListenerService is read-only and allowlisted.** It is gated behind
  `BuildConfig.FF_NOTIFICATION_PARSER`, requires explicit rider enablement in
  Android settings, ignores unrelated packages, and never controls third-party
  apps. Screenshot upload stays behind `FF_SCREENSHOT_UPLOAD` (default false).
- **Coarse location only**, requested at runtime after prominent disclosure; the app
  works in reduced mode if denied.
- **No contact scraping.** Referral sharing uses the OS sharesheet; recipients are
  never read or uploaded.
- Tokens/PII stored encrypted; OTPs/PINs never stored raw; release builds log no bodies.

## Screens (implemented)

| Route | Screen | Sprint / FRD |
|-------|--------|--------------|
| `onboarding` | Consent summary + mobile OTP | 2 · RA-001/002 |
| `email_otp` | Email OTP (tokens issued once both verified) | 2 · RA-003, AUTH-001 |
| `app_lock_setup` | PIN + biometric opt-in | 3 · RA-005 |
| `app_lock` | Launch unlock gate (BiometricPrompt + device credential) | 3 · RA-006, AUTH-002 |
| `weekly` | Weekly Wednesday reverification gate (mobile/email OTP) | 3 · RA-007 |
| `home` | Ride count, access status, platform launch, ride, share, settings | 4 · RA-008/009 |
| `share` | Native sharesheet unlock + 0/5→5/5 progress | 5 · RA-016, GR-002/003 |
| `settings` | Privacy/terms links, deletion request, logout (always reachable) | 2/8 · RA-021/022, ENT-006 |

Return-run flow: `app_lock` → `weekly` (passes through if not due) → `home`.
First-run flow: `onboarding` → `email_otp` → `app_lock_setup` → `home`.

## Production hardening notes

- Attach a SQLCipher `SupportFactory` (Keystore-derived passphrase) to the Room DB in
  `ServiceLocator` for at-rest encryption of the offline queue.
- The `app_lock` gate falls through when no biometric/credential is enrolled; wire a
  server-backed PIN entry screen (uses `POST /auth/app-lock/verify`) for that path.
- Add certificate pinning after MVP (TRD §14 Mobile).
