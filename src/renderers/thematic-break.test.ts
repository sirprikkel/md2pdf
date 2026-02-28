import { describe, it, expect } from 'vitest';
import { parseMarkdown } from '../core/parser.js';
import { renderToPdf } from './pdf-renderer.js';

describe('renderThematicBreak', () => {
  it('renders a horizontal rule from ---', async () => {
    const ast = parseMarkdown('Before\n\n---\n\nAfter');
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.buffer.length).toBeGreaterThan(200);
  });

  it('renders a horizontal rule from ***', async () => {
    const ast = parseMarkdown('Before\n\n***\n\nAfter');
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders a horizontal rule from ___', async () => {
    const ast = parseMarkdown('Before\n\n___\n\nAfter');
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
