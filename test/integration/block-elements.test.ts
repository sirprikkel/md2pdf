import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseMarkdown } from '../../src/core/parser.js';
import { renderToPdf } from '../../src/renderers/pdf-renderer.js';

const fixturesDir = join(import.meta.dirname, '..', 'fixtures');

function loadFixture(name: string): string {
  return readFileSync(join(fixturesDir, name), 'utf-8');
}

describe('block elements integration', () => {
  it('renders blockquotes fixture to valid PDF', async () => {
    const md = loadFixture('blockquotes.md');
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.buffer.length).toBeGreaterThan(500);
  });

  it('renders lists fixture to valid PDF', async () => {
    const md = loadFixture('lists.md');
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.buffer.length).toBeGreaterThan(500);
  });

  it('renders mixed-blocks fixture to valid PDF', async () => {
    const md = loadFixture('mixed-blocks.md');
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.buffer.length).toBeGreaterThan(500);
    expect(result.headings).toHaveLength(1);
    expect(result.headings[0]!.text).toBe('Mixed Document');
  });

  it('renders all block types without overlap or error', async () => {
    const md = `# Title

> Blockquote

---

- List item 1
- List item 2

1. Ordered 1
2. Ordered 2

> > Nested quote

- Item with **bold**
  - Nested with *italic*

***

Final paragraph.`;
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.headings).toHaveLength(1);
  });
});
