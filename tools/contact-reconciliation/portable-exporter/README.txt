CONTACTS EXPORTER FOR MACOS

This small app reads Apple Contacts only after the Mac user approves the
macOS Contacts permission prompt. It writes contacts-export.json to that
user's Desktop. The export stays on that Mac unless the user chooses to share it.

Run it:
1. Unzip this folder.
2. Open Terminal and change to the unzipped portable-exporter folder.
3. Run: sh "Run Contacts Exporter.command"
4. Approve Contacts Exporter in the macOS permission prompt.
5. Find contacts-export.json on the Desktop.

The script builds and signs a local app bundle using the Mac's Swift compiler.
Xcode Command Line Tools are required. If they are missing, run:
  xcode-select --install

The JSON includes contact identifier, display/name fields, and phone labels
and numbers. It does not upload or transmit the file.
