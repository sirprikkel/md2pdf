import { describe, it, expect } from 'vitest';
import {
  getPageSize,
  getContentWidth,
  getContentHeight,
  validatePageSize,
  resolveMargins,
  DEFAULT_MARGINS,
  DEFAULT_PAGE_SIZE,
  PAGE_SIZES,
} from './page-layout.js';

describe('page-layout', () => {
  it('returns A4 by default', () => {
    const size = getPageSize();
    expect(size).toEqual(PAGE_SIZES['A4']);
  });

  it('returns correct Letter size', () => {
    const size = getPageSize('Letter');
    expect(size.width).toBe(612);
    expect(size.height).toBe(792);
  });

  it('returns correct Legal size', () => {
    const size = getPageSize('Legal');
    expect(size.height).toBe(1008);
  });

  it('falls back to A4 for unknown size', () => {
    const size = getPageSize('Tabloid');
    expect(size).toEqual(PAGE_SIZES['A4']);
  });

  it('calculates content width with default margins', () => {
    const width = getContentWidth();
    expect(width).toBe(PAGE_SIZES['A4']!.width - DEFAULT_MARGINS.left - DEFAULT_MARGINS.right);
  });

  it('calculates content width with custom margins', () => {
    const width = getContentWidth('A4', { left: 36, right: 36 });
    expect(width).toBe(PAGE_SIZES['A4']!.width - 36 - 36);
  });

  it('DEFAULT_PAGE_SIZE is A4', () => {
    expect(DEFAULT_PAGE_SIZE).toBe('A4');
  });

  it('DEFAULT_MARGINS are 72pt (1 inch)', () => {
    expect(DEFAULT_MARGINS.top).toBe(72);
    expect(DEFAULT_MARGINS.right).toBe(72);
    expect(DEFAULT_MARGINS.bottom).toBe(72);
    expect(DEFAULT_MARGINS.left).toBe(72);
  });

  // --- New tests for Story 5-3 ---

  describe('case-insensitive page size lookup', () => {
    it('resolves lowercase "a4"', () => {
      expect(getPageSize('a4')).toEqual(PAGE_SIZES['A4']);
    });

    it('resolves uppercase "LETTER"', () => {
      expect(getPageSize('LETTER')).toEqual(PAGE_SIZES['Letter']);
    });

    it('resolves mixed case "legal"', () => {
      expect(getPageSize('legal')).toEqual(PAGE_SIZES['Legal']);
    });

    it('resolves "b5" case-insensitively', () => {
      expect(getPageSize('b5')).toEqual(PAGE_SIZES['B5']);
    });
  });

  describe('new page sizes', () => {
    it('has A3 dimensions (841.89 x 1190.55)', () => {
      expect(PAGE_SIZES['A3']).toEqual({ width: 841.89, height: 1190.55 });
    });

    it('has A5 dimensions (419.53 x 595.28)', () => {
      expect(PAGE_SIZES['A5']).toEqual({ width: 419.53, height: 595.28 });
    });

    it('has B5 dimensions (498.90 x 708.66)', () => {
      expect(PAGE_SIZES['B5']).toEqual({ width: 498.90, height: 708.66 });
    });
  });

  describe('validatePageSize', () => {
    it('returns A4 with no warning when no name given', () => {
      const result = validatePageSize();
      expect(result.size).toEqual(PAGE_SIZES['A4']);
      expect(result.warning).toBeUndefined();
    });

    it('returns correct size with no warning for known size', () => {
      const result = validatePageSize('Letter');
      expect(result.size).toEqual(PAGE_SIZES['Letter']);
      expect(result.warning).toBeUndefined();
    });

    it('returns A4 with warning for unknown size', () => {
      const result = validatePageSize('Tabloid');
      expect(result.size).toEqual(PAGE_SIZES['A4']);
      expect(result.warning).toContain('Tabloid');
      expect(result.warning).toContain('A4');
    });

    it('handles case-insensitive lookup without warning', () => {
      const result = validatePageSize('LEGAL');
      expect(result.size).toEqual(PAGE_SIZES['Legal']);
      expect(result.warning).toBeUndefined();
    });
  });

  describe('resolveMargins', () => {
    it('returns defaults when no input', () => {
      expect(resolveMargins()).toEqual(DEFAULT_MARGINS);
    });

    it('returns defaults for undefined input', () => {
      expect(resolveMargins(undefined)).toEqual(DEFAULT_MARGINS);
    });

    it('returns defaults for empty object', () => {
      expect(resolveMargins({})).toEqual(DEFAULT_MARGINS);
    });

    it('merges partial margins with defaults', () => {
      const result = resolveMargins({ top: 36, bottom: 36 });
      expect(result).toEqual({ top: 36, right: 72, bottom: 36, left: 72 });
    });

    it('uses full custom margins when all provided', () => {
      const custom = { top: 10, right: 20, bottom: 30, left: 40 };
      expect(resolveMargins(custom)).toEqual(custom);
    });
  });

  describe('getContentHeight', () => {
    it('calculates content height with default margins', () => {
      const height = getContentHeight();
      expect(height).toBe(PAGE_SIZES['A4']!.height - DEFAULT_MARGINS.top - DEFAULT_MARGINS.bottom);
    });

    it('calculates content height with custom margins', () => {
      const height = getContentHeight('Letter', { top: 36, bottom: 36 });
      expect(height).toBe(PAGE_SIZES['Letter']!.height - 36 - 36);
    });

    it('uses default margins for unspecified values', () => {
      const height = getContentHeight('A4', { top: 50 });
      expect(height).toBe(PAGE_SIZES['A4']!.height - 50 - DEFAULT_MARGINS.bottom);
    });
  });
});
