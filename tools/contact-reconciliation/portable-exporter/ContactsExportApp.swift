import AppKit
import Contacts
import Foundation

struct PhoneEntry: Encodable {
    let label: String?
    let number: String
}

struct ContactEntry: Encodable {
    let identifier: String
    let name: String
    let givenName: String
    let middleName: String
    let familyName: String
    let nickname: String
    let organizationName: String
    let phones: [PhoneEntry]
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    private let store = CNContactStore()

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.activate(ignoringOtherApps: true)
        store.requestAccess(for: .contacts) { [weak self] granted, error in
            DispatchQueue.main.async {
                guard let self else { return }
                guard granted else {
                    let alert = NSAlert()
                    alert.messageText = "Contacts Access Not Granted"
                    alert.informativeText = error?.localizedDescription
                        ?? "Allow Contacts Exporter in System Settings > Privacy & Security > Contacts, then run it again."
                    alert.addButton(withTitle: "Open Settings")
                    alert.addButton(withTitle: "Close")
                    if alert.runModal() == .alertFirstButtonReturn,
                       let url = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Contacts") {
                        NSWorkspace.shared.open(url)
                    }
                    NSApp.terminate(nil)
                    return
                }
                self.exportContacts()
            }
        }
    }

    private func exportContacts() {
        let keys: [CNKeyDescriptor] = [
            CNContactIdentifierKey as CNKeyDescriptor,
            CNContactGivenNameKey as CNKeyDescriptor,
            CNContactMiddleNameKey as CNKeyDescriptor,
            CNContactFamilyNameKey as CNKeyDescriptor,
            CNContactNicknameKey as CNKeyDescriptor,
            CNContactOrganizationNameKey as CNKeyDescriptor,
            CNContactPhoneNumbersKey as CNKeyDescriptor
        ]

        let request = CNContactFetchRequest(keysToFetch: keys)
        var entries: [ContactEntry] = []

        do {
            try store.enumerateContacts(with: request) { contact, _ in
                let parts = [
                    contact.givenName,
                    contact.middleName,
                    contact.familyName
                ].filter { !$0.isEmpty }
                let displayName = parts.joined(separator: " ")
                let name = displayName.isEmpty ? contact.organizationName : displayName
                let phones = contact.phoneNumbers.map { item in
                    PhoneEntry(
                        label: item.label.map { CNLabeledValue<NSString>.localizedString(forLabel: $0) },
                        number: item.value.stringValue
                    )
                }
                entries.append(ContactEntry(
                    identifier: contact.identifier,
                    name: name,
                    givenName: contact.givenName,
                    middleName: contact.middleName,
                    familyName: contact.familyName,
                    nickname: contact.nickname,
                    organizationName: contact.organizationName,
                    phones: phones
                ))
            }

            let desktop = FileManager.default.urls(for: .desktopDirectory, in: .userDomainMask).first
                ?? FileManager.default.homeDirectoryForCurrentUser
            let outputURL = desktop.appendingPathComponent("contacts-export.json")
            let data = try JSONEncoder().encode(entries)
            try data.write(to: outputURL, options: .atomic)

            let alert = NSAlert()
            alert.messageText = "Contacts Exported"
            alert.informativeText = "Exported \(entries.count) contacts to \(outputURL.path)."
            alert.addButton(withTitle: "OK")
            alert.runModal()
            NSApp.terminate(nil)
        } catch {
            let alert = NSAlert()
            alert.messageText = "Export Failed"
            alert.informativeText = error.localizedDescription
            alert.addButton(withTitle: "OK")
            alert.runModal()
            NSApp.terminate(nil)
        }
    }
}

let application = NSApplication.shared
application.setActivationPolicy(.regular)
let delegate = AppDelegate()
application.delegate = delegate
application.run()
