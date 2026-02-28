import { describe, it, expect } from 'vitest';
import { DEFAULT_CONFIG, DEFAULT_MARGINS, VALID_PAGE_SIZES } from './defaults.js';

describe('defaults', () => {
  it('DEFAULT_CONFIG has all expected keys', () => {
    expect(DEFAULT_CONFIG).toHaveProperty('pageSize');
    expect(DEFAULT_CONFIG).toHaveProperty('margins');
    expect(DEFAULT_CONFIG).toHaveProperty('toc');
    expect(DEFAULT_CONFIG).toHaveProperty('theme');
    expect(DEFAULT_CONFIG).toHaveProperty('lineNumbers');
    expect(DEFAULT_CONFIG).toHaveProperty('header');
    expect(DEFAULT_CONFIG).toHaveProperty('footer');
    expect(DEFAULT_CONFIG).toHaveProperty('headerLogo');
    expect(DEFAULT_CONFIG).toHaveProperty('noHeader');
    expect(DEFAULT_CONFIG).toHaveProperty('noFooter');
    expect(DEFAULT_CONFIG).toHaveProperty('imageTimeout');
    expect(DEFAULT_CONFIG).toHaveProperty('strict');
    expect(DEFAULT_CONFIG).toHaveProperty('verbose');
    expect(DEFAULT_CONFIG).toHaveProperty('quiet');
  });

  it('DEFAULT_MARGINS has all four sides', () => {
    expect(DEFAULT_MARGINS).toEqual({ top: 72, right: 72, bottom: 72, left: 72 });
  });

  it('VALID_PAGE_SIZES includes expected values', () => {
    expect(VALID_PAGE_SIZES).toContain('A4');
    expect(VALID_PAGE_SIZES).toContain('Letter');
    expect(VALID_PAGE_SIZES).toContain('Legal');
  });
});
