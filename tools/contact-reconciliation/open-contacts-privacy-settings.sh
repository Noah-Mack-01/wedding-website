#!/bin/sh
# macOS does not support granting Contacts/TCC access from a shell script.
# This opens the privacy pane so the user can grant access explicitly.
open 'x-apple.systempreferences:com.apple.preference.security?Privacy_Contacts'
