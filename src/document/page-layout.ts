import type { PageMargins } from '../core/types.js';

/** Page dimensions in points */
export type PageDimensions = { width: number; height: number };

/** Standard page sizes in points (1 point = 1/72 inch) */
export const PAGE_SIZES: Record<string, PageDimensions> = {
  A3: { width: 841.89, height: 1190.55 },
  A4: { width: 595.28, height: 841.89 },
  A5: { width: 419.53, height: 595.28 },
  B5: { width: 498.90, height: 708.66 },
  Letter: { width: 612, height: 792 },
  Legal: { width: 612, height: 1008 },
};

/** Default page margins in points */
export const DEFAULT_MARGINS: PageMargins = {
  top: 72,    // 1 inch
  right: 72,
  bottom: 72,
  left: 72,
};

/** Default page size */
export const DEFAULT_PAGE_SIZE = 'A4';

/**
 * Case-insensitive page size lookup.
 * Returns the canonical key if found, undefined otherwise.
 */
function findPageSizeKey(name: string): string | undefined {
  const lower = name.toLowerCase();
  for (const key of Object.keys(PAGE_SIZES)) {
    if (key.toLowerCase() === lower) return key;
  }
  return undefined;
}

/** Get page dimensions for a given size name */
export function getPageSize(name?: string): PageDimensions {
  const key = name ? findPageSizeKey(name) : DEFAULT_PAGE_SIZE;
  const size = key ? PAGE_SIZES[key] : undefined;
  if (!size) {
    return PAGE_SIZES[DEFAULT_PAGE_SIZE]!;
  }
  return size;
}

/**
 * Validate a page size name.
 * Returns dimensions and an optional warning for unknown sizes.
 */
export function validatePageSize(name?: string): { size: PageDimensions; warning?: string } {
  if (!name) {
    return { size: PAGE_SIZES[DEFAULT_PAGE_SIZE]! };
  }
  const key = findPageSizeKey(name);
  if (key) {
    return { size: PAGE_SIZES[key]! };
  }
  return {
    size: PAGE_SIZES[DEFAULT_PAGE_SIZE]!,
    warning: `Unknown page size '${name}', falling back to A4`,
  };
}

/** Resolve partial margins into full PageMargins, using defaults for missing values */
export function resolveMargins(input?: Partial<PageMargins>): PageMargins {
  return {
    top: input?.top ?? DEFAULT_MARGINS.top,
    right: input?.right ?? DEFAULT_MARGINS.right,
    bottom: input?.bottom ?? DEFAULT_MARGINS.bottom,
    left: input?.left ?? DEFAULT_MARGINS.left,
  };
}

/** Calculate the usable content width given page size and margins */
export function getContentWidth(pageSize?: string, margins?: Partial<PageMargins>): number {
  const size = getPageSize(pageSize);
  const m = resolveMargins(margins);
  return size.width - m.left - m.right;
}

/** Calculate the usable content height given page size and margins */
export function getContentHeight(pageSize?: string, margins?: Partial<PageMargins>): number {
  const size = getPageSize(pageSize);
  const m = resolveMargins(margins);
  return size.height - m.top - m.bottom;
}
