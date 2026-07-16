# Mama Rider Cockpit Privacy and Permissions

Date: 9 July 2026

## Permission Strategy

Mama should request permissions only when the rider reaches a feature that needs
them. The app must continue in reduced mode when optional permissions are
denied.

| Permission / Access | MVP status | Purpose | Reduced mode |
|---------------------|------------|---------|--------------|
| Internet | Required | Auth, sync, backend APIs. | Local ride logging can continue offline. |
| Network state | Required | Sync scheduling and offline handling. | Local queue retries later. |
| App package visibility | Required for allowlisted packages | Detect and launch Ola/Uber/Rapido. | Show manual install/help text if unknown. |
| Coarse location | Optional | Region-level preferences and future scoring. | Rider can use manual region/preference settings. |
| Post notifications | Optional | Mama reminders and ride-mode status. | No Mama notifications. |
| Notification access | Deferred/off by default | Read allowlisted ride-app notifications for offer cards. | Rider uses manual cockpit and ride logging. |
| Accessibility access | Not used | Not allowed for Mama's core use case. | Not applicable. |

## Notification Access Rules

Notification access may only be enabled after a separate reviewed pilot.

Rules:

- Read only allowlisted ride platform packages.
- Ignore all unrelated apps.
- Store the minimum fields needed for offer comparison.
- Prefer local parsing.
- Redact raw text before backend sync unless explicitly required.
- Keep raw notification retention short.
- Let riders disable access at any time.
- Explain the feature in plain language before sending riders to Android
  settings.

## Data Categories

MVP data categories:

- Rider account identifiers.
- Consent records.
- Platform launch events.
- Manual ride state events.
- Ride sessions.
- Manual earnings.
- Optional coarse region.
- Optional redacted notification-derived ride offers.

Mama must not collect:

- Contacts.
- Private messages.
- Social posts.
- Unrelated notification content.
- Precise trip paths unless separately scoped and consented.

## Retention Defaults

Recommended defaults before pilot:

- Raw notification text: local only, shortest practical retention, target 24
  hours or less after parsing.
- Parsed ride offers: retained with ride history if the rider accepts or saves
  the ride.
- Ignored/busy offer events: aggregate or delete after analytics window unless
  needed for rider-visible history.
- Account deletion requests: remove rider data according to the published
  deletion policy and legal retention requirements.

## Rider-Facing Consent Copy Draft

Notification access draft:

> Mama can read notifications from selected ride apps you choose, such as Ola,
> Uber, and Rapido, to show ride offer cards and compare them for you. Mama does
> not read your messages, contacts, or unrelated app notifications. You can turn
> this off anytime in Android settings.

No-official-partnership copy:

> Mama is an independent rider tool and is not affiliated with Ola, Uber, or
> Rapido.

## Review Checklist

- [ ] Permission request appears only when needed.
- [ ] In-app disclosure is shown before Android settings.
- [ ] Consent is explicit and stored with version/date.
- [ ] Feature works in reduced mode when permission is denied.
- [ ] Data Safety form matches actual collection.
- [ ] Privacy policy names every collected data category.
- [ ] No hidden automation or third-party app control exists.
