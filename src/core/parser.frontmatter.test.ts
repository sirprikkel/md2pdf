import { describe, it, expect } from 'vitest';
import { parseMarkdown, parseMarkdownWithFrontmatter } from './parser.js';

describe('parseMarkdownWithFrontmatter', () => {
  it('extracts frontmatter and removes it from AST', () => {
    const input = `---
title: My Document
author: Jane Doe
date: 2026-01-15
---
# Hello World

Some content.`;

    const { ast, frontmatter } = parseMarkdownWithFrontmatter(input);

    expect(frontmatter).not.toBeNull();
    expect(frontmatter!.title).toBe('My Document');
    expect(frontmatter!.author).toBe('Jane Doe');

    // No yaml node in AST
    const yamlNodes = ast.children.filter((n) => n.type === 'yaml');
    expect(yamlNodes).toHaveLength(0);

    // Content still present
    expect(ast.children[0].type).toBe('heading');
  });

  it('returns null frontmatter when none present', () => {
    const { ast, frontmatter } = parseMarkdownWithFrontmatter('# Hello\n\nWorld');
    expect(frontmatter).toBeNull();
    expect(ast.children.length).toBeGreaterThan(0);
  });

  it('parseMarkdown still works without frontmatter extraction', () => {
    const ast = parseMarkdown('# Test');
    expect(ast.children[0].type).toBe('heading');
  });
});
