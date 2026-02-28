import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { expandGlobs, isGlobPattern } from './glob.js';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

describe('isGlobPattern', () => {
  it('returns true for patterns with *', () => {
    expect(isGlobPattern('*.md')).toBe(true);
    expect(isGlobPattern('docs/**/*.md')).toBe(true);
  });

  it('returns true for patterns with ?', () => {
    expect(isGlobPattern('file?.md')).toBe(true);
  });

  it('returns true for patterns with brackets', () => {
    expect(isGlobPattern('file[0-9].md')).toBe(true);
    expect(isGlobPattern('{a,b}.md')).toBe(true);
  });

  it('returns false for plain file paths', () => {
    expect(isGlobPattern('README.md')).toBe(false);
    expect(isGlobPattern('docs/api.md')).toBe(false);
  });
});

describe('expandGlobs', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = join(tmpdir(), `md2pdf-glob-test-${Date.now()}`);
    mkdirSync(join(tempDir, 'docs', 'sub'), { recursive: true });
    writeFileSync(join(tempDir, 'README.md'), '# README');
    writeFileSync(join(tempDir, 'docs', 'api.md'), '# API');
    writeFileSync(join(tempDir, 'docs', 'guide.md'), '# Guide');
    writeFileSync(join(tempDir, 'docs', 'sub', 'deep.md'), '# Deep');
    writeFileSync(join(tempDir, 'docs', 'notes.txt'), 'not markdown');
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('passes plain file paths through as-is', async () => {
    const result = await expandGlobs(['README.md', 'docs/api.md']);
    expect(result).toEqual(['README.md', 'docs/api.md']);
  });

  it('expands glob patterns to matching files', async () => {
    const pattern = join(tempDir, 'docs', '*.md');
    const result = await expandGlobs([pattern]);
    expect(result).toHaveLength(2);
    expect(result.some(f => f.includes('api.md'))).toBe(true);
    expect(result.some(f => f.includes('guide.md'))).toBe(true);
  });

  it('expands ** glob patterns recursively', async () => {
    const pattern = join(tempDir, '**/*.md');
    const result = await expandGlobs([pattern]);
    expect(result).toHaveLength(4); // README, api, guide, deep
  });

  it('deduplicates overlapping patterns', async () => {
    const p1 = join(tempDir, 'docs', '*.md');
    const p2 = join(tempDir, 'docs', 'api.md');
    // p2 is not a glob, so it's added as-is (different from the glob-resolved path format)
    // But two glob patterns that overlap should deduplicate
    const p3 = join(tempDir, '**/*.md');
    const result = await expandGlobs([p1, p3]);
    // All unique paths
    const unique = new Set(result);
    expect(result.length).toBe(unique.size);
  });

  it('throws error for glob pattern with zero matches', async () => {
    const pattern = join(tempDir, '*.xyz');
    await expect(expandGlobs([pattern])).rejects.toThrow('No files matched:');
  });

  it('does NOT throw for plain file paths (even if they do not exist)', async () => {
    // Plain paths are passed through — existence check is main()'s job
    const result = await expandGlobs(['nonexistent.md']);
    expect(result).toEqual(['nonexistent.md']);
  });

  it('handles mixed glob + explicit arguments', async () => {
    const pattern = join(tempDir, 'docs', '*.md');
    const explicit = 'explicit.md';
    const result = await expandGlobs([explicit, pattern]);
    expect(result).toContain('explicit.md');
    expect(result.length).toBeGreaterThanOrEqual(3); // explicit + 2 from glob
  });
});
