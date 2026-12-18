#!/bin/sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
APP="/private/tmp/WeddingContactsExporter.app"
CONTENTS="$APP/Contents"

mkdir -p "$CONTENTS/MacOS"
cp "$SCRIPT_DIR/Info.plist" "$CONTENTS/Info.plist"

swiftc \
  -framework AppKit \
  -framework Contacts \
  "$SCRIPT_DIR/ContactsExportApp.swift" \
  -o "$CONTENTS/MacOS/WeddingContactsExporter"

codesign --force --deep --sign - "$APP"
open -n "$APP"
