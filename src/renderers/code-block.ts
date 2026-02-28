// PDFDocument type from PDFKit namespace (pdfkit uses export =)
type PDFDocument = PDFKit.PDFDocument;
import type { Code } from 'mdast';
import { createHighlighter, type Highlighter, type ThemedToken } from 'shiki';
import type { ThemeConfig } from '../themes/types.js';
import { getSharedLogger } from '../core/logger.js';

const logger = getSharedLogger();

let highlighterPromise: Promise<Highlighter> | null = null;
const loadedLanguages = new Set<string>();

/** Options for code block rendering */
export interface CodeBlockOptions {
  /** Show line numbers in gutter */
  lineNumbers?: boolean;
}

/** Get or create singleton highlighter */
export async function getHighlighter(themeName: string): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: [themeName],
      langs: [],
    });
  }
  return highlighterPromise;
}

/** Reset highlighter (for testing) */
export function resetHighlighter(): void {
  highlighterPromise = null;
  loadedLanguages.clear();
}

/** Tokenize code with Shiki, returns lines of tokens */
async function tokenize(
  code: string,
  lang: string | null | undefined,
  themeName: string,
): Promise<{ tokens: ThemedToken[][]; bg: string } | null> {
  try {
    const highlighter = await getHighlighter(themeName);
    const resolvedLang = lang || 'text';

    if (!loadedLanguages.has(resolvedLang)) {
      try {
        await highlighter.loadLanguage(resolvedLang as Parameters<Highlighter['loadLanguage']>[0]);
        loadedLanguages.add(resolvedLang);
      } catch {
        logger.warn(`Unsupported language: ${resolvedLang}, falling back to plain text`);
        if (!loadedLanguages.has('text')) {
          try {
            await highlighter.loadLanguage('text');
          } catch {
            // text should always be available
          }
          loadedLanguages.add('text');
        }
        const result = highlighter.codeToTokens(code, { lang: 'text', theme: themeName });
        return { tokens: result.tokens, bg: result.bg || '#1e1e1e' };
      }
    }

    const result = highlighter.codeToTokens(code, { lang: resolvedLang as Parameters<typeof highlighter.codeToTokens>[1]['lang'], theme: themeName });
    return { tokens: result.tokens, bg: result.bg || '#1e1e1e' };
  } catch (err) {
    logger.warn(`Shiki tokenization failed: ${err}`);
    return null;
  }
}

/** Soft-wrap a line of tokens to fit within maxWidth */
function softWrapTokenLine(
  doc: PDFKit.PDFDocument,
  tokens: ThemedToken[],
  font: string,
  fontSize: number,
  maxWidth: number,
): ThemedToken[][] {
  const lines: ThemedToken[][] = [[]];
  let currentWidth = 0;

  for (const token of tokens) {
    let remaining = token.content;

    while (remaining.length > 0) {
      doc.font(font).fontSize(fontSize);
      const width = doc.widthOfString(remaining);

      if (currentWidth + width <= maxWidth) {
        lines[lines.length - 1].push({ ...token, content: remaining });
        currentWidth += width;
        remaining = '';
      } else {
        let breakIdx = 0;
        let measuredWidth = 0;
        for (let i = 0; i < remaining.length; i++) {
          const charW = doc.widthOfString(remaining[i]);
          if (measuredWidth + charW + currentWidth > maxWidth && breakIdx > 0) break;
          measuredWidth += charW;
          breakIdx = i + 1;
        }

        if (breakIdx === 0) breakIdx = 1;

        const chunk = remaining.slice(0, breakIdx);
        remaining = remaining.slice(breakIdx);
        lines[lines.length - 1].push({ ...token, content: chunk });

        if (remaining.length > 0) {
          lines.push([]);
          currentWidth = 0;
        } else {
          currentWidth += measuredWidth;
        }
      }
    }
  }

  return lines;
}

/** A visual line: tokens + which source line it belongs to */
interface VisualLine {
  tokens: ThemedToken[];
  sourceLineIndex: number;
}

/** Flatten wrapped line groups into visual lines with source tracking */
function flattenVisualLines(wrappedGroups: ThemedToken[][][]): VisualLine[] {
  const result: VisualLine[] = [];
  for (let i = 0; i < wrappedGroups.length; i++) {
    for (const visualLine of wrappedGroups[i]) {
      result.push({ tokens: visualLine, sourceLineIndex: i });
    }
  }
  return result;
}

/** Render a single segment of a code block (one page's worth) */
function renderCodeSegment(
  doc: PDFKit.PDFDocument,
  visualLines: VisualLine[],
  options: {
    startX: number;
    startY: number;
    fullWidth: number;
    lineHeight: number;
    padding: number;
    font: string;
    fontSize: number;
    bgColor: string;
    lineNumbers: boolean;
    gutterWidth: number;
    startLineNumber: number;
    gutterSeparatorColor: string;
    lineNumberColor: string;
  },
): void {
  const {
    startX, startY, fullWidth, lineHeight, padding,
    font, fontSize, bgColor, lineNumbers, gutterWidth,
    gutterSeparatorColor, lineNumberColor,
  } = options;
  let { startLineNumber } = options;

  const segmentHeight = visualLines.length * lineHeight + padding * 2;

  // Draw background
  doc.save();
  doc.rect(startX, startY, fullWidth, segmentHeight).fill(bgColor);
  doc.restore();

  // Draw gutter separator
  if (lineNumbers && gutterWidth > 0) {
    const sepX = startX + gutterWidth;
    doc.save();
    doc.moveTo(sepX, startY).lineTo(sepX, startY + segmentHeight)
      .lineWidth(0.5).strokeColor(gutterSeparatorColor).stroke();
    doc.restore();
  }

  let cursorY = startY + padding;
  let lastSourceLine = -1;

  for (const vLine of visualLines) {
    // Render line number (only on first visual line of each source line)
    if (lineNumbers && vLine.sourceLineIndex !== lastSourceLine) {
      lastSourceLine = vLine.sourceLineIndex;
      const numStr = String(startLineNumber);
      doc.font(font).fontSize(fontSize).fillColor(lineNumberColor);
      // Right-align within gutter (leave some padding)
      const numWidth = doc.widthOfString(numStr);
      const numX = startX + gutterWidth - numWidth - 4;
      doc.text(numStr, numX, cursorY, { continued: false, lineBreak: false });
      startLineNumber++;
    }

    // Render code tokens
    const codeStartX = startX + padding + (lineNumbers ? gutterWidth : 0);
    let cursorX = codeStartX;
    for (const token of vLine.tokens) {
      const color = token.color || '#d4d4d4';
      doc.font(font).fontSize(fontSize).fillColor(color);
      doc.text(token.content, cursorX, cursorY, { continued: false, lineBreak: false });
      cursorX += doc.widthOfString(token.content);
    }
    cursorY += lineHeight;
  }
}

/** Minimum number of visual lines before we allow a split on current page */
const MIN_LINES_BEFORE_SPLIT = 3;

/** Render a code block to PDF with optional line numbers and page-break splitting */
export async function renderCodeBlock(
  doc: PDFKit.PDFDocument,
  node: Code,
  theme: ThemeConfig,
  options?: CodeBlockOptions,
): Promise<void> {
  const codeStyle = theme.codeBlock;
  const code = node.value || '';
  const lang = node.lang;
  const font = codeStyle.fontFamily;
  const fontSize = codeStyle.fontSize;
  const padding = codeStyle.padding;
  const lineHeightMultiplier = codeStyle.lineHeight;
  const lineNumbers = options?.lineNumbers ?? false;

  // Add top margin
  if (codeStyle.marginTop && doc.y > 72) {
    doc.y += codeStyle.marginTop;
  }

  // Tokenize with Shiki
  const result = await tokenize(code, lang, codeStyle.shikiTheme);
  const bgColor = result?.bg || codeStyle.backgroundColor;

  // Calculate dimensions
  doc.font(font).fontSize(fontSize);
  const lineHeight = fontSize * lineHeightMultiplier;
  const fullWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  // Calculate gutter width
  let gutterWidth = 0;
  if (lineNumbers) {
    const sourceLineCount = code.split('\n').length;
    const digitCount = Math.max(2, String(sourceLineCount).length);
    const charWidth = doc.widthOfString('0');
    gutterWidth = digitCount * charWidth + 8; // 8px gutter padding
  }

  const contentWidth = fullWidth - (padding * 2) - (lineNumbers ? gutterWidth : 0);

  // Get all visual lines (after soft-wrapping)
  let allWrappedGroups: ThemedToken[][][] = [];
  if (result) {
    for (const tokenLine of result.tokens) {
      const wrapped = softWrapTokenLine(doc, tokenLine, font, fontSize, contentWidth);
      allWrappedGroups.push(wrapped);
    }
  } else {
    const plainLines = code.split('\n');
    for (const line of plainLines) {
      const fakeTokens: ThemedToken[] = [{ content: line, color: '#d4d4d4', offset: 0 } as ThemedToken];
      const wrapped = softWrapTokenLine(doc, fakeTokens, font, fontSize, contentWidth);
      allWrappedGroups.push(wrapped);
    }
  }

  const allVisualLines = flattenVisualLines(allWrappedGroups);
  const totalVisualLines = Math.max(allVisualLines.length, 1);
  const totalBlockHeight = totalVisualLines * lineHeight + padding * 2;

  const startX = doc.page.margins.left;
  const pageBottom = doc.page.height - doc.page.margins.bottom;
  const pageTop = doc.page.margins.top;

  // Theme-dependent colors for gutter
  const isDark = codeStyle.shikiTheme.includes('dark');
  const lineNumberColor = isDark ? '#858585' : '#999999';
  const gutterSeparatorColor = isDark ? '#333333' : '#dddddd';

  const remainingSpace = pageBottom - doc.y;

  // If block fits on current page, render directly
  if (totalBlockHeight <= remainingSpace) {
    renderCodeSegment(doc, allVisualLines, {
      startX,
      startY: doc.y,
      fullWidth,
      lineHeight,
      padding,
      font,
      fontSize,
      bgColor,
      lineNumbers,
      gutterWidth,
      startLineNumber: 1,
      gutterSeparatorColor,
      lineNumberColor,
    });
    doc.y += totalBlockHeight;
    doc.x = startX;
    if (codeStyle.marginBottom) doc.y += codeStyle.marginBottom;
    return;
  }

  // Page-break splitting logic
  let linesRemaining = [...allVisualLines];
  let currentLineNumber = 1;
  let isFirstSegment = true;

  while (linesRemaining.length > 0) {
    const spaceAvailable = isFirstSegment ? (pageBottom - doc.y) : (pageBottom - pageTop);
    const maxLinesOnPage = Math.floor((spaceAvailable - padding * 2) / lineHeight);

    // If fewer than MIN_LINES fit and this isn't the only content, go to next page
    if (maxLinesOnPage < MIN_LINES_BEFORE_SPLIT && isFirstSegment && doc.y > pageTop + 20) {
      doc.addPage();
      isFirstSegment = false;
      continue;
    }

    const linesToRender = Math.min(maxLinesOnPage, linesRemaining.length);
    if (linesToRender <= 0) {
      // Safety: if we can't fit any lines, force a new page
      doc.addPage();
      isFirstSegment = false;
      continue;
    }

    const segment = linesRemaining.slice(0, linesToRender);
    linesRemaining = linesRemaining.slice(linesToRender);

    // Count unique source lines in this segment to advance line numbers correctly
    const uniqueSourceLines = new Set(segment.map(v => v.sourceLineIndex));

    renderCodeSegment(doc, segment, {
      startX,
      startY: isFirstSegment ? doc.y : pageTop,
      fullWidth,
      lineHeight,
      padding,
      font,
      fontSize,
      bgColor,
      lineNumbers,
      gutterWidth,
      startLineNumber: currentLineNumber,
      gutterSeparatorColor,
      lineNumberColor,
    });

    const segmentHeight = segment.length * lineHeight + padding * 2;
    doc.y = (isFirstSegment ? doc.y : pageTop) + segmentHeight;
    doc.x = startX;

    currentLineNumber += uniqueSourceLines.size;
    isFirstSegment = false;

    if (linesRemaining.length > 0) {
      doc.addPage();
    }
  }

  if (codeStyle.marginBottom) {
    doc.y += codeStyle.marginBottom;
  }
}
