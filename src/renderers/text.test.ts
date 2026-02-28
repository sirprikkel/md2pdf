import { describe, it, expect } from 'vitest';
import { parseMarkdown } from '../core/parser.js';
import { renderToPdf } from './pdf-renderer.js';

/** Helper: render markdown to PDF buffer and return it */
async function renderMd(md: string): Promise<Buffer> {
  const ast = parseMarkdown(md);
  const result = await renderToPdf(ast);
  expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  return result.buffer;
}

describe('inline text rendering', () => {
  it('renders bold text', async () => {
    const buf = await renderMd('This is **bold** text.');
    expect(buf.length).toBeGreaterThan(200);
  });

  it('renders italic text', async () => {
    const buf = await renderMd('This is *italic* text.');
    expect(buf.length).toBeGreaterThan(200);
  });

  it('renders bold italic text', async () => {
    const buf = await renderMd('This is ***bold italic*** text.');
    expect(buf.length).toBeGreaterThan(200);
  });

  it('renders inline code', async () => {
    const buf = await renderMd('Use `console.log()` for debugging.');
    expect(buf.length).toBeGreaterThan(200);
  });

  it('renders links', async () => {
    const buf = await renderMd('Visit [Google](https://google.com) now.');
    expect(buf.length).toBeGreaterThan(200);
  });

  it('renders strikethrough', async () => {
    const buf = await renderMd('This is ~~deleted~~ text.');
    expect(buf.length).toBeGreaterThan(200);
  });

  it('renders mixed inline formatting in one paragraph', async () => {
    const buf = await renderMd(
      'This is **bold** and *italic* and `code` and [link](https://x.com) and ~~strike~~ together.',
    );
    expect(buf.length).toBeGreaterThan(200);
  });

  it('renders nested bold with italic inside', async () => {
    const buf = await renderMd('**bold with *bold-italic* inside**');
    expect(buf.length).toBeGreaterThan(200);
  });

  it('renders nested italic with bold inside', async () => {
    const buf = await renderMd('*italic with **bold-italic** inside*');
    expect(buf.length).toBeGreaterThan(200);
  });

  it('renders heading with inline formatting', async () => {
    const ast = parseMarkdown('## A **bold** heading');
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.headings[0].text).toBe('A bold heading');
  });

  it('renders link without URL gracefully', async () => {
    // Construct AST manually with empty link
    const ast = parseMarkdown('[text]()');
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders paragraph with only inline code', async () => {
    const buf = await renderMd('`just code`');
    expect(buf.length).toBeGreaterThan(200);
  });
});
