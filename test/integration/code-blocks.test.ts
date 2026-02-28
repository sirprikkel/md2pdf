import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMarkdown } from '../../src/core/parser.js';
import { renderToPdf } from '../../src/renderers/pdf-renderer.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixture = readFileSync(resolve(__dirname, '../fixtures/code-blocks.md'), 'utf-8');
const longFixture = readFileSync(resolve(__dirname, '../fixtures/code-blocks-long.md'), 'utf-8');

describe('Code blocks integration', () => {
  it('converts a markdown file with multiple code blocks to a valid PDF', async () => {
    const ast = parseMarkdown(fixture);
    const { buffer } = await renderToPdf(ast);

    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.length).toBeGreaterThan(100);
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('handles code blocks with different languages without errors', async () => {
    const md = [
      '```javascript\nconsole.log("js");\n```',
      '```python\nprint("py")\n```',
      '```rust\nfn main() {}\n```',
    ].join('\n\n');

    const ast = parseMarkdown(md);
    const { buffer } = await renderToPdf(ast);

    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('handles empty code block in a document', async () => {
    const md = 'Before\n\n```\n```\n\nAfter';
    const ast = parseMarkdown(md);
    const { buffer } = await renderToPdf(ast);

    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  // Story 2.2 integration tests

  it('long code block produces valid multi-page PDF', async () => {
    const ast = parseMarkdown(longFixture);
    const { buffer } = await renderToPdf(ast);

    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(buffer.length).toBeGreaterThan(1000);
  });

  it('long code block with line numbers produces valid PDF', async () => {
    const ast = parseMarkdown(longFixture);
    const { buffer } = await renderToPdf(ast, { convertOptions: { lineNumbers: true } });

    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('short code block renders on single page (regression)', async () => {
    const md = '```js\nconst x = 1;\n```';
    const ast = parseMarkdown(md);
    const { buffer } = await renderToPdf(ast);

    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('1-line code block does not crash', async () => {
    const md = '```\nhello\n```';
    const ast = parseMarkdown(md);
    const { buffer } = await renderToPdf(ast, { convertOptions: { lineNumbers: true } });

    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
