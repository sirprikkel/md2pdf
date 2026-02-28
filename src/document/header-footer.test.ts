import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  substituteTemplateVars,
  renderHeadersAndFooters,
  type HeaderFooterOptions,
} from './header-footer.js';
import { DEFAULT_THEME } from '../themes/default-theme.js';

// Helper to create a mock PDFDocument
function createMockDoc(pageCount = 3) {
  const pages: Array<{ width: number; height: number; margins: any }> = [];
  for (let i = 0; i < pageCount; i++) {
    pages.push({
      width: 595.28,
      height: 841.89,
      margins: { left: 72, right: 72, top: 72, bottom: 72 },
    });
  }

  let currentPage = 0;
  const textCalls: Array<{ text: string; x: number; y: number; options: any; page: number }> = [];
  const imageCalls: Array<{ path: string; x: number; y: number; options: any; page: number }> = [];

  const doc = {
    bufferedPageRange: () => ({ start: 0, count: pageCount }),
    switchToPage: (i: number) => { currentPage = i; },
    get page() { return pages[currentPage]; },
    save: vi.fn(),
    restore: vi.fn(),
    font: vi.fn().mockReturnThis(),
    fontSize: vi.fn().mockReturnThis(),
    fillColor: vi.fn().mockReturnThis(),
    text: vi.fn((text: string, x: number, y: number, opts: any) => {
      textCalls.push({ text, x, y, options: opts, page: currentPage });
    }),
    image: vi.fn((path: string, x: number, y: number, opts: any) => {
      imageCalls.push({ path, x, y, options: opts, page: currentPage });
    }),
    _textCalls: textCalls,
    _imageCalls: imageCalls,
  };

  return doc as any;
}

describe('substituteTemplateVars', () => {
  it('replaces {page}, {pages}, and {title}', () => {
    const result = substituteTemplateVars('{title} - Page {page} of {pages}', 3, 10, 'My Doc');
    expect(result).toBe('My Doc - Page 3 of 10');
  });

  it('handles multiple occurrences', () => {
    const result = substituteTemplateVars('{page}/{page}', 2, 5, '');
    expect(result).toBe('2/2');
  });
});

describe('renderHeadersAndFooters', () => {
  it('renders default "Page X of Y" footer on all pages', () => {
    const doc = createMockDoc(3);
    const options: HeaderFooterOptions = {};

    renderHeadersAndFooters(doc, options, DEFAULT_THEME);

    // Should have 3 footer text calls (one per page)
    const footerCalls = doc._textCalls.filter((c: any) => c.text.startsWith('Page '));
    expect(footerCalls).toHaveLength(3);
    expect(footerCalls[0].text).toBe('Page 1 of 3');
    expect(footerCalls[1].text).toBe('Page 2 of 3');
    expect(footerCalls[2].text).toBe('Page 3 of 3');
    // Right-aligned
    expect(footerCalls[0].options.align).toBe('right');
  });

  it('renders custom header text on all pages', () => {
    const doc = createMockDoc(2);
    const options: HeaderFooterOptions = {
      headerText: 'My Document Header',
      noFooter: true,
    };

    renderHeadersAndFooters(doc, options, DEFAULT_THEME);

    const headerCalls = doc._textCalls.filter((c: any) => c.text === 'My Document Header');
    expect(headerCalls).toHaveLength(2);
    expect(headerCalls[0].page).toBe(0);
    expect(headerCalls[1].page).toBe(1);
  });

  it('renders custom footer text with {page} and {pages} substitution', () => {
    const doc = createMockDoc(2);
    const options: HeaderFooterOptions = {
      footerText: 'Page {page} of {pages}',
      noHeader: true,
    };

    renderHeadersAndFooters(doc, options, DEFAULT_THEME);

    expect(doc._textCalls[0].text).toBe('Page 1 of 2');
    expect(doc._textCalls[1].text).toBe('Page 2 of 2');
  });

  it('skips first page when skipFirstPage is true', () => {
    const doc = createMockDoc(3);
    const options: HeaderFooterOptions = {
      skipFirstPage: true,
    };

    renderHeadersAndFooters(doc, options, DEFAULT_THEME);

    // Only pages 2 and 3 should have footers
    const footerCalls = doc._textCalls.filter((c: any) => c.text.startsWith('Page '));
    expect(footerCalls).toHaveLength(2);
    expect(footerCalls[0].text).toBe('Page 2 of 3');
    expect(footerCalls[1].text).toBe('Page 3 of 3');
  });

  it('suppresses header and footer when noHeader and noFooter are true', () => {
    const doc = createMockDoc(2);
    const options: HeaderFooterOptions = {
      noHeader: true,
      noFooter: true,
    };

    renderHeadersAndFooters(doc, options, DEFAULT_THEME);

    expect(doc._textCalls).toHaveLength(0);
  });

  it('renders header logo with scaled dimensions', () => {
    const doc = createMockDoc(1);
    const options: HeaderFooterOptions = {
      headerLogo: '/path/to/logo.png',
      noFooter: true,
    };

    renderHeadersAndFooters(doc, options, DEFAULT_THEME);

    expect(doc._imageCalls).toHaveLength(1);
    expect(doc._imageCalls[0].path).toBe('/path/to/logo.png');
    expect(doc._imageCalls[0].options.height).toBe(30);
  });
});
