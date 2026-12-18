import { NextResponse } from 'next/server';
import { submitRsvp } from '@/lib/rsvp';
import { getRequestMeta } from '@/lib/request-meta';
import { DIETARY_RESTRICTIONS_MAX_LENGTH, type AttendeeResponse } from '@/data/types';

interface RsvpRequestBody {
  inviteId?: unknown;
  responses?: unknown;
}

function parseResponses(input: unknown): AttendeeResponse[] | null {
  if (!Array.isArray(input)) return null;
  const result: AttendeeResponse[] = [];
  for (const item of input) {
    if (!item || typeof item !== 'object') return null;
    const r = item as Record<string, unknown>;
    if (typeof r.id !== 'string') return null;
    const going = r.going;
    const cocktail = r.attending_cocktail;
    const dietary = r.dietary_restrictions;
    if (going !== null && typeof going !== 'boolean') return null;
    if (cocktail !== null && typeof cocktail !== 'boolean') return null;
    if (dietary !== null && typeof dietary !== 'string') return null;
    if (typeof dietary === 'string' && dietary.length > DIETARY_RESTRICTIONS_MAX_LENGTH) {
      return null;
    }
    // Cocktail and dietary answers only mean anything for a guest who is
    // coming. Normalize here rather than trusting the client to have cleared
    // them: a declined or still-undecided guest stores null for both.
    const attending = going === true;
    result.push({
      id: r.id,
      going: going as boolean | null,
      attending_cocktail: attending ? (cocktail as boolean | null) : null,
      dietary_restrictions: attending ? ((dietary as string | null) ?? null) : null,
    });
  }
  return result;
}

export async function POST(request: Request) {
  let body: RsvpRequestBody;
  try {
    body = (await request.json()) as RsvpRequestBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Invalid JSON' },
      { status: 400 },
    );
  }

  if (typeof body.inviteId !== 'string' || !body.inviteId.trim()) {
    return NextResponse.json(
      { ok: false, error: 'Missing invite id' },
      { status: 400 },
    );
  }

  const responses = parseResponses(body.responses);
  if (!responses) {
    return NextResponse.json(
      { ok: false, error: 'Invalid responses' },
      { status: 400 },
    );
  }

  // An empty array is well-formed but would write nothing while still
  // recomputing the invite's completed flag, so reject it outright.
  if (responses.length === 0) {
    return NextResponse.json(
      { ok: false, error: 'No responses' },
      { status: 400 },
    );
  }

  try {
    const result = await submitRsvp(body.inviteId, responses, getRequestMeta(request));
    // `completed` / `pending` let the client pick the right confirmation
    // (fully answered vs. still waiting on someone) without a second request.
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Submission failed';
    const status = message === 'Invalid invite id' ? 404 : message === 'RSVP extension required' ? 403 : 500;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
