import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMarkdown } from '../../src/core/parser.js';
import { renderToPdf } from '../../src/renderers/pdf-renderer.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturePath = resolve(__dirname, '../fixtures/inline-formatting.md');

describe('inline rendering integration', () => {
  it('renders the full inline-formatting fixture to valid PDF', async () => {
    const md = readFileSync(fixturePath, 'utf-8');
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);

    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.buffer.length).toBeGreaterThan(500);
  });

  it('collects headings from fixture including those with inline formatting', async () => {
    const md = readFileSync(fixturePath, 'utf-8');
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);

    const headingTexts = result.headings.map((h) => h.text);
    expect(headingTexts).toContain('Inline Formatting Test');
    expect(headingTexts).toContain('Basic Styles');
    expect(headingTexts).toContain('Mixed Formatting');
    expect(headingTexts).toContain('Nested Formatting');
    expect(headingTexts).toContain('Heading with Bold and Italic');
  });

  it('handles complex mixed paragraph without throwing', async () => {
    const md =
      'Start **bold *nested italic*** middle `code` end [link **bold link**](https://x.com) ~~struck~~.';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
