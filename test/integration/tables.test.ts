import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseMarkdown } from '../../src/core/parser.js';
import { renderToPdf } from '../../src/renderers/pdf-renderer.js';

describe('tables integration', () => {
  it('renders the tables.md fixture to valid PDF without errors', async () => {
    const md = readFileSync(join(import.meta.dirname, '../fixtures/tables.md'), 'utf-8');
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);

    // Valid PDF header
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    // Should be a substantial PDF with multiple tables
    expect(result.buffer.length).toBeGreaterThan(1000);
  });

  it('renders tables alongside other block elements', async () => {
    const md = `# Report

## Summary

Some introductory text.

| Metric | Value |
|--------|-------|
| Users | 1000 |
| Revenue | $50k |

## Details

> A blockquote after the table.

- List item 1
- List item 2

| A | B | C |
|:--|:-:|--:|
| left | center | right |
`;
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.buffer.length).toBeGreaterThan(500);
  });
});
