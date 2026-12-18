// Shared type definitions for localized data

export interface WeddingDetails {
  coupleName: string;
  tagline?: string;
  date: string;
  time?: string;
  venue: {
    name: string;
    address: string;
    city: string;
    state: string;
  };
  heroImageUrl?: string;
}

export interface ScheduleEvent {
  id: string;
  name: string;
  date: string;
  time: string;
  endTime?: string;
  location?: string;
  description?: string;
}

export interface FAQEntry {
  id: string;
  question: string;
  answer: string;
}

export type SocialPlatform = 'instagram' | 'facebook' | 'twitter' | 'linkedin';

export interface SocialLink {
  platform: SocialPlatform;
  url: string;
}

export type BridalPartyRole =
  | 'Bride'
  | 'Groom'
  | 'Maid of Honor'
  | 'Best Man'
  | 'Bridesmaid'
  | 'Groomsman'
  | 'Flower Girl'
  | 'Ring Bearer'
  // Spanish roles
  | 'Novia'
  | 'Novio'
  | 'Dama de Honor'
  | 'Padrino de Honor'
  | 'Padrino'
  | 'Dama'
  | 'Padrino de Boda'
  | 'Nina de las Flores'
  | 'Paje de Anillos';

export interface BridalPartyMember {
  id: string;
  name: string;
  role: BridalPartyRole;
  imageUrl: string;
  socialLinks?: SocialLink[];
}

export interface MapConfig {
  embedUrl: string;
  fallbackUrl: string;
}

export interface Airport {
  id: string;
  name: string;
  code: string;
  distance: string;
  driveTime: string;
  rideshareEstimate?: string;
  shuttleInfo?: string;
  routeMapEmbedUrl: string;
}

export interface SocialPost {
  id: string;
  platform: 'instagram' | 'tiktok';
  embedHtml: string;
  fallbackUrl: string;
  title?: string;
}

export interface CeremonyLocation {
  name: string;
  description: string;
  images?: string[];
  website?: string;
  date?: string;
  time?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  phone?: string;
  map?: MapConfig;
}

export interface WelcomeEvent {
  name: string;
  date: string;
  time: string;
  hostedBy?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  description?: string;
  phone?: string;
  website?: string;
  map?: MapConfig;
}

export interface VenueData {
  welcomeEvent?: WelcomeEvent;
  ceremonyLocation: CeremonyLocation;
  receptionLocation: CeremonyLocation;
  airports: Airport[];
  socialPosts: SocialPost[];
}

export interface Hotel {
  id: string;
  name: string;
  address: string;
  phone?: string;
  website?: string;
  logoUrl?: string;
  brandColor?: string;
}

export interface TransportationInfo {
  shuttleNote: string;
  rentalCarNote: string;
  rentalCarWebsite?: string;
  taxiAirportRate: string;
  taxiVenueRate: string;
  taxiNegotiationTip: string;
  taxiConciergeTip: string;
  rideshareWarning: string;
}

export interface GalleryPhoto {
  id: string;
  src: string;
  alt: string;
  width: number;
  height: number;
}

// Things to do types
export type Destination = 'xcaret' | 'nightlife' | 'beach' | 'ruins' | 'cenotes';

export interface Activity {
  id: string;
  name: string;
  description: string;
  destination: Destination;
  address?: string;
  website?: string;
  badge?: 'includedWithStay' | 'mustReserve';
  travelTime?: string;
  note?: string;
}

export interface DestinationInfo {
  id: Destination;
  title: string;
  subtitle?: string;
  travelInfo?: string;
}

// RSVP types (Supabase data layer)
export interface Invite {
  id: string;
  completed: boolean;
  last_updated: string;
}

export interface Attendee {
  id: string;
  invite_id: string;
  name: string;
  /** Accent- and case-folded form of `name`; a generated column, read-only. */
  normalized_name: string;
  email: string | null;
  extended: boolean;
  going: boolean | null;
  attending_cocktail: boolean | null;
  /** Free-text dietary note; only captured for attending guests. */
  dietary_restrictions: string | null;
}

/** Max length of the free-text dietary restrictions note (client + server). */
export const DIETARY_RESTRICTIONS_MAX_LENGTH = 500;

/** A single attendee's answers submitted from the RSVP form. */
export interface AttendeeResponse {
  id: string;
  going: boolean | null;
  attending_cocktail: boolean | null;
  dietary_restrictions: string | null;
}

/**
 * A guest's answer as held by the RSVP form. `''` means no answer: either
 * nothing picked this session or a stored `null`. It persists as `null`.
 */
export type RsvpChoice = 'yes' | 'no' | '';

/**
 * Outcome of a submission: whether every attendee on the invite has now
 * answered the wedding question, and the names of those who have not.
 */
export interface RsvpSubmitResult {
  completed: boolean;
  pending: string[];
}

/** Who made an RSVP request, as seen by the API route. */
export interface RequestMeta {
  ip: string | null;
  userAgent: string | null;
}

/** Attendee fields recorded in the audit log. */
export type AuditedField = 'going' | 'attending_cocktail' | 'dietary_restrictions';

/** Insert shape for `attendee_audit_log` (snake_case to match the table). */
export interface AttendeeAuditInsert {
  submission_id: string;
  source: 'rsvp_api';
  attendee_id: string;
  invite_id: string;
  changed_fields: AuditedField[];
  prev_going: boolean | null;
  prev_attending_cocktail: boolean | null;
  prev_dietary_restrictions: string | null;
  new_going: boolean | null;
  new_attending_cocktail: boolean | null;
  new_dietary_restrictions: string | null;
  ip: string | null;
  user_agent: string | null;
}

/** A lightweight search result: one invite plus the names on it. */
export interface InviteMatch {
  id: string;
  names: string[];
}
