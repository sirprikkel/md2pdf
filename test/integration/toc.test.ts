import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseMarkdown } from '../../src/core/parser.js';
import { renderToPdf } from '../../src/renderers/pdf-renderer.js';

const fixturesDir = join(import.meta.dirname, '..', 'fixtures');

function loadFixture(name: string): string {
  return readFileSync(join(fixturesDir, name), 'utf-8');
}

describe('table of contents integration', () => {
  it('renders TOC when toc option is true', async () => {
    const md = loadFixture('toc.md');
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast, {
      convertOptions: { toc: true },
    });

    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.buffer.length).toBeGreaterThan(500);
    // Should have collected headings
    expect(result.headings.length).toBeGreaterThan(0);

    // PDF should contain GoTo links for TOC entries (named destinations)
    const pdfText = result.buffer.toString('latin1');
    expect(pdfText).toContain('/S /GoTo');
    expect(pdfText).toContain('/D (introduction)');
    expect(pdfText).toContain('/D (getting-started)');
  });

  it('does not render TOC when toc option is false', async () => {
    const md = loadFixture('toc.md');
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast, {
      convertOptions: { toc: false },
    });

    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    // Headings still collected
    expect(result.headings.length).toBeGreaterThan(0);

    // PDF should NOT contain GoTo links (no TOC)
    const pdfText = result.buffer.toString('latin1');
    expect(pdfText).not.toContain('/S /GoTo');
  });

  it('does not render TOC by default (toc undefined)', async () => {
    const md = loadFixture('toc.md');
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);

    const pdfText = result.buffer.toString('latin1');
    expect(pdfText).not.toContain('/S /GoTo');
  });

  it('collects all heading levels from fixture', async () => {
    const md = loadFixture('toc.md');
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast, {
      convertOptions: { toc: true },
    });

    // The fixture has h1 through h6
    const depths = result.headings.map(h => h.depth);
    expect(depths).toContain(1);
    expect(depths).toContain(2);
    expect(depths).toContain(3);
    expect(depths).toContain(4);
    expect(depths).toContain(5);
    expect(depths).toContain(6);
  });
});
