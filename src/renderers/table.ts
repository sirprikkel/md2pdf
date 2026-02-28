// PDFDocument type from PDFKit namespace (pdfkit uses export =)
type PDFDocument = PDFKit.PDFDocument;
import { FONTS } from '../document/fonts.js';
import type { Table, TableRow, TableCell, AlignType, PhrasingContent } from 'mdast';
import type { ThemeConfig } from '../themes/types.js';
import { flattenInlineNodes, type TextFragment } from './inline.js';
import { getSharedLogger } from '../core/logger.js';

const logger = getSharedLogger();

/** Table style constants */
const TABLE_DEFAULTS = {
  cellPadding: 6,
  minColumnWidth: 40,
  borderColor: '#cccccc',
  borderWidth: 0.5,
  headerBorderWidth: 1,
  headerBgColor: '#f0f0f0',
  fontSize: 10,
  lineHeight: 1.4,
  marginTop: 8,
  marginBottom: 8,
};

/** Render a GFM table node to PDF */
export function renderTable(
  doc: PDFKit.PDFDocument,
  node: Table,
  theme: ThemeConfig,
): void {
  const rows = node.children as TableRow[];
  if (rows.length === 0) return;

  const align: (AlignType | null)[] = node.align ?? [];
  const headerRow = rows[0];
  const dataRows = rows.slice(1);

  // Determine column count from max across all rows
  let colCount = 0;
  for (const row of rows) {
    if (row.children.length > colCount) colCount = row.children.length;
  }
  if (colCount === 0) return;

  // Normalize: ensure align array matches colCount
  while (align.length < colCount) align.push(null);

  const fontSize = TABLE_DEFAULTS.fontSize;
  const padding = TABLE_DEFAULTS.cellPadding;
  const contentWidth = getContentWidth(doc);

  // Calculate column widths
  const colWidths = calculateColumnWidths(doc, rows, colCount, fontSize, padding, contentWidth);

  // Spacing before table
  if (doc.y > (doc.page.margins?.top ?? 72)) {
    doc.y += TABLE_DEFAULTS.marginTop;
  }

  const startX = doc.page.margins?.left ?? 72;

  // Render header
  renderRow(doc, headerRow, colWidths, align, colCount, startX, fontSize, padding, true, theme);

  // Render data rows
  for (const row of dataRows) {
    const rowHeight = measureRowHeight(doc, row, colWidths, colCount, fontSize, padding);
    // Check page break
    if (doc.y + rowHeight > doc.page.height - (doc.page.margins?.bottom ?? 72)) {
      doc.addPage();
      // Repeat header on new page
      renderRow(doc, headerRow, colWidths, align, colCount, startX, fontSize, padding, true, theme);
    }
    renderRow(doc, row, colWidths, align, colCount, startX, fontSize, padding, false, theme);
  }

  // Spacing after table
  doc.y += TABLE_DEFAULTS.marginBottom;
}

/** Get content width from document */
function getContentWidth(doc: PDFKit.PDFDocument): number {
  const margins = doc.page.margins as { left: number; right: number } | undefined;
  const left = margins?.left ?? 72;
  const right = margins?.right ?? 72;
  return doc.page.width - left - right;
}

/** Calculate proportional column widths */
export function calculateColumnWidths(
  doc: PDFKit.PDFDocument,
  rows: TableRow[],
  colCount: number,
  fontSize: number,
  padding: number,
  contentWidth: number,
): number[] {
  // Measure max content width per column
  const maxWidths = new Array<number>(colCount).fill(0);

  doc.save();
  doc.font(FONTS.regular).fontSize(fontSize);

  for (const row of rows) {
    for (let c = 0; c < colCount; c++) {
      const cell = row.children[c] as TableCell | undefined;
      if (!cell) continue;
      const text = extractCellText(cell);
      const w = doc.widthOfString(text) + padding * 2;
      if (w > maxWidths[c]) maxWidths[c] = w;
    }
  }
  doc.restore();

  // Apply minimum width
  for (let c = 0; c < colCount; c++) {
    if (maxWidths[c] < TABLE_DEFAULTS.minColumnWidth) {
      maxWidths[c] = TABLE_DEFAULTS.minColumnWidth;
    }
  }

  // Scale to fit content width if needed
  const totalWidth = maxWidths.reduce((a, b) => a + b, 0);
  if (totalWidth > contentWidth) {
    const scale = contentWidth / totalWidth;
    for (let c = 0; c < colCount; c++) {
      maxWidths[c] = Math.max(TABLE_DEFAULTS.minColumnWidth, maxWidths[c] * scale);
    }
    // Re-scale if minWidth enforcement exceeded budget
    const newTotal = maxWidths.reduce((a, b) => a + b, 0);
    if (newTotal > contentWidth) {
      const s2 = contentWidth / newTotal;
      for (let c = 0; c < colCount; c++) {
        maxWidths[c] *= s2;
      }
    }
  }

  return maxWidths;
}

/** Extract plain text from a table cell */
function extractCellText(cell: TableCell): string {
  let text = '';
  for (const child of cell.children as PhrasingContent[]) {
    text += extractNodeText(child);
  }
  return text;
}

function extractNodeText(node: PhrasingContent): string {
  if ('value' in node && typeof node.value === 'string') return node.value;
  if ('children' in node && Array.isArray(node.children)) {
    return (node.children as PhrasingContent[]).map(extractNodeText).join('');
  }
  return '';
}

/** Measure the height of a row */
function measureRowHeight(
  doc: PDFKit.PDFDocument,
  row: TableRow,
  colWidths: number[],
  colCount: number,
  fontSize: number,
  padding: number,
): number {
  let maxH = fontSize + padding * 2;
  doc.save();
  doc.font(FONTS.regular).fontSize(fontSize);
  for (let c = 0; c < colCount; c++) {
    const cell = row.children[c] as TableCell | undefined;
    if (!cell) continue;
    const text = extractCellText(cell);
    const cellContentWidth = colWidths[c] - padding * 2;
    const h = doc.heightOfString(text, { width: Math.max(cellContentWidth, 10) }) + padding * 2;
    if (h > maxH) maxH = h;
  }
  doc.restore();
  return maxH;
}

/** Render a single table row */
function renderRow(
  doc: PDFKit.PDFDocument,
  row: TableRow,
  colWidths: number[],
  align: (AlignType | null)[],
  colCount: number,
  startX: number,
  fontSize: number,
  padding: number,
  isHeader: boolean,
  theme: ThemeConfig,
): void {
  // Measure row height
  const rowHeight = measureRowHeight(doc, row, colWidths, colCount, fontSize, padding);

  let x = startX;
  const y = doc.y;

  // Draw cell backgrounds and borders
  for (let c = 0; c < colCount; c++) {
    const w = colWidths[c];

    // Background
    if (isHeader) {
      doc.save();
      doc.rect(x, y, w, rowHeight).fill(TABLE_DEFAULTS.headerBgColor);
      doc.restore();
    }

    // Border
    const bw = isHeader ? TABLE_DEFAULTS.headerBorderWidth : TABLE_DEFAULTS.borderWidth;
    doc.save();
    doc.lineWidth(bw).strokeColor(TABLE_DEFAULTS.borderColor);
    doc.rect(x, y, w, rowHeight).stroke();
    doc.restore();

    x += w;
  }

  // Draw cell content
  x = startX;
  for (let c = 0; c < colCount; c++) {
    const w = colWidths[c];
    const cell = row.children[c] as TableCell | undefined;

    if (cell && cell.children.length > 0) {
      const cellContentWidth = w - padding * 2;
      const cellX = x + padding;
      const cellY = y + padding;

      // Determine alignment
      const a = align[c] ?? 'left';
      const pdfAlign = a === 'center' ? 'center' : a === 'right' ? 'right' : 'left';

      // Render inline content
      const fontName = isHeader ? FONTS.bold : FONTS.regular;
      const color = theme.paragraph.color ?? '#1a1a1a';

      // Use fragments for inline formatting
      const fragments = flattenInlineNodes(
        cell.children as PhrasingContent[],
        { bold: isHeader, italic: false },
        color,
      );

      if (fragments.length > 0) {
        renderFragmentsInCell(doc, fragments, cellX, cellY, cellContentWidth, fontSize, pdfAlign);
      }
    }

    x += w;
  }

  // Move doc.y past this row
  doc.y = y + rowHeight;
  // Reset x position
  doc.x = startX;
}

/** Render text fragments within a cell boundary */
function renderFragmentsInCell(
  doc: PDFKit.PDFDocument,
  fragments: TextFragment[],
  x: number,
  y: number,
  width: number,
  fontSize: number,
  align: string,
): void {
  // For simplicity, render all fragments as a single text call per fragment
  // PDFKit's continued text within a positioned box
  for (let i = 0; i < fragments.length; i++) {
    const frag = fragments[i];
    const isLast = i === fragments.length - 1;
    const fs = frag.isCode ? Math.max(fontSize - 1, 8) : fontSize;

    doc.font(frag.font).fontSize(fs).fillColor(frag.color);

    const textOpts: PDFKit.Mixins.TextOptions = {
      continued: !isLast,
      width,
      align: align as 'left' | 'center' | 'right',
      underline: frag.underline,
      strike: frag.strike,
      lineBreak: true,
    };

    if (frag.link) {
      textOpts.link = frag.link;
    }

    if (i === 0) {
      doc.text(frag.text, x, y, textOpts);
    } else {
      doc.text(frag.text, textOpts);
    }
  }
}
