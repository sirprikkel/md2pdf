import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseMarkdown } from '../../src/core/parser.js';
import { renderToPdf } from '../../src/renderers/pdf-renderer.js';

describe('task lists integration', () => {
  it('renders the task-lists.md fixture to valid PDF without errors', async () => {
    const md = readFileSync(join(import.meta.dirname, '../fixtures/task-lists.md'), 'utf-8');
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);

    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(result.buffer.length).toBeGreaterThan(1000);
  });

  it('renders mixed regular and task lists without error', async () => {
    const md = `- Regular item\n- [ ] Unchecked task\n- [x] Checked task\n- Another regular`;
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders nested task lists', async () => {
    const md = `- [x] Parent\n  - [ ] Child\n    - [x] Grandchild`;
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders task items with inline formatting', async () => {
    const md = `- [ ] **Bold task**\n- [x] *Italic task*\n- [ ] \`Code task\`\n- [x] [Link](http://example.com)`;
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('handles uppercase X as checked', async () => {
    const md = `- [X] Uppercase checked`;
    const ast = parseMarkdown(md);
    const result = await renderToPdf(ast);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
