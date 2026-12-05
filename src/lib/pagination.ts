/**
 * One place that understands every list shape the backend can return.
 *
 * The services are not uniform: some endpoints return a Spring `Page`
 * (`content` + `totalElements`), some return a bare array, and HAL-style
 * `_embedded` payloads have appeared in generated types. Pages used to call
 * `.filter()` / `.map()` straight on whatever came back, which crashed at
 * runtime whenever the value was a page object rather than an array.
 */

/** Spring Data's serialized `Page<T>`. */
export interface PaginatedResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first?: boolean;
  last?: boolean;
  empty?: boolean;
}

/** A list response in any of the shapes the backend might produce. */
export type ListLike<T> = T[] | PaginatedResponse<T> | { _embedded?: Record<string, T[]> } | null | undefined;

/** Always hands back an array, whatever shape arrived. */
export function toArray<T>(data: ListLike<T>): T[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;

  const page = data as PaginatedResponse<T>;
  if (Array.isArray(page.content)) return page.content;

  // HAL: { _embedded: { companies: [...] } } — take the first collection present.
  const embedded = (data as { _embedded?: Record<string, T[]> })._embedded;
  if (embedded) {
    const firstCollection = Object.values(embedded).find(Array.isArray);
    if (firstCollection) return firstCollection as T[];
  }

  return [];
}

export interface PageMeta {
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

/** Page metadata, falling back to a single full page for bare arrays. */
export function toPageMeta<T>(data: ListLike<T>, fallbackSize = 10): PageMeta {
  const items = toArray(data);

  if (data && !Array.isArray(data)) {
    const page = data as PaginatedResponse<T>;
    if (typeof page.totalElements === 'number') {
      return {
        totalElements: page.totalElements,
        totalPages: page.totalPages ?? 1,
        size: page.size ?? fallbackSize,
        number: page.number ?? 0,
      };
    }

    const hal = (data as { page?: PageMeta }).page;
    if (hal) return hal;
  }

  return {
    totalElements: items.length,
    totalPages: 1,
    size: items.length || fallbackSize,
    number: 0,
  };
}
