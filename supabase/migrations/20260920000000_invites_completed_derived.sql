-- `invites.completed` changes meaning: it used to mean "the RSVP form was
-- submitted once", and now means "every attendee on this invite has answered
-- the wedding question". Guests can submit partial responses, leaving some
-- attendees with a null `going`, and the app recomputes this flag from the
-- stored attendee rows on every submission (see submitRsvp in lib/rsvp.ts).
--
-- Rows written before this change can be marked completed while an attendee
-- is still null (the API never enforced the form's all-answered rule), so
-- realign them once. Cocktail and dietary answers deliberately don't count.

update invites i
set completed = not exists (
  select 1
  from attendees a
  where a.invite_id = i.id
    and a.going is null
);
