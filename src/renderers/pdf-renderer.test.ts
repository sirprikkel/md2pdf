import { describe, it, expect } from 'vitest';
import { parseMarkdown } from '../core/parser.js';
import { renderToPdf } from './pdf-renderer.js';
import { DEFAULT_THEME } from '../themes/default-theme.js';

describe('renderToPdf', () => {
  it('renders empty document', async () => {
    const ast = parseMarkdown('');
    const result = await renderToPdf(ast);
    expect(result.buffer).toBeInstanceOf(Buffer);
    expect(result.buffer.length).toBeGreaterThan(0);
    expect(result.headings).toEqual([]);
    // PDF magic bytes
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders headings h1-h6 and collects them', async () => {
    const md = '# H1\n## H2\n### H3\n#### H4\n##### H5\n###### H6';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.headings).toHaveLength(6);
    expect(result.headings[0]).toMatchObject({ depth: 1, text: 'H1', id: 'h1' });
    expect(result.headings[1]).toMatchObject({ depth: 2, text: 'H2', id: 'h2' });
    expect(result.headings[5]).toMatchObject({ depth: 6, text: 'H6', id: 'h6' });
  });

  it('renders paragraphs', async () => {
    const md = 'First paragraph.\n\nSecond paragraph.';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.headings).toEqual([]);
    // PDF is valid and non-trivial (content streams are compressed so we just check size)
    expect(result.buffer.length).toBeGreaterThan(200);
  });

  it('renders mixed headings and paragraphs', async () => {
    const md = '# Title\n\nSome intro text.\n\n## Section\n\nMore content here.';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.headings).toHaveLength(2);
    expect(result.headings[0].text).toBe('Title');
    expect(result.headings[1].text).toBe('Section');
  });

  it('produces valid PDF with custom page size', async () => {
    const ast = parseMarkdown('# Hello');
    const result = await renderToPdf(ast, {
      convertOptions: { pageSize: 'Letter' },
    });
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('produces valid PDF with custom margins', async () => {
    const ast = parseMarkdown('# Hello');
    const result = await renderToPdf(ast, {
      convertOptions: { margins: { top: 36, right: 36, bottom: 36, left: 36 } },
    });
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('uses custom theme', async () => {
    const ast = parseMarkdown('# Big Heading');
    const customTheme = {
      ...DEFAULT_THEME,
      heading1: { ...DEFAULT_THEME.heading1, fontSize: 40 },
    };
    const result = await renderToPdf(ast, { theme: customTheme });
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.headings[0].text).toBe('Big Heading');
  });

  it('skips unsupported node types gracefully', async () => {
    // Lists, code blocks etc. are not yet supported - should not throw
    const md = '# Title\n\n- item 1\n- item 2\n\n```js\ncode\n```\n\nParagraph.';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.headings).toHaveLength(1);
  });

  it('handles heading ID generation with special characters', async () => {
    const md = '# Hello World! @#$%';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.headings[0].id).toBe('hello-world-');
  });

  it('handles large documents', async () => {
    const md = Array.from({ length: 100 }, (_, i) =>
      `## Section ${i + 1}\n\nParagraph for section ${i + 1}.`
    ).join('\n\n');
    const ast = parseMarkdown(md);
    const start = Date.now();
    const result = await renderToPdf(ast);
    const elapsed = Date.now() - start;
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.headings).toHaveLength(100);
    expect(elapsed).toBeLessThan(5000);
  });
});
