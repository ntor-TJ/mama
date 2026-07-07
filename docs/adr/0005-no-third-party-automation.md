# ADR 0005: No Third-Party App Automation

Status: Accepted · Date: 2026-07-07

## Context

App-store rejection and legal risk are top risks (TRD §23). The product must never
control Uber/Ola/Rapido.

## Decision

The codebase MUST NOT contain any path that:
- auto-accepts, auto-rejects, auto-cancels, or taps third-party app UI;
- uses Android Accessibility APIs to drive other apps;
- overlays deceptive UI on other apps.

Platform "shortcuts" are **launch intents only** (open the installed app). Notification
capture, when enabled, is **read-only, allowlisted by package, minimized, and off by default**.

## Enforcement

- No `AccessibilityService` in the Android manifest.
- Code review blocks any PR introducing automation of third-party apps (see
  `docs/CODE_REVIEW_STANDARDS.md`).
- CI manifest audit checks the notification-listener permission stays gated behind the
  `notification_parser_enabled` flag (default false).
