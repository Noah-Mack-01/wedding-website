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

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data((message + "\n").utf8))
    exit(EXIT_FAILURE)
}

let store = CNContactStore()
let authorization = CNContactStore.authorizationStatus(for: .contacts)

if authorization == .notDetermined {
    let group = DispatchGroup()
    group.enter()
    var granted = false
    store.requestAccess(for: .contacts) { allowed, _ in
        granted = allowed
        group.leave()
    }
    group.wait()
    guard granted else {
        fail("Contacts access was not granted. Allow access in System Settings > Privacy & Security > Contacts, then rerun.")
    }
} else if authorization != .authorized {
    fail("Contacts access is unavailable. Allow access in System Settings > Privacy & Security > Contacts, then rerun.")
}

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
} catch {
    fail("Could not read Contacts: \(error.localizedDescription)")
}

let outputURL = URL(fileURLWithPath: "/private/tmp/apple-contacts.json")
do {
    let data = try JSONEncoder().encode(entries)
    try data.write(to: outputURL, options: .atomic)
    print("Exported \(entries.count) contacts to \(outputURL.path)")
} catch {
    fail("Could not write the contacts export: \(error.localizedDescription)")
}
