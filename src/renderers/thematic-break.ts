// PDFDocument type from PDFKit namespace (pdfkit uses export =)
type PDFDocument = PDFKit.PDFDocument;
import type { ThemeConfig } from '../themes/types.js';

const RULE_SPACING = 12;
const RULE_THICKNESS = 1;
const RULE_COLOR = '#cccccc';

/**
 * Render a horizontal rule (thematic break).
 */
export function renderThematicBreak(
  doc: PDFKit.PDFDocument,
  theme: ThemeConfig,
): void {
  const marginLeft = doc.page.margins.left;
  const pageWidth = doc.page.width;
  const marginRight = doc.page.margins.right;
  const y = doc.y + RULE_SPACING;

  doc
    .save()
    .moveTo(marginLeft, y)
    .lineTo(pageWidth - marginRight, y)
    .lineWidth(RULE_THICKNESS)
    .strokeColor(RULE_COLOR)
    .stroke()
    .restore();

  doc.y = y + RULE_SPACING;
}
