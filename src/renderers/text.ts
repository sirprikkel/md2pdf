// PDFDocument type from PDFKit namespace (pdfkit uses export =)
type PDFDocument = PDFKit.PDFDocument;
import type { PhrasingContent } from 'mdast';
import { renderInlineChildren } from './inline.js';

/** Extract plain text from mdast phrasing content nodes */
export function extractText(nodes: PhrasingContent[]): string {
  let result = '';
  for (const node of nodes) {
    switch (node.type) {
      case 'text':
        result += node.value;
        break;
      case 'strong':
      case 'emphasis':
      case 'delete':
        result += extractText(node.children as PhrasingContent[]);
        break;
      case 'inlineCode':
        result += node.value;
        break;
      case 'link':
        result += extractText(node.children as PhrasingContent[]);
        break;
      default:
        break;
    }
  }
  return result;
}

/** Render paragraph text to PDF with full inline formatting */
export function renderParagraphText(
  doc: PDFDocument,
  nodes: PhrasingContent[],
  options: { fontSize: number; color: string; lineHeight: number },
): void {
  renderInlineChildren(doc, nodes, options);
}
