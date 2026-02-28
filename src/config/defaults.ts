import type { ConvertOptions, PageMargins } from '../core/types.js';

/** Valid page size values */
export const VALID_PAGE_SIZES = ['A4', 'Letter', 'Legal'] as const;

/** Default page margins in points (1 inch = 72 points) */
export const DEFAULT_MARGINS: PageMargins = {
  top: 72,
  right: 72,
  bottom: 72,
  left: 72,
};

/** Default configuration — single source of truth for all option defaults */
export const DEFAULT_CONFIG: Required<Omit<ConvertOptions, 'config'>> = {
  pageSize: 'A4',
  margins: { ...DEFAULT_MARGINS },
  toc: false,
  theme: '',
  lineNumbers: false,
  header: '',
  footer: '',
  headerLogo: '',
  noHeader: false,
  noFooter: false,
  imageTimeout: 10000,
  strict: false,
  verbose: false,
  quiet: false,
};
