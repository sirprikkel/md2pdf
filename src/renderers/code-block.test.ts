import { describe, it, expect, beforeEach } from 'vitest';
import PDFDocument from 'pdfkit';
import type { Code } from 'mdast';
import { renderCodeBlock, resetHighlighter } from './code-block.js';
import { DEFAULT_THEME } from '../themes/default-theme.js';
import { registerFonts } from '../document/fonts.js';

function makeDoc(): PDFKit.PDFDocument {
  const doc = new PDFDocument({ autoFirstPage: true, bufferPages: true });
  registerFonts(doc);
  return doc;
}

function makeCodeNode(value: string, lang?: string | null): Code {
  return {
    type: 'code',
    value,
    lang: lang ?? null,
  } as Code;
}

function collectPdf(doc: PDFKit.PDFDocument): Promise<Buffer> {
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  return new Promise<Buffer>((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

describe('renderCodeBlock', () => {
  beforeEach(() => {
    resetHighlighter();
  });

  it('renders a highlighted TypeScript code block without error', async () => {
    const doc = makeDoc();
    const bufPromise = collectPdf(doc);
    const node = makeCodeNode('const x: number = 42;', 'typescript');
    await renderCodeBlock(doc, node, DEFAULT_THEME);
    doc.end();
    const buffer = await bufPromise;
    expect(buffer.length).toBeGreaterThan(0);
  });

  it('renders a code block without language', async () => {
    const doc = makeDoc();
    const bufPromise = collectPdf(doc);
    const node = makeCodeNode('just some text', null);
    await renderCodeBlock(doc, node, DEFAULT_THEME);
    doc.end();
    const buffer = await bufPromise;
    expect(buffer.length).toBeGreaterThan(0);
  });

  it('renders an unrecognized language without crashing', async () => {
    const doc = makeDoc();
    const bufPromise = collectPdf(doc);
    const node = makeCodeNode('some code', 'unknownlang123');
    await renderCodeBlock(doc, node, DEFAULT_THEME);
    doc.end();
    const buffer = await bufPromise;
    expect(buffer.length).toBeGreaterThan(0);
  });

  it('renders an empty code block without crashing', async () => {
    const doc = makeDoc();
    const bufPromise = collectPdf(doc);
    const node = makeCodeNode('', null);
    await renderCodeBlock(doc, node, DEFAULT_THEME);
    doc.end();
    const buffer = await bufPromise;
    expect(buffer.length).toBeGreaterThan(0);
  });

  it('advances doc.y past the code block', async () => {
    const doc = makeDoc();
    const startY = doc.y;
    const node = makeCodeNode('line 1\nline 2\nline 3', 'javascript');
    await renderCodeBlock(doc, node, DEFAULT_THEME);
    expect(doc.y).toBeGreaterThan(startY);
  });

  // Story 2.2 tests: Line Numbers

  it('renders with line numbers enabled without error', async () => {
    const doc = makeDoc();
    const bufPromise = collectPdf(doc);
    const node = makeCodeNode('const a = 1;\nconst b = 2;\nconst c = 3;', 'javascript');
    await renderCodeBlock(doc, node, DEFAULT_THEME, { lineNumbers: true });
    doc.end();
    const buffer = await bufPromise;
    expect(buffer.length).toBeGreaterThan(0);
  });

  it('line numbers disabled produces same behavior as default (no gutter)', async () => {
    const doc1 = makeDoc();
    const startY1 = doc1.y;
    const node = makeCodeNode('hello\nworld', null);
    await renderCodeBlock(doc1, node, DEFAULT_THEME, { lineNumbers: false });
    const endY1 = doc1.y;

    resetHighlighter();

    const doc2 = makeDoc();
    const startY2 = doc2.y;
    await renderCodeBlock(doc2, node, DEFAULT_THEME);
    const endY2 = doc2.y;

    // Both should advance Y by the same amount (no gutter overhead)
    expect(endY1 - startY1).toBeCloseTo(endY2 - startY2, 1);
  });

  // Story 2.2 tests: Page Break Splitting

  it('renders a long code block across multiple pages', async () => {
    const doc = makeDoc();
    const bufPromise = collectPdf(doc);
    const lines = Array.from({ length: 120 }, (_, i) => `const line${i} = ${i};`);
    const node = makeCodeNode(lines.join('\n'), 'javascript');
    await renderCodeBlock(doc, node, DEFAULT_THEME);
    const pageCount = doc.bufferedPageRange().count;
    doc.end();
    const buffer = await bufPromise;
    expect(buffer.length).toBeGreaterThan(0);
    expect(pageCount).toBeGreaterThan(1);
  });

  it('renders a short code block on single page (no unnecessary break)', async () => {
    const doc = makeDoc();
    const bufPromise = collectPdf(doc);
    const node = makeCodeNode('short\ncode', 'text');
    await renderCodeBlock(doc, node, DEFAULT_THEME);
    const pageCount = doc.bufferedPageRange().count;
    doc.end();
    await bufPromise;
    expect(pageCount).toBe(1);
  });

  it('starts on next page when only 1-2 lines fit (min 3-line threshold)', async () => {
    const doc = makeDoc();
    const bufPromise = collectPdf(doc);

    const codeStyle = DEFAULT_THEME.codeBlock;
    const lineHeight = codeStyle.fontSize * codeStyle.lineHeight;
    const pageBottom = doc.page.height - doc.page.margins.bottom;
    doc.y = pageBottom - (2 * lineHeight + codeStyle.padding * 2);

    const lines = Array.from({ length: 10 }, (_, i) => `line ${i}`);
    const node = makeCodeNode(lines.join('\n'), null);
    await renderCodeBlock(doc, node, DEFAULT_THEME);
    const pageCount = doc.bufferedPageRange().count;
    doc.end();
    await bufPromise;
    expect(pageCount).toBeGreaterThan(1);
  });

  it('renders long code block with line numbers across pages', async () => {
    const doc = makeDoc();
    const bufPromise = collectPdf(doc);
    const lines = Array.from({ length: 120 }, (_, i) => `const x${i} = ${i};`);
    const node = makeCodeNode(lines.join('\n'), 'javascript');
    await renderCodeBlock(doc, node, DEFAULT_THEME, { lineNumbers: true });
    const pageCount = doc.bufferedPageRange().count;
    doc.end();
    const buffer = await bufPromise;
    expect(buffer.length).toBeGreaterThan(0);
    expect(pageCount).toBeGreaterThan(1);
  });

  it('handles 1-line code block without error', async () => {
    const doc = makeDoc();
    const bufPromise = collectPdf(doc);
    const node = makeCodeNode('single line', null);
    await renderCodeBlock(doc, node, DEFAULT_THEME, { lineNumbers: true });
    doc.end();
    const buffer = await bufPromise;
    expect(buffer.length).toBeGreaterThan(0);
  });
});
