import 'server-only';
import { getSupabase } from './supabase';
import type {
  Attendee,
  AttendeeAuditInsert,
  AttendeeResponse,
  AuditedField,
  Invite,
  InviteMatch,
  RequestMeta,
  RsvpSubmitResult,
} from '@/data/types';

// Invite ids are the pre-generated text codes (see the invites table). Accept
// a permissive but bounded shape so a malformed URL param is rejected before
// it reaches the database, without assuming a specific code scheme.
const INVITE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

function isValidInviteId(value: string): boolean {
  return INVITE_ID_RE.test(value.trim());
}

/** Escape ILIKE wildcard/escape characters so user input is matched literally. */
function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/**
 * Mirror the SQL `attendees.normalized_name` generated column: strip
 * diacritics, lowercase, trim, and collapse internal whitespace runs. The
 * search term must be normalized the same way to match stored values.
 */
function normalizeName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export interface InviteWithAttendees {
  invite: Invite;
  attendees: Attendee[];
}

/**
 * Look up an invitation and its attendees by id.
 * Returns null when the id is malformed or matches no invite (caller
 * renders the not-found state).
 */
export async function getInviteById(rawId: string): Promise<InviteWithAttendees | null> {
  const id = rawId.trim();
  if (!isValidInviteId(id)) return null;

  const supabase = getSupabase();
  const { data: invite, error: inviteError } = await supabase
    .from('invites')
    .select('id, completed, last_updated')
    .eq('id', id)
    .maybeSingle();

  if (inviteError) throw inviteError;
  if (!invite) return null;

  const { data: attendees, error: attendeesError } = await supabase
    .from('attendees')
    .select(
      'id, invite_id, name, normalized_name, email, extended, going, attending_cocktail, dietary_restrictions',
    )
    .eq('invite_id', id)
    .order('name', { ascending: true });

  if (attendeesError) throw attendeesError;

  return { invite: invite as Invite, attendees: (attendees ?? []) as Attendee[] };
}

/**
 * Fuzzy-search invites by attendee name or email. Returns a lightweight
 * summary per matched invite (id + attendee names) — full RSVP state is
 * only fetched later, via getInviteById, once the guest picks one.
 *
 * Intentionally avoids `.or()`: building a raw PostgREST filter string from
 * user input would let characters like `,` or `)` inject extra filter
 * clauses. Two independently-parameterized `.ilike()` calls avoid that.
 *
 * Name matching goes against `normalized_name` (accent/case-folded) with a
 * likewise-normalized term; email stays a plain case-insensitive `.ilike()`.
 */
export async function searchInvites(rawQuery: string): Promise<InviteMatch[]> {
  const term = rawQuery.trim();
  if (!term) return [];

  const emailPattern = `%${escapeLikePattern(term)}%`;
  const namePattern = `%${escapeLikePattern(normalizeName(term))}%`;
  const supabase = getSupabase();

  const [nameResult, emailResult] = await Promise.all([
    supabase.from('attendees').select('invite_id').ilike('normalized_name', namePattern),
    supabase.from('attendees').select('invite_id').ilike('email', emailPattern),
  ]);

  if (nameResult.error) throw nameResult.error;
  if (emailResult.error) throw emailResult.error;

  const matchedInviteIds = new Set<string>();
  for (const row of [...(nameResult.data ?? []), ...(emailResult.data ?? [])]) {
    matchedInviteIds.add(row.invite_id as string);
  }
  if (matchedInviteIds.size === 0) return [];

  // Pull every attendee on each matched invite, not just the ones that
  // matched directly, so a search for "Jane" surfaces "John & Jane".
  const { data: attendees, error: attendeesError } = await supabase
    .from('attendees')
    .select('invite_id, name')
    .in('invite_id', Array.from(matchedInviteIds))
    .order('name', { ascending: true });

  if (attendeesError) throw attendeesError;

  const grouped = new Map<string, string[]>();
  for (const a of attendees ?? []) {
    const key = a.invite_id as string;
    const list = grouped.get(key) ?? [];
    list.push(a.name as string);
    grouped.set(key, list);
  }

  return Array.from(grouped.entries()).map(([id, names]) => ({ id, names }));
}

/**
 * Derive whether an invitation is fully answered from its stored attendee
 * rows. Only the wedding-attendance answer counts: an attending guest who is
 * still undecided about the cocktail hour does not hold the invite open.
 */
export function deriveCompleteness(
  rows: { name: string; going: boolean | null }[],
): RsvpSubmitResult {
  const pending = rows
    .filter((r) => r.going === null)
    .map((r) => r.name)
    .sort((a, b) => a.localeCompare(b));

  return { completed: pending.length === 0, pending };
}

const AUDITED_FIELDS: readonly AuditedField[] = [
  'going',
  'attending_cocktail',
  'dietary_restrictions',
];

type StoredAnswers = Pick<Attendee, 'id' | AuditedField>;

/**
 * Diff submitted responses against the stored attendee rows and return one
 * audit entry per attendee whose answers actually changed. Responses for ids
 * not on this invite are dropped -- the invite-scoped update would match zero
 * rows for them anyway.
 */
export function buildAuditEntries(
  previous: StoredAnswers[],
  responses: AttendeeResponse[],
  ctx: { inviteId: string; submissionId: string; meta: RequestMeta },
): AttendeeAuditInsert[] {
  const stored = new Map(previous.map((p) => [p.id, p]));
  const entries: AttendeeAuditInsert[] = [];

  for (const r of responses) {
    const prev = stored.get(r.id);
    if (!prev) continue;

    const changed = AUDITED_FIELDS.filter((f) => prev[f] !== r[f]);
    if (changed.length === 0) continue;

    entries.push({
      submission_id: ctx.submissionId,
      source: 'rsvp_api',
      attendee_id: r.id,
      invite_id: ctx.inviteId,
      changed_fields: changed,
      prev_going: prev.going,
      prev_attending_cocktail: prev.attending_cocktail,
      prev_dietary_restrictions: prev.dietary_restrictions,
      new_going: r.going,
      new_attending_cocktail: r.attending_cocktail,
      new_dietary_restrictions: r.dietary_restrictions,
      ip: ctx.meta.ip,
      user_agent: ctx.meta.userAgent,
    });
  }

  return entries;
}

/**
 * Persist RSVP responses for an invitation, which may be partial: an attendee
 * whose answers are null is simply still undecided.
 *
 * Every write is scoped by BOTH the attendee id AND `invite_id = id`, so a
 * request can never modify rows belonging to a different invitation. Throws
 * if the id is invalid so the route handler can return a 404.
 *
 * Only attendees whose answers changed are written, and each change is
 * recorded in `attendee_audit_log` with the requester's IP and user agent.
 * The audit insert is a separate, best-effort query: if it fails the entries
 * are logged server-side and the guest's RSVP still succeeds.
 *
 * Returns whether the invitation is now fully answered, so the caller can
 * tell the guest what (if anything) is still outstanding.
 */
export async function submitRsvp(
  rawId: string,
  responses: AttendeeResponse[],
  meta: RequestMeta,
): Promise<RsvpSubmitResult> {
  const id = rawId.trim();
  if (!isValidInviteId(id)) throw new Error('Invalid invite id');

  const supabase = getSupabase();
  const { data: invite, error: inviteError } = await supabase
    .from('invites')
    .select('id')
    .eq('id', id)
    .maybeSingle();

  if (inviteError) throw inviteError;
  if (!invite) throw new Error('Invalid invite id');

  // Read the current answers before writing: they are the audit log's
  // "previous" values, and let unchanged attendees skip the write entirely.
  const { data: previousRows, error: previousError } = await supabase
    .from('attendees')
    .select('id, extended, going, attending_cocktail, dietary_restrictions')
    .eq('invite_id', id);

  if (previousError) throw previousError;

  const storedAnswers = (previousRows ?? []) as (StoredAnswers & { extended: boolean })[];
  const previousById = new Map(storedAnswers.map((row) => [row.id, row]));
  const changedLockedResponse = responses.some((response) => {
    const previous = previousById.get(response.id);
    return (
      previous &&
      !previous.extended &&
      AUDITED_FIELDS.some((field) => previous[field] !== response[field])
    );
  });
  if (changedLockedResponse) throw new Error('RSVP extension required');

  const entries = buildAuditEntries(storedAnswers, responses, {
    inviteId: id,
    submissionId: crypto.randomUUID(),
    meta,
  });

  const written: AttendeeAuditInsert[] = [];
  try {
    for (const e of entries) {
      const { error } = await supabase
        .from('attendees')
        .update({
          going: e.new_going,
          attending_cocktail: e.new_attending_cocktail,
          dietary_restrictions: e.new_dietary_restrictions,
        })
        .eq('id', e.attendee_id)
        .eq('invite_id', id); // scope: never touch another invite's rows

      if (error) throw error;
      written.push(e);
    }
  } finally {
    // Audit whatever landed, even if a later update failed and is about to
    // propagate -- those rows are changed either way.
    if (written.length > 0) {
      const { error: auditError } = await supabase.from('attendee_audit_log').insert(written);
      if (auditError) {
        console.error('[audit] insert failed', { error: auditError, entries: written });
      }
    }
  }

  // Completeness is read back from the database rather than inferred from the
  // request body: a payload can legitimately omit attendees, so only the
  // stored rows can say whether anyone is still undecided. This also lets a
  // resubmission that moves someone back to undecided reopen the invite.
  const { data: storedRows, error: storedError } = await supabase
    .from('attendees')
    .select('name, going')
    .eq('invite_id', id);

  if (storedError) throw storedError;

  const result = deriveCompleteness(
    (storedRows ?? []) as { name: string; going: boolean | null }[],
  );

  const { error: completeError } = await supabase
    .from('invites')
    .update({ completed: result.completed, last_updated: new Date().toISOString() })
    .eq('id', id);

  if (completeError) throw completeError;

  return result;
}
