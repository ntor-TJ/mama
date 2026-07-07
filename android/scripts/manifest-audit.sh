#!/usr/bin/env bash
# Compliance gate (ADR 0005, Release Checklist). Fails CI if the Android manifest
# ever declares an Accessibility service or an ungated NotificationListenerService.
set -euo pipefail

MANIFEST="android/app/src/main/AndroidManifest.xml"
[ -f "$MANIFEST" ] || MANIFEST="app/src/main/AndroidManifest.xml"

fail=0

# Strip XML comments so explanatory notes ("we do NOT declare X") aren't flagged —
# we only care about real declarations.
STRIPPED="$(perl -0777 -pe 's/<!--.*?-->//gs' "$MANIFEST")"

if grep -qi "BIND_ACCESSIBILITY_SERVICE" <<< "$STRIPPED"; then
  echo "❌ Accessibility service permission found — forbidden (no third-party app automation)."
  fail=1
fi

if grep -qi "android.accessibilityservice" <<< "$STRIPPED"; then
  echo "❌ AccessibilityService declared — forbidden (ADR 0005)."
  fail=1
fi

if grep -qi "NotificationListenerService" <<< "$STRIPPED"; then
  echo "❌ NotificationListenerService declared in the base manifest. The optional parser must"
  echo "   be gated behind FF_NOTIFICATION_PARSER in a separate reviewed manifest, never default."
  fail=1
fi

if [ "$fail" -eq 0 ]; then
  echo "✅ Manifest audit passed: no third-party automation, no ungated notification listener."
fi
exit "$fail"
