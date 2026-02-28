import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToc, type TocEntry } from './toc.js';
import { DEFAULT_THEME } from '../themes/default-theme.js';

/** Create a mock PDFDocument */
function createMockDoc() {
  const mock: any = {
    page: {
      width: 595,
      height: 842,
      margins: { top: 72, right: 72, bottom: 72, left: 72 },
    },
    y: 72,
    _calls: [] as string[],
    font: vi.fn().mockImplementation(function (this: any) { this._calls.push('font'); return this; }),
    fontSize: vi.fn().mockImplementation(function (this: any) { this._calls.push('fontSize'); return this; }),
    fillColor: vi.fn().mockImplementation(function (this: any) { this._calls.push('fillColor'); return this; }),
    text: vi.fn().mockImplementation(function (this: any, _text: string, _x?: any, _y?: any, _opts?: any) {
      this._calls.push(`text:${_text}`);
      return this;
    }),
    moveDown: vi.fn().mockImplementation(function (this: any) { this._calls.push('moveDown'); return this; }),
    addPage: vi.fn().mockImplementation(function (this: any) { this._calls.push('addPage'); return this; }),
    goTo: vi.fn().mockImplementation(function (this: any) { this._calls.push('goTo'); return this; }),
    widthOfString: vi.fn().mockReturnValue(50),
  };
  return mock;
}

describe('renderToc', () => {
  let doc: any;

  beforeEach(() => {
    doc = createMockDoc();
  });

  it('should render nothing for empty entries', () => {
    renderToc(doc, [], DEFAULT_THEME);
    expect(doc.text).not.toHaveBeenCalled();
  });

  it('should render TOC title and entries for all heading levels', () => {
    const entries: TocEntry[] = [
      { depth: 1, text: 'Intro', id: 'intro', pageNumber: 1 },
      { depth: 2, text: 'Setup', id: 'setup', pageNumber: 2 },
      { depth: 3, text: 'Details', id: 'details', pageNumber: 3 },
    ];

    renderToc(doc, entries, DEFAULT_THEME);

    // Title should be rendered
    expect(doc.text).toHaveBeenCalledWith('Table of Contents', expect.any(Object));
    // GoTo links for each entry
    expect(doc.goTo).toHaveBeenCalledTimes(3);
  });

  it('should indent entries based on heading depth', () => {
    const entries: TocEntry[] = [
      { depth: 1, text: 'H1', id: 'h1', pageNumber: 1 },
      { depth: 2, text: 'H2', id: 'h2', pageNumber: 1 },
      { depth: 3, text: 'H3', id: 'h3', pageNumber: 2 },
    ];

    renderToc(doc, entries, DEFAULT_THEME);

    // h1 at indent 0 (margin left = 72), h2 at indent 20, h3 at indent 40
    const textCalls = doc.text.mock.calls;
    // First call is title; then entries have x positions based on indent
    // h1 entry
    const h1Call = textCalls.find((c: any[]) => c[0] === 'H1');
    const h2Call = textCalls.find((c: any[]) => c[0] === 'H2');
    const h3Call = textCalls.find((c: any[]) => c[0] === 'H3');

    expect(h1Call).toBeDefined();
    expect(h2Call).toBeDefined();
    expect(h3Call).toBeDefined();

    // h1 x = 72 (margin), h2 x = 92, h3 x = 112
    expect(h1Call![1]).toBe(72);   // x for depth 1
    expect(h2Call![1]).toBe(92);   // x for depth 2
    expect(h3Call![1]).toBe(112);  // x for depth 3
  });

  it('should handle single heading', () => {
    const entries: TocEntry[] = [
      { depth: 1, text: 'Only Heading', id: 'only-heading', pageNumber: 1 },
    ];

    renderToc(doc, entries, DEFAULT_THEME);

    expect(doc.text).toHaveBeenCalledWith('Table of Contents', expect.any(Object));
    expect(doc.goTo).toHaveBeenCalledTimes(1);
  });

  it('should handle deeply nested headings h1 through h6', () => {
    const entries: TocEntry[] = [
      { depth: 1, text: 'H1', id: 'h1', pageNumber: 1 },
      { depth: 2, text: 'H2', id: 'h2', pageNumber: 1 },
      { depth: 3, text: 'H3', id: 'h3', pageNumber: 2 },
      { depth: 4, text: 'H4', id: 'h4', pageNumber: 2 },
      { depth: 5, text: 'H5', id: 'h5', pageNumber: 3 },
      { depth: 6, text: 'H6', id: 'h6', pageNumber: 3 },
    ];

    renderToc(doc, entries, DEFAULT_THEME);

    // All 6 entries get goTo links
    expect(doc.goTo).toHaveBeenCalledTimes(6);

    // Verify increasing indentation
    const textCalls = doc.text.mock.calls;
    const h6Call = textCalls.find((c: any[]) => c[0] === 'H6');
    expect(h6Call).toBeDefined();
    // h6 x = 72 + (6-1)*20 = 172
    expect(h6Call![1]).toBe(172);
  });

  it('should create clickable goTo links for each entry', () => {
    const entries: TocEntry[] = [
      { depth: 1, text: 'Intro', id: 'intro', pageNumber: 1 },
      { depth: 2, text: 'Setup', id: 'setup', pageNumber: 2 },
    ];

    renderToc(doc, entries, DEFAULT_THEME);

    // goTo called with entry id
    expect(doc.goTo).toHaveBeenCalledWith(
      expect.any(Number), expect.any(Number), expect.any(Number), expect.any(Number), 'intro',
    );
    expect(doc.goTo).toHaveBeenCalledWith(
      expect.any(Number), expect.any(Number), expect.any(Number), expect.any(Number), 'setup',
    );
  });
});
