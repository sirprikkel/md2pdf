import path from 'node:path';
import { access } from 'node:fs/promises';
// PDFDocument type from PDFKit namespace (pdfkit uses export =)
type PDFDocument = PDFKit.PDFDocument;
import type { Image } from 'mdast';
import { Logger, getSharedLogger, type SourceContext } from '../core/logger.js';
import { DEFAULT_MARGINS } from '../document/page-layout.js';
import { isRemoteUrl, fetchRemoteImage } from './remote-image.js';

const defaultLogger = getSharedLogger();

/** Supported image formats for PDFKit */
const SUPPORTED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg']);

/** Options for image rendering */
export interface ImageRenderOptions {
  /** Source file path for resolving relative image paths */
  sourceFile?: string;
  /** Timeout for remote image fetches in milliseconds (default 10000) */
  imageTimeout?: number;
  /** Logger instance for collecting warnings */
  logger?: Logger;
}

/**
 * Resolve an image path relative to the source file or cwd.
 */
export function resolveImagePath(url: string, sourceFile?: string): string {
  if (path.isAbsolute(url)) {
    return url;
  }
  const baseDir = sourceFile ? path.dirname(sourceFile) : process.cwd();
  return path.resolve(baseDir, url);
}

/**
 * Check if a file extension is a supported image format.
 */
export function isSupportedImageFormat(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return SUPPORTED_EXTENSIONS.has(ext);
}

/**
 * Render a placeholder box for a missing or failed image.
 * Shows a bordered box with a broken-image indicator and alt text.
 */
export function renderImagePlaceholder(
  doc: PDFKit.PDFDocument,
  altText: string,
  contentWidth: number,
): void {
  const boxHeight = 120;
  const page = doc.page;
  const pageBottom = page.height - page.margins.bottom;
  const leftMargin = page.margins.left;

  // Page break if placeholder won't fit
  if (doc.y + boxHeight > pageBottom) {
    doc.addPage();
  }

  const boxY = doc.y;

  // Draw bordered rectangle with light gray fill
  doc.save();
  doc.rect(leftMargin, boxY, contentWidth, boxHeight)
    .lineWidth(1)
    .fillAndStroke('#f0f0f0', '#cccccc');

  // Broken image indicator centered in upper portion
  doc.fontSize(14)
    .fillColor('#999999')
    .text('✕', leftMargin, boxY + 20, {
      width: contentWidth,
      align: 'center',
    });

  // Alt text (or URL fallback) centered below indicator
  const displayText = altText || '(image)';
  doc.fontSize(9)
    .fillColor('#666666')
    .text(displayText, leftMargin, boxY + 50, {
      width: contentWidth,
      align: 'center',
    });

  doc.restore();

  // Move cursor below the placeholder
  doc.y = boxY + boxHeight;
}

/**
 * Render an image node to the PDF document.
 * Handles local and remote images, path resolution, scaling, page breaks,
 * and renders placeholders for failures.
 */
export async function renderImage(
  doc: PDFKit.PDFDocument,
  node: Image,
  options?: ImageRenderOptions,
): Promise<void> {
  const url = node.url;
  const altText = node.alt ?? '';
  const page = doc.page;
  const contentWidth = page.width - page.margins.left - page.margins.right;
  const logger = options?.logger ?? defaultLogger;
  const ctx: SourceContext | undefined = (options?.sourceFile || node.position?.start.line)
    ? { file: options?.sourceFile, line: node.position?.start.line }
    : undefined;

  // Handle remote URLs
  if (isRemoteUrl(url)) {
    const buffer = await fetchRemoteImage(url, options?.imageTimeout, logger, ctx);
    if (!buffer) {
      renderImagePlaceholder(doc, altText || url, contentWidth);
      return;
    }
    try {
      renderImageBuffer(doc, buffer, contentWidth);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      logger.warn(`Failed to render remote image ${url}: ${message}`, ctx);
      renderImagePlaceholder(doc, altText || url, contentWidth);
    }
    return;
  }

  // Handle local images
  const resolvedPath = resolveImagePath(url, options?.sourceFile);

  // Check supported format
  if (!isSupportedImageFormat(resolvedPath)) {
    logger.warn(`Unsupported image format: ${resolvedPath}`, ctx);
    renderImagePlaceholder(doc, altText || url, contentWidth);
    return;
  }

  // Check file exists
  try {
    await access(resolvedPath);
  } catch {
    logger.warn(`Image not found: ${resolvedPath}`, ctx);
    renderImagePlaceholder(doc, altText || url, contentWidth);
    return;
  }

  try {
    // Open image to get dimensions
    const img = doc.openImage(resolvedPath);
    renderImageFromOpened(doc, img, contentWidth);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn(`Failed to render image ${resolvedPath}: ${message}`, ctx);
    renderImagePlaceholder(doc, altText || url, contentWidth);
  }
}

/**
 * Render an image buffer to the PDF (used for remote images).
 */
function renderImageBuffer(
  doc: PDFKit.PDFDocument,
  buffer: Buffer,
  contentWidth: number,
): void {
  const img = doc.openImage(buffer);
  renderImageFromOpened(doc, img, contentWidth);
}

/**
 * Render an already-opened PDFKit image with scaling and page break logic.
 */
function renderImageFromOpened(
  doc: PDFKit.PDFDocument,
  img: PDFKit.PDFImage,
  contentWidth: number,
): void {
  const imgWidth = img.width;
  const imgHeight = img.height;
  const page = doc.page;
  const pageBottom = page.height - page.margins.bottom;

  // Scale if wider than content area; never scale up
  let renderWidth = imgWidth;
  let renderHeight = imgHeight;
  if (imgWidth > contentWidth) {
    const scale = contentWidth / imgWidth;
    renderWidth = contentWidth;
    renderHeight = imgHeight * scale;
  }

  // Page break if image won't fit
  if (doc.y + renderHeight > pageBottom) {
    doc.addPage();
  }

  // Render the image
  doc.image(img as unknown as string, doc.page.margins.left, doc.y, {
    width: renderWidth,
    height: renderHeight,
  });

  // Move cursor below the image
  doc.y += renderHeight;
}
