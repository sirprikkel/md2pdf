import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseMarkdown } from '../../src/core/parser.js';
import { renderToPdf } from '../../src/renderers/pdf-renderer.js';

const fixturesDir = join(import.meta.dirname, '..', 'fixtures');

function loadFixture(name: string): string {
  return readFileSync(join(fixturesDir, name), 'utf-8');
}

describe('page size and margins integration', () => {
  it('renders with Letter page size', async () => {
    const md = loadFixture('page-config.md');
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast, {
      convertOptions: { pageSize: 'Letter' },
    });

    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    const pdfText = result.buffer.toString('latin1');
    // Letter dimensions: 612 x 792
    expect(pdfText).toContain('/MediaBox [0 0 612 792]');
  });

  it('renders with custom margins', async () => {
    const md = loadFixture('page-config.md');
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast, {
      convertOptions: { margins: { top: 36, right: 36, bottom: 36, left: 36 } },
    });

    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    // With narrower margins, the PDF should still render successfully
    expect(result.buffer.length).toBeGreaterThan(500);
  });

  it('renders with headers/footers and custom margins', async () => {
    const md = loadFixture('page-config.md');
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast, {
      convertOptions: {
        pageSize: 'Legal',
        margins: { top: 50, right: 50, bottom: 50, left: 50 },
        header: 'Custom Header',
        footer: 'Page {page}',
      },
    });

    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    const pdfText = result.buffer.toString('latin1');
    // Legal dimensions: 612 x 1008
    expect(pdfText).toContain('/MediaBox [0 0 612 1008]');
    // Verify PDF rendered successfully with both headers/footers and custom margins
    expect(result.buffer.length).toBeGreaterThan(500);
  });

  it('emits warning for unknown page size and falls back to A4', async () => {
    const md = loadFixture('page-config.md');
    const ast = parseMarkdown(md);
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

    const result = await renderToPdf(ast, {
      convertOptions: { pageSize: 'Tabloid' },
    });

    // Warning is now emitted via Logger to stderr and collected in result.warnings
    expect(result.warnings.some((w: string) => w.includes('Tabloid'))).toBe(true);
    stderrSpy.mockRestore();

    const pdfText = result.buffer.toString('latin1');
    // Should fall back to A4: 595.28 x 841.89
    expect(pdfText).toContain('/MediaBox [0 0 595.28 841.89]');
  });
});
