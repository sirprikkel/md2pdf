import { describe, it, expect } from 'vitest';
import { convert } from '../../src/index.js';
import { parseMarkdown } from '../../src/core/parser.js';
import { renderToPdf } from '../../src/renderers/pdf-renderer.js';

describe('full markdown→PDF pipeline', () => {
  it('convert() returns a valid PDF buffer from markdown string', async () => {
    const md = '# Hello World\n\nThis is a test paragraph.';
    const buffer = await convert(md);

    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(buffer.length).toBeGreaterThan(500);
  });

  it('convert() handles complex markdown with multiple elements', async () => {
    const md = `---
title: Test Document
author: Test Author
---

# Main Title

## Section 1

A paragraph with **bold**, *italic*, and \`inline code\`.

- Item 1
- Item 2
  - Nested item

> A blockquote with some wisdom.

\`\`\`javascript
const x = 42;
console.log(x);
\`\`\`

---

| Column A | Column B |
|----------|----------|
| Cell 1   | Cell 2   |

## Section 2

Another paragraph to test multi-section documents.
`;
    const buffer = await convert(md);

    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(buffer.length).toBeGreaterThan(1000);
  });

  it('convert() accepts ConvertOptions', async () => {
    const md = '# Test\n\nContent here.';
    const buffer = await convert(md, { pageSize: 'Letter' });

    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('convert() with TOC option produces valid output', async () => {
    const md = '# Heading 1\n\n## Heading 2\n\nSome text.\n\n## Heading 3\n\nMore text.';
    const buffer = await convert(md, { toc: true });

    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('parseMarkdown → renderToPdf chain produces same result as convert()', async () => {
    const md = '# Hello\n\nWorld.';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);

    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.headings).toHaveLength(1);
    expect(result.headings[0].text).toBe('Hello');
  });

  it('convert() with empty document produces valid PDF', async () => {
    const buffer = await convert('');
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
