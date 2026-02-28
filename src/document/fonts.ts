import { createRequire } from 'node:module';
import path from 'node:path';

// Resolve font paths relative to project root (works in both vitest and compiled)
const require = createRequire(import.meta.url);
const pkgPath = require.resolve('../../package.json');
const PROJECT_ROOT = path.dirname(pkgPath);
const FONTS_DIR = path.join(PROJECT_ROOT, 'assets', 'fonts');

/** Font file paths for bundled Noto Sans */
export const FONT_PATHS = {
  regular: path.join(FONTS_DIR, 'NotoSans-Regular.ttf'),
  bold: path.join(FONTS_DIR, 'NotoSans-Bold.ttf'),
  italic: path.join(FONTS_DIR, 'NotoSans-Italic.ttf'),
  boldItalic: path.join(FONTS_DIR, 'NotoSans-BoldItalic.ttf'),
  mono: path.join(FONTS_DIR, 'NotoSansMono-Regular.ttf'),
} as const;

/** Logical font names used throughout the renderer */
export const FONTS = {
  regular: 'NotoSans',
  bold: 'NotoSans-Bold',
  italic: 'NotoSans-Italic',
  boldItalic: 'NotoSans-BoldItalic',
  mono: 'NotoSansMono',
} as const;

/**
 * Register bundled Noto Sans fonts with a PDFKit document.
 * Must be called before any text rendering.
 */
export function registerFonts(doc: PDFKit.PDFDocument): void {
  doc.registerFont(FONTS.regular, FONT_PATHS.regular);
  doc.registerFont(FONTS.bold, FONT_PATHS.bold);
  doc.registerFont(FONTS.italic, FONT_PATHS.italic);
  doc.registerFont(FONTS.boldItalic, FONT_PATHS.boldItalic);
  doc.registerFont(FONTS.mono, FONT_PATHS.mono);
}
