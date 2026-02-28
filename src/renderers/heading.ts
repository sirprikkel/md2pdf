// PDFDocument type from PDFKit namespace (pdfkit uses export =)
type PDFDocument = PDFKit.PDFDocument;
import type { Heading } from 'mdast';
import type { HeadingEntry } from '../core/types.js';
import type { ThemeConfig, HeadingStyleKey } from '../themes/types.js';
import { extractText } from './text.js';
import { renderInlineChildren } from './inline.js';

/** Get the theme style key for a heading depth */
function headingStyleKey(depth: number): HeadingStyleKey {
  const clamped = Math.max(1, Math.min(6, depth));
  return `heading${clamped}` as HeadingStyleKey;
}

/** Render a heading node and collect it for TOC */
export function renderHeading(
  doc: PDFDocument,
  node: Heading,
  theme: ThemeConfig,
  headings: HeadingEntry[],
): void {
  const style = theme[headingStyleKey(node.depth)];
  const text = extractText(node.children);
  const id = text.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '');

  // Track current page number for TOC
  const range = doc.bufferedPageRange?.() ?? { start: 0, count: 1 };
  const pageNumber = range.count;

  // Collect for TOC (with page number)
  const entry: HeadingEntry & { pageNumber: number } = { depth: node.depth, text, id, pageNumber };
  headings.push(entry);

  // Add named destination for TOC links
  doc.addNamedDestination(id);

  // Apply spacing
  if (style.marginTop && doc.y > 72) {
    doc.moveDown(style.marginTop / (style.fontSize ?? 12));
  }

  // Render with inline formatting support
  renderInlineChildren(doc, node.children, {
    fontSize: style.fontSize ?? 12,
    color: style.color ?? '#000000',
    lineHeight: style.lineHeight ?? 1.2,
  });

  // Bottom spacing
  if (style.marginBottom) {
    doc.moveDown(style.marginBottom / (style.fontSize ?? 12));
  }
}
