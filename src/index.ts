import { parseMarkdownWithFrontmatter as _parseMarkdownWithFrontmatter } from './core/parser.js';
import { renderToPdf as _renderToPdf } from './renderers/pdf-renderer.js';
import type { ConvertOptions } from './core/types.js';

export { parseMarkdown, parseMarkdownWithFrontmatter } from './core/parser.js';
export { Md2pdfError } from './core/errors.js';
export { Logger, getSharedLogger, configureSharedLogger } from './core/logger.js';
export { renderToPdf } from './renderers/pdf-renderer.js';
export { renderImage, resolveImagePath, isSupportedImageFormat, renderImagePlaceholder } from './renderers/image.js';
export { fetchRemoteImage, isRemoteUrl } from './renderers/remote-image.js';
export { DEFAULT_THEME } from './themes/default-theme.js';
export { FONTS, FONT_PATHS, registerFonts } from './document/fonts.js';
export { getPageSize, getContentWidth, getContentHeight, validatePageSize, resolveMargins, DEFAULT_MARGINS, DEFAULT_PAGE_SIZE, PAGE_SIZES } from './document/page-layout.js';
export type { PageDimensions } from './document/page-layout.js';
export type {
  ConvertOptions,
  RenderContext,
  ParseResult,
  PageMargins,
  HeadingEntry,
} from './core/types.js';
export type { ErrorContext } from './core/errors.js';
export type { ThemeConfig, ElementStyle, HeadingStyleKey } from './core/types.js';
export type { PdfRenderOptions, PdfRenderResult } from './renderers/pdf-renderer.js';
export { run, main } from './cli/index.js';

/**
 * Convert a Markdown string to a PDF buffer.
 * This is the primary public API — chains parseMarkdown() → renderToPdf().
 *
 * Accepts a full ConvertOptions object for programmatic use.
 * Note: config file discovery is not included — that is the CLI's responsibility.
 * Pass resolved options directly.
 */
export async function convert(input: string, options?: ConvertOptions): Promise<Buffer> {
  const { ast, frontmatter } = _parseMarkdownWithFrontmatter(input);
  const result = await _renderToPdf(ast, { convertOptions: options, frontmatter });
  return result.buffer;
}
