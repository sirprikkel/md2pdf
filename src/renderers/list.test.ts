import { describe, it, expect } from 'vitest';
import { parseMarkdown } from '../core/parser.js';
import { renderToPdf } from './pdf-renderer.js';

describe('renderList', () => {
  it('renders unordered list', async () => {
    const ast = parseMarkdown('- Item 1\n- Item 2\n- Item 3');
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.buffer.length).toBeGreaterThan(200);
  });

  it('renders ordered list', async () => {
    const ast = parseMarkdown('1. First\n2. Second\n3. Third');
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders nested lists (3 levels)', async () => {
    const md = '- Level 1\n  - Level 2\n    - Level 3';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders mixed ordered/unordered nested lists', async () => {
    const md = '1. Ordered 1\n   - Unordered child\n   - Another child\n2. Ordered 2';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders list items with inline formatting', async () => {
    const md = '- **Bold item**\n- *Italic item*\n- `Code item`\n- [Link item](http://example.com)';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders list items with multiple paragraphs', async () => {
    const md = '- First paragraph\n\n  Second paragraph\n\n- Another item';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders deeply nested lists without error', async () => {
    const md = '- L1\n  - L2\n    - L3\n      - L4\n        - L5\n          - L6\n            - L7';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders blockquote inside list item', async () => {
    const md = '- Item with quote\n\n  > A blockquote inside a list\n\n- Next item';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders unchecked task list items', async () => {
    const md = '- [ ] Unchecked item\n- [ ] Another unchecked';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.buffer.length).toBeGreaterThan(200);
  });

  it('renders checked task list items', async () => {
    const md = '- [x] Checked item\n- [x] Another checked';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders mixed checked and unchecked task items', async () => {
    const md = '- [x] Done\n- [ ] Not done\n- [x] Also done';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders task list mixed with regular list items', async () => {
    const md = '- Regular item\n- [ ] Task item\n- [x] Checked task\n- Another regular';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders uppercase [X] as checked', async () => {
    const md = '- [X] Uppercase checked';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders nested task lists', async () => {
    const md = '- [x] Parent\n  - [ ] Child\n  - [x] Checked child';
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
