import { describe, it, expect } from 'vitest';
import { parseMarkdown } from '../core/parser.js';
import { renderToPdf } from './pdf-renderer.js';

/** Helper: render markdown to PDF buffer */
async function renderMd(md: string): Promise<Buffer> {
  const ast = parseMarkdown(md);
  const result = await renderToPdf(ast);
  expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  return result.buffer;
}

describe('table rendering', () => {
  it('renders a simple GFM table', async () => {
    const buf = await renderMd(`
| Name | Age |
|------|-----|
| Alice | 30 |
| Bob | 25 |
`);
    expect(buf.length).toBeGreaterThan(200);
  });

  it('renders a table with alignment markers', async () => {
    const buf = await renderMd(`
| Left | Center | Right |
|:-----|:------:|------:|
| L | C | R |
`);
    expect(buf.length).toBeGreaterThan(200);
  });

  it('renders a table with inline formatting', async () => {
    const buf = await renderMd(`
| Feature | Status |
|---------|--------|
| **Bold** | *italic* |
| \`code\` | [link](https://example.com) |
| ~~strike~~ | ***bold italic*** |
`);
    expect(buf.length).toBeGreaterThan(200);
  });

  it('renders an empty table (header only)', async () => {
    const buf = await renderMd(`
| H1 | H2 | H3 |
|----|----|----|
`);
    expect(buf.length).toBeGreaterThan(200);
  });

  it('handles malformed table with inconsistent columns', async () => {
    const buf = await renderMd(`
| A | B | C |
|---|---|---|
| 1 | 2 |
| 3 | 4 | 5 | 6 |
`);
    expect(buf.length).toBeGreaterThan(200);
  });

  it('renders a wide table without crashing', async () => {
    const buf = await renderMd(`
| Col1 | Col2 | Col3 | Col4 | Col5 | Col6 | Col7 |
|------|------|------|------|------|------|------|
| Long content here | More long content | Even more | Data | Info | Extra | Final |
`);
    expect(buf.length).toBeGreaterThan(200);
  });

  it('renders a table with many rows', async () => {
    const rows = Array.from({ length: 30 }, (_, i) => `| ${i + 1} | Item ${i + 1} | ${(i + 1) * 100} |`).join('\n');
    const buf = await renderMd(`
| ID | Name | Value |
|----|------|-------|
${rows}
`);
    expect(buf.length).toBeGreaterThan(500);
  });

  it('renders table with surrounding content', async () => {
    const buf = await renderMd(`
# Heading

Some text before.

| A | B |
|---|---|
| 1 | 2 |

Some text after.
`);
    expect(buf.length).toBeGreaterThan(200);
  });
});
