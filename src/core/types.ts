import type { Root } from 'mdast';

/** Options for converting markdown to PDF */
export interface ConvertOptions {
  /** Page size (e.g., 'A4', 'Letter', 'Legal') */
  pageSize?: string;
  /** Page margins in points */
  margins?: PageMargins;
  /** Path to theme CSS file */
  theme?: string;
  /** Path to config file */
  config?: string;
  /** Enable table of contents */
  toc?: boolean;
  /** Header text template */
  header?: string;
  /** Footer text template */
  footer?: string;
  /** Path to header logo image */
  headerLogo?: string;
  /** Suppress header entirely */
  noHeader?: boolean;
  /** Suppress footer entirely */
  noFooter?: boolean;
  /** Strict mode — treat warnings as errors */
  strict?: boolean;
  /** Verbose logging */
  verbose?: boolean;
  /** Quiet mode — suppress warnings */
  quiet?: boolean;
  /** Show line numbers in code blocks */
  lineNumbers?: boolean;
  /** Timeout for remote image fetches in milliseconds (default 10000) */
  imageTimeout?: number;
}

/** Page margin configuration in points */
export interface PageMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Context passed through the rendering pipeline */
export interface RenderContext {
  /** The parsed Markdown AST */
  ast: Root;
  /** Conversion options */
  options: ConvertOptions;
  /** Collected headings for TOC generation */
  headings: HeadingEntry[];
  /** Source file path (if available) */
  sourceFile?: string;
  /** Parsed frontmatter metadata */
  frontmatter?: Record<string, unknown> | null;
}

/** A collected heading for TOC */
export interface HeadingEntry {
  depth: number;
  text: string;
  id: string;
}

/** Result of parsing markdown */
export interface ParseResult {
  /** The parsed AST */
  ast: Root;
  /** Any warnings from parsing */
  warnings: string[];
}

/** Style properties for a single element type */
export interface ElementStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: 'normal' | 'bold';
  fontStyle?: 'normal' | 'italic';
  color?: string;
  lineHeight?: number;
  marginTop?: number;
  marginBottom?: number;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
}

/** Complete theme configuration */
export interface ThemeConfig {
  heading1: ElementStyle;
  heading2: ElementStyle;
  heading3: ElementStyle;
  heading4: ElementStyle;
  heading5: ElementStyle;
  heading6: ElementStyle;
  paragraph: ElementStyle;
  code: ElementStyle;
  blockquote: ElementStyle;
  link: ElementStyle;
  codeBlock: CodeBlockStyle;
  taskList?: TaskListStyle;
}

/** Style properties for task list checkboxes */
export interface TaskListStyle {
  checkboxSize?: number;
  uncheckedBorder?: string;
  checkedFill?: string;
  checkmarkColor?: string;
}

/** Style properties specific to code blocks */
export interface CodeBlockStyle {
  fontSize: number;
  lineHeight: number;
  padding: number;
  backgroundColor: string;
  fontFamily: string;
  marginTop: number;
  marginBottom: number;
  shikiTheme: string;
}

/** Map from heading depth (1-6) to style key */
export type HeadingStyleKey = 'heading1' | 'heading2' | 'heading3' | 'heading4' | 'heading5' | 'heading6';
