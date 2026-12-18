#!/bin/sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
APP_ROOT="${TMPDIR:-/private/tmp}/ContactsExporter-${USER:-user}.app"
CONTENTS="$APP_ROOT/Contents"

if ! command -v xcrun >/dev/null 2>&1; then
  echo "Apple developer tools not found. Install Xcode Command Line Tools, then try again."
  echo "Run: xcode-select --install"
  read -r -p "Press Return to close. "
  exit 1
fi

if ! SWIFTC=$(xcrun --find swiftc 2>/dev/null); then
  echo "Could not find Apple's Swift compiler. Install or select Xcode Command Line Tools."
  echo "Run: xcode-select --install"
  read -r -p "Press Return to close. "
  exit 1
fi

if ! SDKROOT=$(xcrun --sdk macosx --show-sdk-path 2>/dev/null); then
  echo "Could not find the macOS SDK. Update or reinstall Xcode Command Line Tools."
  read -r -p "Press Return to close. "
  exit 1
fi

mkdir -p "$CONTENTS/MacOS"
cp "$SCRIPT_DIR/Info.plist" "$CONTENTS/Info.plist"
echo "Using Apple's compiler: $SWIFTC"
echo "Using macOS SDK: $SDKROOT"
"$SWIFTC" -sdk "$SDKROOT" -framework AppKit -framework Contacts \
  "$SCRIPT_DIR/ContactsExportApp.swift" \
  -o "$CONTENTS/MacOS/ContactsExporter"
codesign --force --deep --sign - "$APP_ROOT"
open -n "$APP_ROOT"
