export enum GigCandidateStatusAPI {
  New = 'New',
  Reviewing = 'Reviewing',
  Approved = 'Approved',
  Rejected = 'Rejected',
}

export enum GigCandidateStatusFilter {
  New = 'new',
  Reviewing = 'reviewing',
  Approved = 'approved',
  Rejected = 'rejected',
}

export interface AdminGigCandidateUserFormOrigin {
  type: 'form';
}

export interface AdminGigCandidateUserAdminOrigin {
  type: 'admin';
}

export interface AdminGigCandidateUserMessengerOrigin {
  type: 'messenger';
  messenger: 'Telegram';
}

interface GigCandidateSourceUserWithProfileBase {
  type: 'user';
  displayName?: string;
  isCurrentlyAdmin: boolean;
  telegramUsername?: string;
}

interface GigCandidateSourceIdentifiedUserWithProfile
  extends GigCandidateSourceUserWithProfileBase {
  userId: string;
  origin: AdminGigCandidateUserFormOrigin | AdminGigCandidateUserAdminOrigin;
}

interface GigCandidateSourceMessengerUserWithProfile extends GigCandidateSourceUserWithProfileBase {
  userId?: string;
  origin: AdminGigCandidateUserMessengerOrigin;
}

export type GigCandidateSourceUserWithProfile =
  | GigCandidateSourceIdentifiedUserWithProfile
  | GigCandidateSourceMessengerUserWithProfile;

export interface GigCandidateProviderReference {
  name: string;
  externalEventId: string;
  externalVersionId?: string;
  sourceUrl: string;
  fetchedAt: string;
  providerUpdatedAt?: string;
}

export interface GigCandidateSourceProvider {
  type: 'provider';
  provider: GigCandidateProviderReference;
}

export type GigCandidateSourceForAdminView =
  | GigCandidateSourceUserWithProfile
  | GigCandidateSourceProvider;

export interface AdminGigCandidateGigDraftFields {
  venueIds?: string[];
  title?: string;
  date?: string;
  endDate?: string;
  ticketsUrl?: string;
  posterUrl?: string;
}

export interface AdminGigCandidateGigDraft extends AdminGigCandidateGigDraftFields {
  communityIds: string[];
}

export interface AdminGigCandidateLocality {
  id: string;
  countryIso: string;
  name: string;
  qualifier?: string;
}

export interface AdminGigCandidateVenue {
  id: string;
  name: string;
}

export interface AdminGigCandidateOriginalMessage {
  text?: string;
  imageUrl?: string;
  url: string;
}

export interface AdminGigCandidate {
  id: string;
  source: GigCandidateSourceForAdminView;
  locality?: AdminGigCandidateLocality;
  venues?: AdminGigCandidateVenue[];
  suggestedVenueNames?: string[];
  gigDraft: AdminGigCandidateGigDraft;
  status: GigCandidateStatusAPI;
  version: number;
  originalMessage?: AdminGigCandidateOriginalMessage;
  intakePostUrl?: string;
  intakePostDate?: number;
  moderationPostUrl?: string;
  moderationPostDate?: number;
  linkedGigPublicId?: string;
  approvedAt?: string;
  approvedByUserId?: string;
  rejectedAt?: string;
  rejectedByUserId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminGigCandidateLookupGigDraft {
  title: string;
  date: string;
  endDate?: string;
  ticketsUrl: string;
  posterUrl?: string;
}

export interface AdminGigCandidateLookupLocationHint {
  locality: string;
  country: string;
  venue: string;
}

export interface AdminGigCandidateLookupResult {
  gigDraft: AdminGigCandidateLookupGigDraft;
  locationHint: AdminGigCandidateLookupLocationHint;
  locationMatch: AdminGigCandidateLookupLocationMatch | null;
}

export interface AdminGigCandidateLookupLocationMatch {
  countryIso: string;
  localityId: string;
  venueId?: string;
}

export enum AdminGigCandidatesSortBy {
  CreatedAt = 'createdAt',
  EventDate = 'eventDate',
}

export enum AdminGigCandidatesSortOrder {
  Asc = 'asc',
  Desc = 'desc',
}

export const ADMIN_GIG_CANDIDATES_SORT_BY_VALUES = [
  AdminGigCandidatesSortBy.CreatedAt,
  AdminGigCandidatesSortBy.EventDate,
] as const;

export const ADMIN_GIG_CANDIDATES_SORT_ORDER_VALUES = [
  AdminGigCandidatesSortOrder.Asc,
  AdminGigCandidatesSortOrder.Desc,
] as const;

export const ADMIN_GIG_CANDIDATES_DEFAULT_SORT_BY = AdminGigCandidatesSortBy.CreatedAt;
export const ADMIN_GIG_CANDIDATES_DEFAULT_SORT_ORDER = AdminGigCandidatesSortOrder.Desc;

export const ADMIN_GIG_CANDIDATES_SORT_BY_LABELS: Record<AdminGigCandidatesSortBy, string> = {
  [AdminGigCandidatesSortBy.CreatedAt]: 'Created',
  [AdminGigCandidatesSortBy.EventDate]: 'Event date',
};

function isAdminGigCandidatesSortBy(value: string): value is AdminGigCandidatesSortBy {
  return ADMIN_GIG_CANDIDATES_SORT_BY_VALUES.some((sortBy) => sortBy === value);
}

function isAdminGigCandidatesSortOrder(value: string): value is AdminGigCandidatesSortOrder {
  return ADMIN_GIG_CANDIDATES_SORT_ORDER_VALUES.some((sortOrder) => sortOrder === value);
}

export function parseAdminGigCandidatesSortBy(value: string | null): AdminGigCandidatesSortBy {
  if (value && isAdminGigCandidatesSortBy(value)) {
    return value;
  }
  return ADMIN_GIG_CANDIDATES_DEFAULT_SORT_BY;
}

export function parseAdminGigCandidatesSortOrder(
  value: string | null,
): AdminGigCandidatesSortOrder {
  if (value && isAdminGigCandidatesSortOrder(value)) {
    return value;
  }
  return ADMIN_GIG_CANDIDATES_DEFAULT_SORT_ORDER;
}
