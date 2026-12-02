#!/usr/bin/env bash
# 在 Xcode 外生成 Hermes 离线包，避免编译阶段内存不足被杀掉。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=8192}"

PREBUILT_DIR="$ROOT/ios/prebuilt"
PACKAGER_OUT="$PREBUILT_DIR/main.packager.jsbundle"
HERMES_OUT="$PREBUILT_DIR/main.jsbundle"
HERMESC="$ROOT/ios/Pods/hermes-engine/destroot/bin/hermesc"

mkdir -p "$PREBUILT_DIR"

echo "==> Metro bundle (release, minified)"
npx react-native bundle \
  --platform ios \
  --dev false \
  --minify true \
  --entry-file index.js \
  --bundle-output "$PACKAGER_OUT" \
  --assets-dest "$PREBUILT_DIR/assets"

if [[ ! -f "$HERMESC" ]]; then
  echo "error: hermesc not found. Run pod install in ios/ first." >&2
  exit 1
fi

echo "==> Hermes bytecode (compiler -Og)"
TMP_HBC="$(mktemp /tmp/lx-hermes-XXXXXX.hbc)"
hermesc_ok=0
for attempt in 1 2 3; do
  echo "hermesc attempt $attempt"
  if "$HERMESC" -emit-binary -max-diagnostic-width=80 -Og -out "$TMP_HBC" "$PACKAGER_OUT"; then
    hermesc_ok=1
    break
  fi
  sleep 3
done
if [[ "$hermesc_ok" -ne 1 ]]; then
  echo "error: hermesc failed after retries (often macOS OOM). Close Xcode/Metro and run again." >&2
  rm -f "$TMP_HBC"
  exit 1
fi
mv "$TMP_HBC" "$HERMES_OUT"

ls -lh "$HERMES_OUT"
echo "Done. Release Xcode build will copy ios/prebuilt/main.jsbundle automatically."