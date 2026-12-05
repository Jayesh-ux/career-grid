/**
 * Helpers for turning form state into API payloads.
 *
 * HTML inputs always hold strings, while the Spring DTOs expect numbers, enums or
 * dates and reject empty strings (a blank `dateOfBirth` fails LocalDate parsing).
 */

/** "" / whitespace / NaN -> undefined, otherwise the parsed number. */
export const toNumber = (value: string | number | null | undefined): number | undefined => {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

/** Drops keys whose value is "", null or undefined so the API sees them as absent. */
export const compact = <T extends Record<string, unknown>>(payload: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(payload).filter(
      ([, value]) => value !== undefined && value !== null && !(typeof value === 'string' && !value.trim())
    )
  ) as Partial<T>;
