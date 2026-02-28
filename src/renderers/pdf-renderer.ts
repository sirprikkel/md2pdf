import PDFDocument from 'pdfkit';
import type { Root, Content } from 'mdast';
import type { ConvertOptions, HeadingEntry } from '../core/types.js';
import { Logger } from '../core/logger.js';
import type { ThemeConfig } from '../themes/types.js';
import { DEFAULT_THEME } from '../themes/default-theme.js';
import { validatePageSize, resolveMargins } from '../document/page-layout.js';
import { renderHeading } from './heading.js';
import { renderParagraphText } from './text.js';
import { renderBlockquote, setListRenderer } from './blockquote.js';
import { renderThematicBreak } from './thematic-break.js';
import { renderList } from './list.js';
import { renderCodeBlock, type CodeBlockOptions } from './code-block.js';
import { renderTable } from './table.js';
import { renderImage } from './image.js';
import { renderToc, type TocEntry } from '../document/toc.js';
import { renderHeadersAndFooters, type HeaderFooterOptions } from '../document/header-footer.js';
import { registerFonts } from '../document/fonts.js';

// Wire up circular dependency
setListRenderer(renderList);

/** Options for the PDF renderer */
export interface PdfRenderOptions {
  /** Conversion options */
  convertOptions?: ConvertOptions;
  /** Theme to apply */
  theme?: ThemeConfig;
  /** Source file path for resolving relative paths (e.g., images) */
  sourceFile?: string;
  /** Parsed frontmatter metadata */
  frontmatter?: Record<string, unknown> | null;
}

/** Result from rendering */
export interface PdfRenderResult {
  /** The PDF as a Buffer */
  buffer: Buffer;
  /** Collected headings for TOC */
  headings: HeadingEntry[];
  /** Warnings collected during rendering */
  warnings: string[];
}

/**
 * Render a Markdown AST to a PDF buffer.
 * Walks the mdast tree and dispatches to node-specific renderers.
 */
export async function renderToPdf(
  ast: Root,
  options?: PdfRenderOptions,
): Promise<PdfRenderResult> {
  const theme = options?.theme ?? DEFAULT_THEME;
  const convertOpts = options?.convertOptions ?? {};
  const sourceFile = options?.sourceFile;
  const frontmatter = options?.frontmatter;
  const logger = new Logger({ verbose: convertOpts.verbose, quiet: convertOpts.quiet });
  const { size: pageSize, warning: pageSizeWarning } = validatePageSize(convertOpts.pageSize);
  if (pageSizeWarning) {
    logger.warn(pageSizeWarning, sourceFile ? { file: sourceFile } : undefined);
  }
  const margins = resolveMargins(convertOpts.margins);

  const doc = new PDFDocument({
    size: [pageSize.width, pageSize.height],
    margins,
    autoFirstPage: true,
    bufferPages: true,
  });

  // Register bundled fonts
  registerFonts(doc);

  // Set PDF metadata from frontmatter
  if (frontmatter) {
    if (typeof frontmatter.title === 'string') {
      doc.info.Title = frontmatter.title;
    }
    if (typeof frontmatter.author === 'string') {
      doc.info.Author = frontmatter.author;
    }
  }

  // Collect output chunks
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));

  const headings: HeadingEntry[] = [];

  // Walk top-level nodes — first pass: render all content
  for (const node of ast.children) {
    await renderNode(doc, node, theme, headings, convertOpts, sourceFile, logger);
  }

  // Second pass: if TOC is enabled, collect page numbers and prepend TOC
  if (convertOpts.toc && headings.length > 0) {
    // Collect page numbers for each heading by scanning buffered pages
    // Headings were collected in order during rendering; we need their page numbers.
    // Since we used bufferPages: true, we can now prepend TOC pages.
    const range = doc.bufferedPageRange();
    const contentPageCount = range.count;

    // Build TocEntries — we need page numbers for each heading.
    // We'll track heading positions by re-scanning. For now, assign page 1 to all
    // since PDFKit doesn't expose heading Y-positions retroactively.
    // Instead, we track page numbers during rendering via a pageNumber tracker.
    // NOTE: Since we can't retroactively get page numbers from buffered pages easily,
    // we use the headings array order and track pages during the content walk.
    // For a proper implementation, we enhance heading collection with page numbers.

    // For now we create TOC entries. Page numbers were tracked in the enhanced headings.
    const tocEntries: TocEntry[] = headings.map((h) => ({
      ...h,
      pageNumber: (h as HeadingEntry & { pageNumber?: number }).pageNumber ?? 1,
    }));

    // Add a new page at the end for TOC content, then we'll reorder
    doc.addPage();
    const tocPageIndex = range.start + contentPageCount; // index of the new TOC page
    doc.switchToPage(tocPageIndex);

    renderToc(doc, tocEntries, theme);

    // Count how many TOC pages were added
    const newRange = doc.bufferedPageRange();
    const tocPageCount = newRange.count - contentPageCount;

    // Reorder pages: move TOC pages to front
    // PDFKit's _pageBuffer allows reordering
    const pageBuffer = doc._pageBuffer;
    if (pageBuffer && Array.isArray(pageBuffer)) {
      // Extract TOC pages (last tocPageCount pages) and prepend
      const tocPages = pageBuffer.splice(contentPageCount, tocPageCount);
      pageBuffer.unshift(...tocPages);

      // Adjust page numbers in TOC entries to account for TOC pages
      for (const entry of tocEntries) {
        entry.pageNumber += tocPageCount;
      }
    }
  }

  // Third pass: render headers and footers on all pages
  const headerFooterOpts: HeaderFooterOptions = {
    headerText: convertOpts.header,
    footerText: convertOpts.footer,
    headerLogo: convertOpts.headerLogo,
    noHeader: convertOpts.noHeader,
    noFooter: convertOpts.noFooter,
    showPageNumbers: true,
    title: '',
  };
  // Only render if not both suppressed
  if (!headerFooterOpts.noHeader || !headerFooterOpts.noFooter) {
    renderHeadersAndFooters(doc, headerFooterOpts, theme);
  }

  // Finalize
  doc.end();

  // Wait for stream to finish
  const buffer = await new Promise<Buffer>((resolve) => {
    doc.on('end', () => {
      resolve(Buffer.concat(chunks));
    });
  });

  return { buffer, headings, warnings: [...logger.warnings] };
}

/** Render a single AST node */
async function renderNode(
  doc: PDFKit.PDFDocument,
  node: Content,
  theme: ThemeConfig,
  headings: HeadingEntry[],
  convertOpts: ConvertOptions = {},
  sourceFile?: string,
  logger?: Logger,
): Promise<void> {
  switch (node.type) {
    case 'heading':
      renderHeading(doc, node, theme, headings);
      break;
    case 'paragraph': {
      const pStyle = theme.paragraph;
      // Detect image-only paragraph: single child that is an image node
      if (
        node.children.length === 1 &&
        node.children[0].type === 'image'
      ) {
        const spacing = 8; // 8pt vertical spacing
        if (doc.y > 72) doc.y += spacing;
        await renderImage(doc, node.children[0] as import('mdast').Image, { sourceFile, imageTimeout: convertOpts.imageTimeout, logger });
        doc.y += spacing;
        break;
      }
      if (pStyle.marginTop && doc.y > 72) {
        doc.moveDown(pStyle.marginTop / (pStyle.fontSize ?? 11));
      }
      renderParagraphText(doc, node.children, {
        fontSize: pStyle.fontSize ?? 11,
        color: pStyle.color ?? '#1a1a1a',
        lineHeight: pStyle.lineHeight ?? 1.6,
      });
      if (pStyle.marginBottom) {
        doc.moveDown(pStyle.marginBottom / (pStyle.fontSize ?? 11));
      }
      break;
    }
    case 'code': {
      const codeOpts: CodeBlockOptions = { lineNumbers: convertOpts.lineNumbers ?? false };
      await renderCodeBlock(doc, node as import('mdast').Code, theme, codeOpts);
      break;
    }
    case 'blockquote':
      renderBlockquote(doc, node as import('mdast').Blockquote, theme, headings);
      break;
    case 'thematicBreak':
      renderThematicBreak(doc, theme);
      break;
    case 'list':
      renderList(doc, node as import('mdast').List, theme, headings);
      break;
    case 'table':
      renderTable(doc, node as import('mdast').Table, theme);
      break;
    default:
      // Silently skip unsupported nodes for now
      break;
  }
}
