import type { RequestMeta } from '@/data/types';

/** Cap on the stored user agent; real ones are well under this. */
export const USER_AGENT_MAX_LENGTH = 512;

/**
 * Pull the requester's IP and user agent from an incoming request, for the
 * RSVP audit log. Cloudflare sets `CF-Connecting-IP`; `X-Forwarded-For` is
 * the fallback for local dev and other hosts. Missing headers become null
 * rather than throwing -- metadata must never block an RSVP.
 */
export function getRequestMeta(request: Request): RequestMeta {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  const forwardedIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const userAgent = request.headers.get('user-agent')?.slice(0, USER_AGENT_MAX_LENGTH);

  return {
    ip: cfIp || forwardedIp || null,
    userAgent: userAgent || null,
  };
}
