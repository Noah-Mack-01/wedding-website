-- Append-only audit log of attendee changes made through the RSVP API.
--
-- The service layer (submitRsvp in lib/rsvp.ts) writes one row per attendee
-- whose answers actually changed, as a separate insert after the attendee
-- updates -- the two are deliberately not atomic, and an audit failure never
-- blocks a guest's RSVP. Changes made directly in the database (dashboard,
-- SQL editor, migrations) are out of scope and are NOT captured here.
--
-- Each row carries the audited fields' previous and new values, so the data
-- can be wound back with the audit_restore_* functions (see the next
-- migration). Rows are ordered by `id`, not `created_at`: every row in one
-- submission shares the insert's transaction timestamp.
--
-- No foreign keys to attendees/invites: an FK would either block deleting an
-- attendee or cascade-delete their history, and neither suits an audit trail.
--
-- RLS is enabled with no policies, so only the service-role key (used
-- server-side) can read or write. The triggers below reject UPDATE, DELETE
-- and TRUNCATE for every role. They guard against application bugs and
-- malformed API calls; the table owner can still drop them, so this is not a
-- defence against someone with full database access.

create table if not exists attendee_audit_log (
  id                        bigint generated always as identity primary key,
  submission_id             uuid        not null,
  source                    text        not null check (source in ('rsvp_api', 'restore')),
  attendee_id               uuid        not null,
  invite_id                 text        not null,
  changed_fields            text[]      not null,
  prev_going                boolean,
  prev_attending_cocktail   boolean,
  prev_dietary_restrictions text,
  new_going                 boolean,
  new_attending_cocktail    boolean,
  new_dietary_restrictions  text,
  -- text, not inet: never reject an audit row over a malformed header.
  ip                        text,
  user_agent                text,
  created_at                timestamptz not null default now()
);

create index if not exists attendee_audit_log_attendee_idx
  on attendee_audit_log (attendee_id, id);
create index if not exists attendee_audit_log_invite_idx
  on attendee_audit_log (invite_id, id);
create index if not exists attendee_audit_log_submission_idx
  on attendee_audit_log (submission_id);
create index if not exists attendee_audit_log_created_idx
  on attendee_audit_log (created_at);

alter table attendee_audit_log enable row level security;

create or replace function attendee_audit_log_reject_change()
  returns trigger
  language plpgsql
as $$
begin
  raise exception 'attendee_audit_log is append-only (% rejected)', tg_op;
end
$$;

create trigger attendee_audit_log_no_update_delete
  before update or delete on attendee_audit_log
  for each row execute function attendee_audit_log_reject_change();

create trigger attendee_audit_log_no_truncate
  before truncate on attendee_audit_log
  for each statement execute function attendee_audit_log_reject_change();
