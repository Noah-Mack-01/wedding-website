# Requirements Document

## Introduction

This feature helps the site owner prepare wedding invitations by (1) giving Codex read-only access to the relevant Supabase user data and (2) matching invited users to the owner's iMessage contacts to find phone numbers where available. The workflow must keep credentials and personal contact data private, preserve the Supabase source data, and make uncertain matches visible for human review.

## Requirements

### Requirement 1: Read-only Supabase access for Codex
**User Story:** As the site owner, I want Codex to read the relevant Supabase user list, so that I can reconcile invitees without granting unnecessary access.

#### Acceptance Criteria
1. WHEN Supabase access is configured for this workflow THEN the setup SHALL use an approved Supabase MCP connection or equivalent supported integration.
2. IF a personal access token (PAT) is required THEN the setup guidance SHALL specify the minimum permissions and a secure credential storage method, and SHALL NOT place the token in project files or chat.
3. WHEN Codex reads invitee data THEN it SHALL access only the tables and fields needed for reconciliation.
4. WHEN invitee data is retrieved THEN the workflow SHALL NOT modify or delete Supabase records.

### Requirement 2: Access and extract iMessage contact phone numbers
**User Story:** As the site owner, I want to compare invitees with my iMessage contacts, so that I can collect phone numbers I already have.

#### Acceptance Criteria
1. WHEN contact data is provided to the workflow THEN it SHALL use only contact information the site owner has authorized it to access.
2. WHEN a contact matches an invitee THEN the workflow SHALL return the contact's available phone number and the evidence used to link the records.
3. IF no phone number is available for a matched contact THEN the workflow SHALL mark the phone number as unavailable.
4. IF the environment does not provide a supported way to read iMessage contacts THEN the workflow SHALL offer a user-controlled export or other local handoff method rather than claim it can access Messages directly.

### Requirement 3: Reconcile invitees and contacts
**User Story:** As the site owner, I want matches and uncertain cases clearly distinguished, so that I can review the results before using them for invitations.

#### Acceptance Criteria
1. WHEN invitees and contacts are compared THEN the workflow SHALL identify exact and likely matches using available names and other authorized identifiers.
2. IF multiple contacts could match an invitee or the match is uncertain THEN the workflow SHALL flag the case for manual review and SHALL NOT silently choose a phone number.
3. WHEN reconciliation results are produced THEN they SHALL preserve the original invitee identifiers and distinguish confirmed matches, uncertain matches, and unmatched invitees.
4. WHEN results are saved or exported THEN the workflow SHALL use a destination and format approved by the site owner and SHALL avoid exposing contact data to unrelated services.

### Requirement 4: Protect personal data
**User Story:** As the site owner, I want invitee and contact details handled carefully, so that private information is not unnecessarily retained or shared.

#### Acceptance Criteria
1. WHEN credentials or personal data are handled THEN the workflow SHALL limit access and retention to what is needed for reconciliation.
2. WHEN reconciliation is complete THEN the workflow SHALL not transmit phone numbers or contact details to third parties unless the site owner explicitly authorizes that destination.
3. IF the workflow cannot determine whether a requested access method is available or sufficiently restricted THEN it SHALL disclose that limitation before relying on it.
