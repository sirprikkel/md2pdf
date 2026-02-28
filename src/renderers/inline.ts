// PDFDocument type from PDFKit namespace (pdfkit uses export =)
type PDFDocument = PDFKit.PDFDocument;
import type { PhrasingContent } from 'mdast';
import { getSharedLogger } from '../core/logger.js';
import { FONTS } from '../document/fonts.js';

const logger = getSharedLogger();

/** Style state for inline rendering */
interface InlineStyle {
  bold: boolean;
  italic: boolean;
}

/** Resolve font name from style state */
function resolveFont(style: InlineStyle, mono = false): string {
  if (mono) return FONTS.mono;
  if (style.bold && style.italic) return FONTS.boldItalic;
  if (style.bold) return FONTS.bold;
  if (style.italic) return FONTS.italic;
  return FONTS.regular;
}

/** A flat text fragment with its styling */
export interface TextFragment {
  text: string;
  font: string;
  color: string;
  underline: boolean;
  strike: boolean;
  link?: string;
  isCode: boolean;
}

/** Flatten inline AST nodes into styled fragments */
export function flattenInlineNodes(
  nodes: PhrasingContent[],
  style: InlineStyle = { bold: false, italic: false },
  color = '#1a1a1a',
  linkUrl?: string,
): TextFragment[] {
  const fragments: TextFragment[] = [];

  for (const node of nodes) {
    switch (node.type) {
      case 'text':
        fragments.push({
          text: node.value,
          font: resolveFont(style),
          color,
          underline: !!linkUrl,
          strike: false,
          link: linkUrl,
          isCode: false,
        });
        break;

      case 'strong':
        fragments.push(
          ...flattenInlineNodes(
            node.children as PhrasingContent[],
            { ...style, bold: true },
            color,
            linkUrl,
          ),
        );
        break;

      case 'emphasis':
        fragments.push(
          ...flattenInlineNodes(
            node.children as PhrasingContent[],
            { ...style, italic: true },
            color,
            linkUrl,
          ),
        );
        break;

      case 'inlineCode':
        fragments.push({
          text: node.value,
          font: FONTS.mono,
          color: '#1a1a1a',
          underline: false,
          strike: false,
          isCode: true,
        });
        break;

      case 'link': {
        const url = node.url || undefined;
        if (!url) {
          logger.warn('Link node missing URL, rendering as plain text');
        }
        fragments.push(
          ...flattenInlineNodes(
            node.children as PhrasingContent[],
            style,
            url ? '#2563eb' : color,
            url,
          ),
        );
        break;
      }

      case 'delete':
        for (const frag of flattenInlineNodes(
          node.children as PhrasingContent[],
          style,
          color,
          linkUrl,
        )) {
          fragments.push({ ...frag, strike: true });
        }
        break;

      default:
        logger.warn(`Unknown inline node type: ${node.type}, rendering as text`);
        if ('value' in node && typeof node.value === 'string') {
          fragments.push({
            text: node.value,
            font: resolveFont(style),
            color,
            underline: false,
            strike: false,
            isCode: false,
          });
        }
        break;
    }
  }

  return fragments;
}

/** Render inline children to PDF using continued text */
export function renderInlineChildren(
  doc: PDFDocument,
  nodes: PhrasingContent[],
  options: { fontSize: number; color: string; lineHeight: number },
): void {
  const fragments = flattenInlineNodes(nodes, { bold: false, italic: false }, options.color);

  if (fragments.length === 0) return;

  const lineGap = (options.lineHeight - 1) * options.fontSize;

  for (let i = 0; i < fragments.length; i++) {
    const frag = fragments[i];
    const isLast = i === fragments.length - 1;
    const continued = !isLast;

    const fontSize = frag.isCode ? Math.max(options.fontSize - 1, 8) : options.fontSize;

    doc.font(frag.font).fontSize(fontSize).fillColor(frag.color);

    // For inline code, draw background
    if (frag.isCode) {
      const textWidth = doc.widthOfString(frag.text);
      const textHeight = doc.currentLineHeight();
      const padding = 2;
      const x = doc.x;
      const y = doc.y;

      // Draw background rect
      doc
        .save()
        .roundedRect(x - padding, y - 1, textWidth + padding * 2, textHeight + 2, 2)
        .fill('#f0f0f0')
        .restore();

      // Restore fill color for text
      doc.fillColor(frag.color);
    }

    const textOpts: PDFKit.Mixins.TextOptions = {
      continued,
      lineGap: isLast ? lineGap : 0,
      underline: frag.underline,
      strike: frag.strike,
    };

    if (frag.link) {
      textOpts.link = frag.link;
    }

    doc.text(frag.text, textOpts);
  }
}
