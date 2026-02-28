// PDFDocument type from PDFKit namespace (pdfkit uses export =)
type PDFDocument = PDFKit.PDFDocument;
import { FONTS } from './fonts.js';
import { getSharedLogger } from '../core/logger.js';
import type { ThemeConfig } from '../core/types.js';

/** Options for header/footer rendering */
export interface HeaderFooterOptions {
  /** Header text template (supports {page}, {pages}, {title}) */
  headerText?: string;
  /** Footer text template (supports {page}, {pages}, {title}) */
  footerText?: string;
  /** Path to header logo image */
  headerLogo?: string;
  /** Skip header/footer on first page */
  skipFirstPage?: boolean;
  /** Show page numbers (default true) */
  showPageNumbers?: boolean;
  /** Suppress header entirely */
  noHeader?: boolean;
  /** Suppress footer entirely */
  noFooter?: boolean;
  /** Document title for {title} substitution */
  title?: string;
}

/** Font size for header/footer text */
const HF_FONT_SIZE = 9;
/** Color for header/footer text */
const HF_COLOR = '#666666';
/** Max height for header logo in points */
const LOGO_MAX_HEIGHT = 30;

/**
 * Substitute template variables in header/footer text.
 */
export function substituteTemplateVars(
  template: string,
  page: number,
  totalPages: number,
  title: string,
): string {
  return template
    .replace(/\{page\}/g, String(page))
    .replace(/\{pages\}/g, String(totalPages))
    .replace(/\{title\}/g, title);
}

/**
 * Render headers and footers on all buffered pages.
 * Must be called after all content (including TOC) is rendered,
 * but before doc.end().
 */
export function renderHeadersAndFooters(
  doc: PDFDocument,
  options: HeaderFooterOptions,
  theme: ThemeConfig,
): void {
  const range = doc.bufferedPageRange();
  const totalPages = range.count;
  const title = options.title ?? '';

  for (let i = range.start; i < range.start + range.count; i++) {
    const pageNum = i - range.start + 1;
    const isFirstPage = pageNum === 1;

    if (options.skipFirstPage && isFirstPage) continue;

    doc.switchToPage(i);

    const pageWidth = doc.page.width;
    const leftMargin = doc.page.margins?.left ?? 72;
    const rightMargin = doc.page.margins?.right ?? 72;
    const contentWidth = pageWidth - leftMargin - rightMargin;

    // Render header
    if (!options.noHeader) {
      const headerY = 25;

      if (options.headerLogo) {
        renderHeaderLogo(doc, options.headerLogo, LOGO_MAX_HEIGHT, leftMargin, headerY);
      }

      if (options.headerText) {
        const text = substituteTemplateVars(options.headerText, pageNum, totalPages, title);
        // Save and restore state
        doc.save();
        doc.font(FONTS.regular)
          .fontSize(HF_FONT_SIZE)
          .fillColor(HF_COLOR);
        doc.text(text, leftMargin, headerY, {
          width: contentWidth,
          align: 'center',
          lineBreak: false,
        });
        doc.restore();
      }
    }

    // Render footer
    if (!options.noFooter) {
      const footerY = doc.page.height - 40;

      if (options.footerText) {
        const text = substituteTemplateVars(options.footerText, pageNum, totalPages, title);
        doc.save();
        doc.font(FONTS.regular)
          .fontSize(HF_FONT_SIZE)
          .fillColor(HF_COLOR);
        doc.text(text, leftMargin, footerY, {
          width: contentWidth,
          align: 'center',
          lineBreak: false,
        });
        doc.restore();
      } else if (options.showPageNumbers !== false) {
        // Default: "Page X of Y" right-aligned
        const text = `Page ${pageNum} of ${totalPages}`;
        doc.save();
        doc.font(FONTS.regular)
          .fontSize(HF_FONT_SIZE)
          .fillColor(HF_COLOR);
        doc.text(text, leftMargin, footerY, {
          width: contentWidth,
          align: 'right',
          lineBreak: false,
        });
        doc.restore();
      }
    }
  }
}

/**
 * Render a logo image in the header area.
 */
export function renderHeaderLogo(
  doc: PDFDocument,
  logoPath: string,
  maxHeight: number,
  x: number,
  y: number,
): void {
  try {
    doc.image(logoPath, x, y, { height: maxHeight });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    getSharedLogger().warn(`Failed to load header logo ${logoPath}: ${message}`);
  }
}
