import { describe, it, expect } from 'vitest';
import { parseMarkdown } from '../core/parser.js';
import { renderToPdf } from './pdf-renderer.js';

describe('renderBlockquote', () => {
  it('renders a single blockquote', async () => {
    const ast = parseMarkdown('> This is a blockquote');
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.buffer.length).toBeGreaterThan(200);
  });

  it('renders nested blockquotes', async () => {
    const ast = parseMarkdown('> Level 1\n> > Level 2\n> > > Level 3');
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders blockquote with inline formatting', async () => {
    const ast = parseMarkdown('> **bold** and *italic* and `code` and [link](http://example.com)');
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders blockquote with multiple paragraphs', async () => {
    const ast = parseMarkdown('> First paragraph\n>\n> Second paragraph');
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
