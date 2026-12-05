/**
 * Applicant filters (CANDIDATE_MATCHING_PLAN Phase 2), kept in the URL so a filtered view
 * can be shared with the team. Values are strings as they appear in the URL; blank = off.
 */
export interface ApplicantFilters {
  minMatch: string;
  allRequired: boolean;
  minYears: string;
  maxYears: string;
  location: string;
  maxNotice: string;
  inBudget: boolean;
}

export const EMPTY_FILTERS: ApplicantFilters = {
  minMatch: '',
  allRequired: false,
  minYears: '',
  maxYears: '',
  location: '',
  maxNotice: '',
  inBudget: false,
};

const KEYS = ['minMatch', 'allRequired', 'minYears', 'maxYears', 'location', 'maxNotice', 'inBudget'] as const;

export function filtersFromParams(params: URLSearchParams): ApplicantFilters {
  return {
    minMatch: params.get('minMatch') ?? '',
    allRequired: params.get('allRequired') === '1',
    minYears: params.get('minYears') ?? '',
    maxYears: params.get('maxYears') ?? '',
    location: params.get('location') ?? '',
    maxNotice: params.get('maxNotice') ?? '',
    inBudget: params.get('inBudget') === '1',
  };
}

/** Writes the filters into a copy of `params`, leaving other keys (tab, sort) alone. */
export function filtersToParams(filters: ApplicantFilters, params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const key of KEYS) next.delete(key);
  if (filters.minMatch) next.set('minMatch', filters.minMatch);
  if (filters.allRequired) next.set('allRequired', '1');
  if (filters.minYears.trim()) next.set('minYears', filters.minYears.trim());
  if (filters.maxYears.trim()) next.set('maxYears', filters.maxYears.trim());
  if (filters.location.trim()) next.set('location', filters.location.trim());
  if (filters.maxNotice) next.set('maxNotice', filters.maxNotice);
  if (filters.inBudget) next.set('inBudget', '1');
  return next;
}

export function activeFilterCount(f: ApplicantFilters): number {
  return [f.minMatch, f.allRequired, f.minYears.trim() || f.maxYears.trim(), f.location.trim(), f.maxNotice, f.inBudget].filter(Boolean).length;
}

/** Query parameters for GET /api/v1/jobs/{id}/applications. */
export function filtersToApi(f: ApplicantFilters): Record<string, string> {
  const out: Record<string, string> = {};
  if (f.minMatch) out.minMatch = f.minMatch;
  if (f.allRequired) out.allRequired = 'true';
  if (/^\d+$/.test(f.minYears.trim())) out.minYears = f.minYears.trim();
  if (/^\d+$/.test(f.maxYears.trim())) out.maxYears = f.maxYears.trim();
  if (f.location.trim()) out.location = f.location.trim();
  if (f.maxNotice) out.maxNotice = f.maxNotice;
  if (f.inBudget) out.inBudget = 'true';
  return out;
}
