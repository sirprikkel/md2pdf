import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseMarkdown } from './parser.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, '../../test/fixtures');

describe('parseMarkdown', () => {
  it('returns a valid root node for empty string', () => {
    const result = parseMarkdown('');
    expect(result.type).toBe('root');
    expect(result.children).toEqual([]);
  });

  it('parses headings', () => {
    const result = parseMarkdown('# Hello\n## World');
    expect(result.children).toHaveLength(2);
    expect(result.children[0].type).toBe('heading');
    expect((result.children[0] as any).depth).toBe(1);
    expect(result.children[1].type).toBe('heading');
    expect((result.children[1] as any).depth).toBe(2);
  });

  it('parses paragraphs', () => {
    const result = parseMarkdown('Hello world.\n\nSecond paragraph.');
    expect(result.children).toHaveLength(2);
    expect(result.children[0].type).toBe('paragraph');
    expect(result.children[1].type).toBe('paragraph');
  });

  it('parses unordered lists', () => {
    const result = parseMarkdown('- item 1\n- item 2\n- item 3');
    expect(result.children).toHaveLength(1);
    expect(result.children[0].type).toBe('list');
    expect((result.children[0] as any).children).toHaveLength(3);
  });

  it('parses ordered lists', () => {
    const result = parseMarkdown('1. first\n2. second');
    expect(result.children).toHaveLength(1);
    const list = result.children[0] as any;
    expect(list.type).toBe('list');
    expect(list.ordered).toBe(true);
  });

  it('parses GFM strikethrough', () => {
    const result = parseMarkdown('~~deleted~~');
    const paragraph = result.children[0] as any;
    expect(paragraph.type).toBe('paragraph');
    const del = paragraph.children[0];
    expect(del.type).toBe('delete');
  });

  it('parses GFM autolinks', () => {
    const result = parseMarkdown('Visit https://example.com for more.');
    const paragraph = result.children[0] as any;
    const link = paragraph.children.find((c: any) => c.type === 'link');
    expect(link).toBeDefined();
    expect(link.url).toBe('https://example.com');
  });

  it('parses GFM tables', () => {
    const md = '| A | B |\n|---|---|\n| 1 | 2 |';
    const result = parseMarkdown(md);
    expect(result.children[0].type).toBe('table');
  });

  it('parses GFM task lists', () => {
    const md = '- [x] done\n- [ ] todo';
    const result = parseMarkdown(md);
    const list = result.children[0] as any;
    expect(list.children[0].checked).toBe(true);
    expect(list.children[1].checked).toBe(false);
  });

  it('handles UTF-8 and CJK characters', () => {
    const md = '# 你好世界\n\nこんにちは。Héllo wörld! 🌍';
    const result = parseMarkdown(md);
    expect(result.children).toHaveLength(2);
    const heading = result.children[0] as any;
    expect(heading.children[0].value).toBe('你好世界');
  });

  it('parses the basic fixture file', () => {
    const md = readFileSync(join(fixturesDir, 'basic.md'), 'utf-8');
    const result = parseMarkdown(md);
    expect(result.type).toBe('root');
    expect(result.children.length).toBeGreaterThan(0);
  });

  it('parses the GFM extensions fixture', () => {
    const md = readFileSync(join(fixturesDir, 'gfm-extensions.md'), 'utf-8');
    const result = parseMarkdown(md);
    expect(result.type).toBe('root');
    // Should contain table, delete, and task list nodes
    const types = new Set<string>();
    function walk(node: any) {
      types.add(node.type);
      if (node.children) node.children.forEach(walk);
    }
    walk(result);
    expect(types.has('table')).toBe(true);
    expect(types.has('delete')).toBe(true);
  });

  it('parses the unicode fixture', () => {
    const md = readFileSync(join(fixturesDir, 'unicode.md'), 'utf-8');
    const result = parseMarkdown(md);
    expect(result.type).toBe('root');
    expect(result.children.length).toBeGreaterThan(0);
  });

  it('handles large documents without issues', () => {
    const bigMd = ('# Heading\n\nParagraph text here.\n\n').repeat(500);
    const start = Date.now();
    const result = parseMarkdown(bigMd);
    const elapsed = Date.now() - start;
    expect(result.children.length).toBe(1000);
    expect(elapsed).toBeLessThan(5000); // Should be well under 5s
  });
});
