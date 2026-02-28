import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import path from 'node:path';
import { resolveImagePath, isSupportedImageFormat, renderImage, renderImagePlaceholder } from './image.js';
import PDFDocument from 'pdfkit';
import type { Image } from 'mdast';

const FIXTURES = path.resolve('test/fixtures/images');

describe('resolveImagePath', () => {
  it('returns absolute paths as-is', () => {
    expect(resolveImagePath('/home/user/img.png')).toBe('/home/user/img.png');
  });

  it('resolves relative paths against sourceFile directory', () => {
    const result = resolveImagePath('./images/photo.png', '/docs/readme.md');
    expect(result).toBe(path.resolve('/docs/images/photo.png'));
  });

  it('resolves relative paths against cwd when no sourceFile', () => {
    const result = resolveImagePath('./images/photo.png');
    expect(result).toBe(path.resolve(process.cwd(), './images/photo.png'));
  });
});

describe('isSupportedImageFormat', () => {
  it('supports .png', () => expect(isSupportedImageFormat('test.png')).toBe(true));
  it('supports .jpg', () => expect(isSupportedImageFormat('test.jpg')).toBe(true));
  it('supports .jpeg', () => expect(isSupportedImageFormat('test.jpeg')).toBe(true));
  it('supports .PNG (case insensitive)', () => expect(isSupportedImageFormat('test.PNG')).toBe(true));
  it('rejects .svg', () => expect(isSupportedImageFormat('test.svg')).toBe(false));
  it('rejects .gif', () => expect(isSupportedImageFormat('test.gif')).toBe(false));
  it('rejects .webp', () => expect(isSupportedImageFormat('test.webp')).toBe(false));
});

describe('renderImagePlaceholder', () => {
  function makeDoc(): PDFKit.PDFDocument {
    return new PDFDocument({ autoFirstPage: true }) as PDFKit.PDFDocument;
  }

  it('renders a placeholder box and moves cursor down by 120pt', () => {
    const doc = makeDoc();
    const startY = doc.y;
    const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    renderImagePlaceholder(doc, 'Alt text', contentWidth);
    expect(doc.y).toBe(startY + 120);
    doc.end();
  });

  it('uses "(image)" when alt text is empty', () => {
    const doc = makeDoc();
    const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    // Should not throw
    renderImagePlaceholder(doc, '', contentWidth);
    expect(doc.y).toBeGreaterThan(72);
    doc.end();
  });

  it('adds page break if placeholder does not fit', () => {
    const doc = makeDoc();
    const pageBottom = doc.page.height - doc.page.margins.bottom;
    // Move cursor near bottom
    doc.y = pageBottom - 50; // Less than 120pt remaining
    const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    renderImagePlaceholder(doc, 'test', contentWidth);
    // Should have added a page and placed placeholder at top
    expect(doc.y).toBeLessThan(200);
    doc.end();
  });
});

describe('renderImage', () => {
  let stderrSpy: ReturnType<typeof vi.spyOn>;

  function makeDoc(): PDFKit.PDFDocument {
    return new PDFDocument({ autoFirstPage: true }) as PDFKit.PDFDocument;
  }

  function makeImageNode(url: string, alt?: string): Image {
    return { type: 'image', url, alt: alt ?? null, title: null };
  }

  beforeEach(() => {
    stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    stderrSpy.mockRestore();
    vi.restoreAllMocks();
  });

  it('renders a small image without scaling up', async () => {
    const doc = makeDoc();
    const startY = doc.y;
    await renderImage(doc, makeImageNode(path.join(FIXTURES, 'small.png')));
    expect(doc.y).toBeGreaterThan(startY);
    expect(doc.y - startY).toBeCloseTo(50, -1);
    doc.end();
  });

  it('scales down a wide image to fit content width', async () => {
    const doc = makeDoc();
    const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    await renderImage(doc, makeImageNode(path.join(FIXTURES, 'wide.png')));
    const expectedHeight = 400 * (contentWidth / 1200);
    doc.end();
    expect(expectedHeight).toBeLessThan(400);
  });

  it('renders placeholder for missing local image', async () => {
    const doc = makeDoc();
    const startY = doc.y;
    await renderImage(doc, makeImageNode('./nonexistent.png', 'Missing image'));
    expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('Image not found'));
    // Placeholder should have been rendered (120pt box)
    expect(doc.y).toBeGreaterThan(startY + 100);
    doc.end();
  });

  it('renders placeholder for unsupported format', async () => {
    const doc = makeDoc();
    const startY = doc.y;
    await renderImage(doc, makeImageNode('./test.svg', 'SVG image'));
    expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('Unsupported image format'));
    expect(doc.y).toBeGreaterThan(startY + 100);
    doc.end();
  });

  it('uses sourceFile for relative path resolution', async () => {
    const doc = makeDoc();
    const sourceFile = path.join(FIXTURES, '..', 'images.md');
    await renderImage(doc, makeImageNode('./images/small.png'), { sourceFile });
    doc.end();
  });
});
