// PDFDocument type from PDFKit namespace (pdfkit uses export =)
type PDFDocument = PDFKit.PDFDocument;
import { FONTS } from '../document/fonts.js';
import type { List, ListItem, Content, PhrasingContent } from 'mdast';
import type { ThemeConfig } from '../themes/types.js';
import type { HeadingEntry } from '../core/types.js';
import type { BlockRenderState } from './blockquote.js';
import { renderBlockquote } from './blockquote.js';
import { renderInlineChildren } from './inline.js';
import { getSharedLogger } from '../core/logger.js';

const logger = getSharedLogger();

const BULLET_CHARS = ['•', '◦', '▪'];
const LIST_INDENT = 20;
const BULLET_WIDTH = 12;
const MAX_LIST_DEPTH = 6;

function getBullet(depth: number): string {
  return BULLET_CHARS[Math.min(depth, BULLET_CHARS.length - 1)]!;
}

/**
 * Render a list (ordered or unordered) with nesting support.
 */
export function renderList(
  doc: PDFKit.PDFDocument,
  node: List,
  theme: ThemeConfig,
  headings: HeadingEntry[],
  state: BlockRenderState = { indentLeft: 0, listDepth: 0 },
): void {
  const ordered = node.ordered ?? false;
  const start = node.start ?? 1;
  const depth = state.listDepth;

  if (depth > MAX_LIST_DEPTH) {
    logger.warn('List nesting exceeds 6 levels, indentation capped');
  }

  const effectiveDepth = Math.min(depth, MAX_LIST_DEPTH);
  const indent = state.indentLeft + LIST_INDENT;

  node.children.forEach((item: ListItem, index: number) => {
    renderListItem(doc, item, theme, headings, {
      indentLeft: indent,
      listDepth: depth + 1,
    }, ordered, start + index, effectiveDepth);
  });
}

function renderListItem(
  doc: PDFKit.PDFDocument,
  node: ListItem,
  theme: ThemeConfig,
  headings: HeadingEntry[],
  state: BlockRenderState,
  ordered: boolean,
  number: number,
  bulletDepth: number,
): void {
  const pStyle = theme.paragraph;
  const fontSize = pStyle.fontSize ?? 11;
  const color = pStyle.color ?? '#1a1a1a';
  const lineHeight = pStyle.lineHeight ?? 1.6;
  const bulletX = doc.page.margins.left + state.indentLeft - LIST_INDENT;
  const textX = doc.page.margins.left + state.indentLeft;

  const isTaskItem = node.checked === true || node.checked === false;

  if (isTaskItem) {
    // Draw checkbox
    const taskStyle = theme.taskList ?? {};
    const cbSize = taskStyle.checkboxSize ?? 8;
    const cbY = doc.y + (fontSize * lineHeight - cbSize) / 2;
    const cbX = bulletX;

    if (node.checked) {
      // Checked: filled rect + white checkmark
      const fillColor = taskStyle.checkedFill ?? '#2563eb';
      doc.save();
      doc.rect(cbX, cbY, cbSize, cbSize).fill(fillColor);
      // Draw checkmark
      const cmColor = taskStyle.checkmarkColor ?? '#ffffff';
      doc.strokeColor(cmColor).lineWidth(1.2);
      doc.moveTo(cbX + cbSize * 0.2, cbY + cbSize * 0.5)
        .lineTo(cbX + cbSize * 0.45, cbY + cbSize * 0.75)
        .lineTo(cbX + cbSize * 0.8, cbY + cbSize * 0.25)
        .stroke();
      doc.restore();
    } else {
      // Unchecked: empty rect
      const borderColor = taskStyle.uncheckedBorder ?? '#4a4a4a';
      doc.save();
      doc.rect(cbX, cbY, cbSize, cbSize).lineWidth(1).strokeColor(borderColor).stroke();
      doc.restore();
    }

    // Set font for content (no marker text needed)
    doc.font(FONTS.regular).fontSize(fontSize).fillColor(color);
  } else {
    // Draw bullet/number
    const marker = ordered ? `${number}.` : getBullet(bulletDepth);
    doc.font(FONTS.regular).fontSize(fontSize).fillColor(color);
    doc.text(marker, bulletX, doc.y, {
      continued: false,
      width: BULLET_WIDTH + 4,
      align: ordered ? 'right' : 'left',
    });

    // Move back up to same line for content
    const markerHeight = doc.currentLineHeight() * lineHeight;
    doc.y -= markerHeight;
  }

  // Render children
  let isFirst = true;
  for (const child of node.children) {
    switch (child.type) {
      case 'paragraph': {
        const savedX = doc.x;
        doc.x = textX;
        if (!isFirst) {
          // Continuation paragraph — small spacing
          doc.y += 2;
        }
        renderInlineChildren(doc, child.children as PhrasingContent[], {
          fontSize,
          color,
          lineHeight,
        });
        doc.x = savedX;
        isFirst = false;
        break;
      }
      case 'list':
        renderList(doc, child as List, theme, headings, state);
        break;
      case 'blockquote':
        renderBlockquote(doc, child as Content & { type: 'blockquote'; children: Content[] }, theme, headings, state);
        break;
      default:
        logger.warn(`Unsupported node type in list item: ${child.type}`);
        break;
    }
  }
}
