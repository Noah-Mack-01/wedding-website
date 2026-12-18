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
                    self.showMessage(
                        title: "Contacts Access Not Granted",
                        message: error?.localizedDescription
                            ?? "Allow Wedding Contacts Exporter in System Settings > Privacy & Security > Contacts, then run it again."
                    )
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

            let outputURL = URL(fileURLWithPath: "/private/tmp/apple-contacts.json")
            let data = try JSONEncoder().encode(entries)
            try data.write(to: outputURL, options: .atomic)
            showMessage(
                title: "Contacts Exported",
                message: "Exported \(entries.count) contacts to \(outputURL.path)."
            )
        } catch {
            showMessage(title: "Export Failed", message: error.localizedDescription)
        }
    }

    private func showMessage(title: String, message: String) {
        let alert = NSAlert()
        alert.messageText = title
        alert.informativeText = message
        alert.addButton(withTitle: "OK")
        alert.runModal()
        NSApp.terminate(nil)
    }
}

let application = NSApplication.shared
application.setActivationPolicy(.regular)
let delegate = AppDelegate()
application.delegate = delegate
application.run()
