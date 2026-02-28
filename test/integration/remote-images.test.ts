import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parseMarkdown } from '../../src/core/parser.js';
import { renderToPdf } from '../../src/renderers/pdf-renderer.js';

const FIXTURES = path.resolve('test/fixtures');

// A minimal valid PNG (1x1 pixel, red)
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
  'base64',
);

describe('remote images integration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches and embeds a reachable remote image', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
      if (url === 'https://example.com/test-image.png') {
        return Promise.resolve({
          ok: true,
          headers: new Headers({ 'content-type': 'image/png' }),
          arrayBuffer: () => Promise.resolve(
            TINY_PNG.buffer.slice(TINY_PNG.byteOffset, TINY_PNG.byteOffset + TINY_PNG.byteLength),
          ),
        });
      }
      return Promise.reject(new Error('ENOTFOUND'));
    }));

    const md = '![test](https://example.com/test-image.png)';
    const ast = parseMarkdown(md);
    const { buffer } = await renderToPdf(ast, {});
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.length).toBeGreaterThan(0);
    // PDF header check
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders placeholder for unreachable remote image and logs warning', async () => {
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ENOTFOUND')));

    const md = '![Missing image](https://unreachable.invalid/image.png)';
    const ast = parseMarkdown(md);
    const { buffer } = await renderToPdf(ast, {});
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('Failed to fetch image'));
    stderrSpy.mockRestore();
  });

  it('handles multiple remote images independently (one fails, one succeeds)', async () => {
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
      if (url.includes('good')) {
        return Promise.resolve({
          ok: true,
          headers: new Headers({ 'content-type': 'image/png' }),
          arrayBuffer: () => Promise.resolve(
            TINY_PNG.buffer.slice(TINY_PNG.byteOffset, TINY_PNG.byteOffset + TINY_PNG.byteLength),
          ),
        });
      }
      return Promise.reject(new Error('Connection refused'));
    }));

    const md = '![good](https://example.com/good.png)\n\n![bad](https://example.com/bad.png)';
    const ast = parseMarkdown(md);
    const { buffer } = await renderToPdf(ast, {});
    expect(buffer).toBeInstanceOf(Buffer);
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
    // One warning for the failed image
    expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('Connection refused'));
    stderrSpy.mockRestore();
  });

  it('renders placeholder for remote image with non-image content-type', async () => {
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'text/html' }),
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
    }));

    const md = '![html page](https://example.com/page.html)';
    const ast = parseMarkdown(md);
    const { buffer } = await renderToPdf(ast, {});
    expect(buffer).toBeInstanceOf(Buffer);
    expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('Non-image content-type'));
    stderrSpy.mockRestore();
  });
});
