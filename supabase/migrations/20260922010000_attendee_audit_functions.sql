-- History and restore functions over attendee_audit_log, run by the site
-- owner from the Supabase SQL editor:
--
--   select * from audit_invite_history('ABC123');
--   select * from audit_attendee_history('<attendee uuid>');
--   select * from audit_restore_to('2026-10-01 18:00-04');   -- undo everything after this time
--   select * from audit_restore_submission('<submission uuid>'); -- undo one submission
--
-- Restores can only undo changes the RSVP API logged; anything changed
-- directly in the database was never recorded and cannot be wound back.
--
-- Every restore is itself logged (source = 'restore', one fresh
-- submission_id per restore), so a restore can be undone with
-- audit_restore_submission. Each restore runs as a single function call and
-- therefore a single transaction: it applies fully or not at all.
--
-- Supabase exposes functions in `public` as PostgREST RPCs by default, so
-- execute is revoked from the API roles and granted only to service_role.
-- The SQL editor runs as the owner and is unaffected.

-- History ---------------------------------------------------------------

create or replace function audit_attendee_history(p_attendee_id uuid)
  returns setof attendee_audit_log
  language sql
  stable
  set search_path = public
as $$
  select * from attendee_audit_log where attendee_id = p_attendee_id order by id;
$$;

create or replace function audit_invite_history(p_invite_id text)
  returns setof attendee_audit_log
  language sql
  stable
  set search_path = public
as $$
  select * from attendee_audit_log where invite_id = p_invite_id order by id;
$$;

-- Shared restore helper -------------------------------------------------
--
-- Takes a JSON array of {attendee_id, going, attending_cocktail,
-- dietary_restrictions} targets and applies them. Attendees that no longer
-- exist, or already match their target, are skipped and reported with
-- restored = false. Every invite touched has `completed` recomputed with the
-- same rule the app uses (every attendee has a non-null `going`).

create or replace function _audit_apply_restore(p_targets jsonb)
  returns table (attendee_id uuid, name text, restored boolean)
  language plpgsql
  set search_path = public
as $$
#variable_conflict use_column
declare
  v_submission uuid := gen_random_uuid();
  v_target     record;
  v_current    attendees%rowtype;
  v_changed    text[];
  v_invites    text[] := '{}';
begin
  for v_target in
    select *
    from jsonb_to_recordset(p_targets) as t(
      attendee_id          uuid,
      going                boolean,
      attending_cocktail   boolean,
      dietary_restrictions text
    )
  loop
    select * into v_current from attendees a where a.id = v_target.attendee_id for update;

    if not found then
      attendee_id := v_target.attendee_id;
      name := null;
      restored := false;
      return next;
      continue;
    end if;

    v_changed := array_remove(array[
      case when v_current.going is distinct from v_target.going
        then 'going' end,
      case when v_current.attending_cocktail is distinct from v_target.attending_cocktail
        then 'attending_cocktail' end,
      case when v_current.dietary_restrictions is distinct from v_target.dietary_restrictions
        then 'dietary_restrictions' end
    ]::text[], null);

    if cardinality(v_changed) = 0 then
      attendee_id := v_current.id;
      name := v_current.name;
      restored := false;
      return next;
      continue;
    end if;

    update attendees a
    set going                = v_target.going,
        attending_cocktail   = v_target.attending_cocktail,
        dietary_restrictions = v_target.dietary_restrictions
    where a.id = v_current.id;

    insert into attendee_audit_log (
      submission_id, source, attendee_id, invite_id, changed_fields,
      prev_going, prev_attending_cocktail, prev_dietary_restrictions,
      new_going, new_attending_cocktail, new_dietary_restrictions
    ) values (
      v_submission, 'restore', v_current.id, v_current.invite_id, v_changed,
      v_current.going, v_current.attending_cocktail, v_current.dietary_restrictions,
      v_target.going, v_target.attending_cocktail, v_target.dietary_restrictions
    );

    v_invites := array_append(v_invites, v_current.invite_id);

    attendee_id := v_current.id;
    name := v_current.name;
    restored := true;
    return next;
  end loop;

  update invites i
  set completed = not exists (
        select 1 from attendees a where a.invite_id = i.id and a.going is null
      ),
      last_updated = now()
  where i.id = any (v_invites);
end
$$;

-- Restore entry points ----------------------------------------------------

-- Wind every attendee back to how they were at p_at: for each attendee with
-- entries after that time, the earliest such entry's "previous" values are
-- exactly their state at p_at.
create or replace function audit_restore_to(p_at timestamptz)
  returns table (attendee_id uuid, name text, restored boolean)
  language sql
  set search_path = public
as $$
  select *
  from _audit_apply_restore(coalesce((
    select jsonb_agg(jsonb_build_object(
             'attendee_id',          e.attendee_id,
             'going',                e.prev_going,
             'attending_cocktail',   e.prev_attending_cocktail,
             'dietary_restrictions', e.prev_dietary_restrictions
           ) order by e.id)
    from (
      select distinct on (l.attendee_id) l.*
      from attendee_audit_log l
      where l.created_at > p_at
      order by l.attendee_id, l.id
    ) e
  ), '[]'::jsonb));
$$;

-- Undo one submission (or one restore) by putting its attendees back to the
-- values they had just before it. If an attendee was changed again after
-- that submission, restoring overwrites the later change too -- a NOTICE
-- names each one so it is visible in the SQL editor.
create or replace function audit_restore_submission(p_submission_id uuid)
  returns table (attendee_id uuid, name text, restored boolean)
  language plpgsql
  set search_path = public
as $$
#variable_conflict use_column
declare
  v_later record;
begin
  if not exists (select 1 from attendee_audit_log l where l.submission_id = p_submission_id) then
    raise exception 'No audit entries for submission %', p_submission_id;
  end if;

  for v_later in
    select distinct later.attendee_id
    from attendee_audit_log l
    join attendee_audit_log later
      on later.attendee_id = l.attendee_id and later.id > l.id
    where l.submission_id = p_submission_id
      and later.submission_id <> p_submission_id
  loop
    raise notice 'Attendee % was changed again after submission %; restoring overwrites that later change',
      v_later.attendee_id, p_submission_id;
  end loop;

  return query
  select *
  from _audit_apply_restore((
    select jsonb_agg(jsonb_build_object(
             'attendee_id',          l.attendee_id,
             'going',                l.prev_going,
             'attending_cocktail',   l.prev_attending_cocktail,
             'dietary_restrictions', l.prev_dietary_restrictions
           ) order by l.id)
    from attendee_audit_log l
    where l.submission_id = p_submission_id
  ));
end
$$;

-- Access ------------------------------------------------------------------

revoke execute on function audit_attendee_history(uuid)      from public, anon, authenticated;
revoke execute on function audit_invite_history(text)        from public, anon, authenticated;
revoke execute on function _audit_apply_restore(jsonb)       from public, anon, authenticated;
revoke execute on function audit_restore_to(timestamptz)     from public, anon, authenticated;
revoke execute on function audit_restore_submission(uuid)    from public, anon, authenticated;

grant execute on function audit_attendee_history(uuid)       to service_role;
grant execute on function audit_invite_history(text)         to service_role;
grant execute on function _audit_apply_restore(jsonb)        to service_role;
grant execute on function audit_restore_to(timestamptz)      to service_role;
grant execute on function audit_restore_submission(uuid)     to service_role;
