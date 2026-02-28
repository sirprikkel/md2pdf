import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkFrontmatter from 'remark-frontmatter';
import { parse as parseYaml } from 'yaml';
import type { Root } from 'mdast';
import { getSharedLogger } from './logger.js';

/** Parsed frontmatter metadata */
export interface FrontmatterData {
  title?: string;
  author?: string;
  date?: string;
  [key: string]: unknown;
}

/** Result of parsing markdown with optional frontmatter */
export interface MarkdownParseResult {
  ast: Root;
  frontmatter: FrontmatterData | null;
}

/**
 * Parse a Markdown string into an mdast AST.
 * Supports CommonMark and GFM extensions (strikethrough, autolinks, tables, task lists).
 */
export function parseMarkdown(input: string): Root {
  const result = parseMarkdownWithFrontmatter(input);
  return result.ast;
}

/**
 * Parse a Markdown string into an mdast AST with frontmatter extraction.
 * Frontmatter nodes are removed from the AST after extraction.
 */
export function parseMarkdownWithFrontmatter(input: string): MarkdownParseResult {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkFrontmatter, ['yaml']);

  const tree = processor.parse(input);
  const ast = processor.runSync(tree) as Root;

  // Extract and remove frontmatter
  let frontmatter: FrontmatterData | null = null;
  const yamlNodeIndex = ast.children.findIndex(
    (node) => node.type === 'yaml',
  );

  if (yamlNodeIndex !== -1) {
    const yamlNode = ast.children[yamlNodeIndex] as { type: 'yaml'; value: string };
    try {
      const parsed: unknown = parseYaml(yamlNode.value);
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        frontmatter = parsed as FrontmatterData;
      }
    } catch (err) {
      const logger = getSharedLogger();
      const message = err instanceof Error ? err.message : String(err);
      logger.warn(`Failed to parse YAML frontmatter: ${message}`);
    }
    ast.children.splice(yamlNodeIndex, 1);
  }

  return { ast, frontmatter };
}
