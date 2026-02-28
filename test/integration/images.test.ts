import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parseMarkdown } from '../../src/core/parser.js';
import { renderToPdf } from '../../src/renderers/pdf-renderer.js';

const FIXTURE_PATH = path.resolve('test/fixtures/images.md');

describe('Image integration', () => {
  it('converts markdown with images to valid PDF without errors', async () => {
    const md = fs.readFileSync(FIXTURE_PATH, 'utf-8');
    const ast = parseMarkdown(md);

    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

    const result = await renderToPdf(ast, {
      sourceFile: FIXTURE_PATH,
    });

    expect(result.buffer).toBeInstanceOf(Buffer);
    expect(result.buffer.length).toBeGreaterThan(0);
    expect(result.buffer.subarray(0, 5).toString()).toBe('%PDF-');

    stderrSpy.mockRestore();
  });

  it('logs warnings for missing images but does not crash', async () => {
    const md = fs.readFileSync(FIXTURE_PATH, 'utf-8');
    const ast = parseMarkdown(md);

    const warnings: string[] = [];
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation((msg) => {
      if (typeof msg === 'string') warnings.push(msg);
      return true;
    });

    await renderToPdf(ast, { sourceFile: FIXTURE_PATH });

    const missingWarnings = warnings.filter((w) => w.includes('Image not found'));
    expect(missingWarnings.length).toBeGreaterThanOrEqual(2);

    stderrSpy.mockRestore();
  });

  it('embeds valid images (small, wide, tall, JPEG) without warnings', async () => {
    const md = `![small](./images/small.png)\n\n![wide](./images/wide.png)\n\n![jpg](./images/test.jpg)`;
    const ast = parseMarkdown(md);

    const warnings: string[] = [];
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation((msg) => {
      if (typeof msg === 'string') warnings.push(msg);
      return true;
    });

    const result = await renderToPdf(ast, {
      sourceFile: FIXTURE_PATH,
    });

    expect(result.buffer.length).toBeGreaterThan(0);
    const imageWarnings = warnings.filter((w) => w.includes('Image not found') || w.includes('Unsupported'));
    expect(imageWarnings).toHaveLength(0);

    stderrSpy.mockRestore();
  });
});
