-- Keep RSVP search available after the deadline while allowing selected
-- attendees to update their answers through an explicit extension flag.
alter table attendees
  add column extended boolean not null default false;
