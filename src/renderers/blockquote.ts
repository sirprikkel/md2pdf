// PDFDocument type from PDFKit namespace (pdfkit uses export =)
type PDFDocument = PDFKit.PDFDocument;
import type { Blockquote, Content, PhrasingContent } from 'mdast';
import type { ThemeConfig } from '../themes/types.js';
import type { HeadingEntry } from '../core/types.js';
import { renderInlineChildren } from './inline.js';
import { getSharedLogger } from '../core/logger.js';

const logger = getSharedLogger();

export interface BlockRenderState {
  indentLeft: number;
  listDepth: number;
}

const BLOCKQUOTE_INDENT = 20;
const BLOCKQUOTE_BORDER_WIDTH = 3;
const BLOCKQUOTE_PADDING_Y = 6;

/**
 * Render a blockquote node with left border and indentation.
 * Supports nesting and inline formatting.
 */
export function renderBlockquote(
  doc: PDFKit.PDFDocument,
  node: Blockquote,
  theme: ThemeConfig,
  headings: HeadingEntry[],
  state: BlockRenderState = { indentLeft: 0, listDepth: 0 },
): void {
  const bqStyle = theme.blockquote;
  const borderColor = '#cccccc';
  const indent = state.indentLeft + BLOCKQUOTE_INDENT;
  const borderX = doc.page.margins.left + state.indentLeft + BLOCKQUOTE_BORDER_WIDTH / 2;

  // Top padding
  doc.y += BLOCKQUOTE_PADDING_Y;
  const startY = doc.y;

  for (const child of node.children) {
    switch (child.type) {
      case 'paragraph': {
        const savedX = doc.x;
        doc.x = doc.page.margins.left + indent;
        renderInlineChildren(doc, child.children as PhrasingContent[], {
          fontSize: bqStyle.fontSize ?? 11,
          color: bqStyle.color ?? '#555555',
          lineHeight: bqStyle.lineHeight ?? 1.5,
        });
        doc.x = savedX;
        break;
      }
      case 'blockquote':
        renderBlockquote(doc, child, theme, headings, {
          ...state,
          indentLeft: indent,
        });
        break;
      case 'list':
        // Deferred: import dynamically to avoid circular deps
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        renderListInBlockquote(doc, child as Content, theme, headings, {
          ...state,
          indentLeft: indent,
        });
        break;
      default:
        logger.warn(`Unsupported node type in blockquote: ${child.type}`);
        break;
    }
  }

  const endY = doc.y;

  // Draw left border
  doc
    .save()
    .moveTo(borderX, startY)
    .lineTo(borderX, endY)
    .lineWidth(BLOCKQUOTE_BORDER_WIDTH)
    .strokeColor(borderColor)
    .stroke()
    .restore();

  // Bottom padding
  doc.y += BLOCKQUOTE_PADDING_Y;
}

// Lazy import to break circular dependency with list.ts
let _renderList: typeof import('./list.js').renderList | null = null;

function renderListInBlockquote(
  doc: PDFKit.PDFDocument,
  node: Content,
  theme: ThemeConfig,
  headings: HeadingEntry[],
  state: BlockRenderState,
): void {
  if (!_renderList) {
    // Dynamic import workaround - we'll set this from pdf-renderer
    logger.warn('List in blockquote: list renderer not available');
    return;
  }
  _renderList(doc, node as import('mdast').List, theme, headings, state);
}

/** Register the list renderer to break circular dependency */
export function setListRenderer(fn: typeof import('./list.js').renderList): void {
  _renderList = fn;
}
