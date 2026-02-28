// PDFDocument type from PDFKit namespace (pdfkit uses export =)
type PDFDocument = PDFKit.PDFDocument;
import { FONTS } from './fonts.js';
import type { HeadingEntry } from '../core/types.js';
import type { ThemeConfig } from '../core/types.js';

/** TOC entry with page number */
export interface TocEntry extends HeadingEntry {
  pageNumber: number;
}

/** Indentation per heading level in points */
const INDENT_PER_LEVEL = 20;

/** Dot leader character */
const DOT_LEADER = '.';

/**
 * Render a Table of Contents page at the current position in the document.
 * Should be called after all content is rendered (two-pass approach)
 * so that page numbers are known.
 */
export function renderToc(
  doc: PDFDocument,
  entries: TocEntry[],
  theme: ThemeConfig,
): void {
  if (entries.length === 0) return;

  // Render TOC title using heading1 style
  const titleStyle = theme.heading1;
  doc.font(FONTS.bold)
    .fontSize(titleStyle.fontSize ?? 24)
    .fillColor(titleStyle.color ?? '#000000')
    .text('Table of Contents', {
      align: 'left',
    });

  // Spacing after title
  doc.moveDown(1.5);

  const pageWidth = (doc.page.width ?? 595) - (doc.page.margins?.left ?? 72) - (doc.page.margins?.right ?? 72);
  const entryFontSize = theme.paragraph.fontSize ?? 11;
  const lineHeight = theme.paragraph.lineHeight ?? 1.6;

  for (const entry of entries) {
    const indent = (entry.depth - 1) * INDENT_PER_LEVEL;
    const availableWidth = pageWidth - indent;

    // Check if we need a new page
    const lineSpace = entryFontSize * lineHeight + 4;
    if (doc.y + lineSpace > doc.page.height - (doc.page.margins?.bottom ?? 72)) {
      doc.addPage();
    }

    // Set font based on depth
    const isBold = entry.depth <= 2;
    doc.font(isBold ? FONTS.bold : FONTS.regular)
      .fontSize(entryFontSize)
      .fillColor(theme.paragraph.color ?? '#1a1a1a');

    // Measure text and page number
    const pageNumText = String(entry.pageNumber);
    const pageNumWidth = doc.widthOfString(pageNumText);
    const textWidth = doc.widthOfString(entry.text);
    const dotsSpace = availableWidth - textWidth - pageNumWidth - 10;

    const x = (doc.page.margins?.left ?? 72) + indent;
    const y = doc.y;

    // Render entry text with link
    doc.text(entry.text, x, y, {
      width: availableWidth - pageNumWidth - 10,
      continued: false,
      link: null, // We'll add goTo separately
    });

    // Add clickable link area
    doc.goTo(x, y - 2, availableWidth, entryFontSize + 4, entry.id);

    // Render dot leaders
    if (dotsSpace > 10) {
      const dotWidth = doc.widthOfString(DOT_LEADER + ' ');
      const numDots = Math.floor(dotsSpace / dotWidth);
      const dotsStr = (DOT_LEADER + ' ').repeat(Math.max(0, numDots));
      const dotsX = x + textWidth + 4;
      doc.font(FONTS.regular)
        .fontSize(entryFontSize)
        .fillColor('#999999')
        .text(dotsStr, dotsX, y, {
          width: dotsSpace,
          continued: false,
        });
    }

    // Render page number right-aligned
    const pageNumX = x + availableWidth - pageNumWidth;
    doc.font(isBold ? FONTS.bold : FONTS.regular)
      .fontSize(entryFontSize)
      .fillColor(theme.paragraph.color ?? '#1a1a1a')
      .text(pageNumText, pageNumX, y, {
        width: pageNumWidth + 1,
        continued: false,
      });

    // Move Y position down (since we used explicit positioning, update doc.y)
    doc.y = y + entryFontSize * lineHeight + 2;
  }
}
