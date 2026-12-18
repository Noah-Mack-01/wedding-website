# Requirements Document

## Introduction

A local macOS command-line tool will read a deterministic user-supplied comma-delimited CSV file path containing wedding attendees, convert each valid row into a typed TypeScript object, and send an individually addressed reminder through the Mac's Messages app. The reminder content will be supplied explicitly for each run. Apple does not provide a generally available public API for sending personal iMessages, so the local implementation will need to automate Messages and request the relevant macOS permissions. Sending must be reviewable before any message leaves the Mac.

## Requirements

### Requirement 1: Read and parse attendee CSV
**User Story:** As the wedding organizer, I want to provide a deterministic CSV file path, so that the sender can build a structured list of reminder recipients.

#### Acceptance Criteria
1. WHEN the user provides a CSV path THEN the system SHALL parse its comma-delimited header row and convert valid attendee rows into a TypeScript object array.
2. WHEN a row lacks a required recipient name or phone number THEN the system SHALL report that row as invalid and SHALL NOT attempt to send to it.
3. WHEN a phone number is supplied in a supported local or international format THEN the system SHALL normalize it to a consistent dialable format while preserving valid international numbers.
4. WHEN the CSV contains duplicate recipient numbers THEN the system SHALL identify the duplicates and SHALL NOT send duplicate reminders by default.
5. WHEN the input includes a `Going` field THEN the system SHALL preserve its value and SHALL require an explicit run option to filter by that field rather than guessing which attendees should receive reminders.

### Requirement 2: Supply and preview reminder content
**User Story:** As the wedding organizer, I want to provide the reminder content for each run and review the exact message and recipients, so that I can catch incorrect data before sending.

#### Acceptance Criteria
1. WHEN the user supplies reminder content as a command-line value or a content-file path THEN the system SHALL use that content for each selected recipient and SHALL support available attendee fields as template substitutions.
2. WHEN preview mode is selected THEN the system SHALL display the normalized recipient and final message for each valid row and SHALL NOT send any messages.
3. WHEN a template references a missing field THEN the system SHALL report the affected row and SHALL NOT silently insert an unintended value.
4. WHEN the user starts a live send THEN the system SHALL require an explicit confirmation after showing the recipient count and message preview.

### Requirement 3: Send through local Messages
**User Story:** As the wedding organizer, I want reminders sent individually from my Mac, so that recipients receive a direct text rather than a group message.

#### Acceptance Criteria
1. WHEN the user confirms a live send THEN the system SHALL submit one individual message per eligible recipient through the configured local Messages automation mechanism.
2. WHEN Messages is unavailable, signed out, or lacks macOS Automation permission THEN the system SHALL stop sending and explain the required local setup.
3. WHEN a send attempt fails THEN the system SHALL record the recipient and failure reason, continue only according to the configured safe-send policy, and SHALL NOT mark the message as delivered.
4. WHEN the operating system accepts an automation request THEN the system SHALL describe the result as submitted or accepted by Messages unless an actual delivery receipt is available.

### Requirement 4: Track progress and prevent accidental repeats
**User Story:** As the wedding organizer, I want a record of send attempts, so that I can see what happened and avoid unintentionally sending the same reminder twice.

#### Acceptance Criteria
1. WHEN a send run begins THEN the system SHALL write a local run report containing the recipient identifier, normalized number, attempt time, and outcome.
2. WHEN a recipient has a prior successful submission in the run history THEN the system SHALL skip that recipient on a subsequent run unless the user explicitly requests a resend.
3. WHEN the process is interrupted THEN the system SHALL preserve completed and pending outcomes so a later run can resume without resending completed recipients by default.

### Requirement 5: Local data handling
**User Story:** As the wedding organizer, I want attendee data to remain on my Mac, so that private contact details are not sent to an unrelated service.

#### Acceptance Criteria
1. WHEN the tool parses the CSV or records a run THEN the system SHALL store input-derived data and logs locally and SHALL NOT transmit them to a third-party service.
2. WHEN the user requests a dry run THEN the system SHALL avoid opening a conversation or sending data through Messages.

