import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Logger } from '../core/logger.js';

// Mock dependencies
vi.mock('node:fs/promises', () => ({
  readFile: vi.fn(),
  writeFile: vi.fn(),
  mkdir: vi.fn(),
  access: vi.fn(),
}));

vi.mock('../core/parser.js', () => ({
  parseMarkdown: vi.fn(),
  parseMarkdownWithFrontmatter: vi.fn(() => ({
    ast: { type: 'root', children: [] },
    frontmatter: null,
  })),
}));

vi.mock('../renderers/pdf-renderer.js', () => ({
  renderToPdf: vi.fn(),
}));

vi.mock('./stdin.js', () => ({
  readStdin: vi.fn(),
}));

vi.mock('../config/index.js', () => ({
  resolveConfig: vi.fn(async (opts: Record<string, unknown>) => ({
    pageSize: 'A4',
    margins: { top: 72, right: 72, bottom: 72, left: 72 },
    toc: false,
    theme: '',
    lineNumbers: false,
    header: '',
    footer: '',
    headerLogo: '',
    noHeader: false,
    noFooter: false,
    imageTimeout: 10000,
    strict: false,
    verbose: false,
    quiet: false,
    ...opts,
  })),
}));

import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { renderToPdf } from '../renderers/pdf-renderer.js';
import { main } from './cli.js';

const mockAccess = vi.mocked(access);
const mockReadFile = vi.mocked(readFile);
const mockWriteFile = vi.mocked(writeFile);
const mockMkdir = vi.mocked(mkdir);
const mockRenderToPdf = vi.mocked(renderToPdf);

describe('CLI modes: --verbose, --quiet, --strict', () => {
  const fakePdf = Buffer.from('%PDF-1.4 fake');

  beforeEach(() => {
    vi.clearAllMocks();
    mockAccess.mockResolvedValue(undefined);
    mockReadFile.mockResolvedValue('# Hello');
    mockRenderToPdf.mockResolvedValue({
      buffer: fakePdf,
      headings: [],
      warnings: [],
    });
    mockMkdir.mockResolvedValue(undefined as any);
    mockWriteFile.mockResolvedValue(undefined);
  });

  describe('Logger unit tests', () => {
    it('collects warnings even in quiet mode', () => {
      const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
      const logger = new Logger({ quiet: true });

      logger.warn('test warning');

      expect(logger.warnings).toEqual(['test warning']);
      expect(logger.warningCount).toBe(1);
      // In quiet mode, warnings are NOT printed
      const calls = stderrSpy.mock.calls.map((c) => String(c[0]));
      expect(calls.some((s) => s.includes('test warning'))).toBe(false);
      stderrSpy.mockRestore();
    });

    it('prints and collects warnings in default mode', () => {
      const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
      const logger = new Logger();

      logger.warn('a warning');

      expect(logger.warnings).toEqual(['a warning']);
      const calls = stderrSpy.mock.calls.map((c) => String(c[0]));
      expect(calls.some((s) => s.includes('[warn] a warning'))).toBe(true);
      stderrSpy.mockRestore();
    });

    it('suppresses verbose/debug in default mode', () => {
      const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
      const logger = new Logger();

      logger.verbose('verbose msg');
      logger.debug('debug msg');

      expect(stderrSpy).not.toHaveBeenCalled();
      stderrSpy.mockRestore();
    });

    it('shows verbose/debug in verbose mode', () => {
      const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
      const logger = new Logger({ verbose: true });

      logger.verbose('verbose msg');
      logger.debug('debug msg');

      const calls = stderrSpy.mock.calls.map((c) => String(c[0]));
      expect(calls.some((s) => s.includes('[verbose] verbose msg'))).toBe(true);
      expect(calls.some((s) => s.includes('[debug] debug msg'))).toBe(true);
      stderrSpy.mockRestore();
    });

    it('always shows errors regardless of mode', () => {
      const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
      const logger = new Logger({ quiet: true });

      logger.error('fatal error');

      const calls = stderrSpy.mock.calls.map((c) => String(c[0]));
      expect(calls.some((s) => s.includes('[error] fatal error'))).toBe(true);
      stderrSpy.mockRestore();
    });
  });

  describe('AC 7.3.1: Verbose mode', () => {
    it('outputs verbose logging to stderr with [verbose] prefix', async () => {
      const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

      await main(['test.md'], { verbose: true });

      const calls = stderrSpy.mock.calls.map((c) => String(c[0]));
      expect(calls.some((s) => s.includes('[verbose]'))).toBe(true);
      stderrSpy.mockRestore();
    });
  });

  describe('AC 7.3.2: Quiet mode', () => {
    it('suppresses warnings in quiet mode', async () => {
      // Return warnings from renderer
      mockRenderToPdf.mockResolvedValue({
        buffer: fakePdf,
        headings: [],
        warnings: ['some warning'],
      });

      const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

      await main(['test.md'], { quiet: true });

      // No warnings should be printed
      const calls = stderrSpy.mock.calls.map((c) => String(c[0]));
      expect(calls.some((s) => s.includes('[warn]'))).toBe(false);
      stderrSpy.mockRestore();
    });

    it('suppresses verbose messages in quiet mode', async () => {
      const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

      await main(['test.md'], { quiet: true });

      const calls = stderrSpy.mock.calls.map((c) => String(c[0]));
      expect(calls.some((s) => s.includes('[verbose]'))).toBe(false);
      stderrSpy.mockRestore();
    });
  });

  describe('AC 7.3.3: Strict mode', () => {
    it('throws Md2pdfError when warnings are present', async () => {
      mockRenderToPdf.mockResolvedValue({
        buffer: fakePdf,
        headings: [],
        warnings: ['missing image: foo.png'],
      });

      const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

      await expect(main(['test.md'], { strict: true })).rejects.toThrow('warning(s) treated as errors');

      stderrSpy.mockRestore();
    });

    it('exits with code 0 when no warnings in strict mode', async () => {
      const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => {
        throw new Error('process.exit');
      });

      // No warnings - should complete normally
      await main(['test.md'], { strict: true });

      expect(exitSpy).not.toHaveBeenCalled();
      exitSpy.mockRestore();
    });
  });

  describe('AC 7.3.4: Mutual exclusivity', () => {
    it('throws Md2pdfError when both --verbose and --quiet are passed', async () => {
      await expect(
        main(['test.md'], { verbose: true, quiet: true }),
      ).rejects.toThrow('mutually exclusive');
    });
  });

  describe('AC 7.3.5: Default behavior', () => {
    it('does not output verbose messages without flags', async () => {
      const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

      await main(['test.md'], {});

      const calls = stderrSpy.mock.calls.map((c) => String(c[0]));
      expect(calls.some((s) => s.includes('[verbose]'))).toBe(false);
      expect(calls.some((s) => s.includes('[debug]'))).toBe(false);
      stderrSpy.mockRestore();
    });
  });
});
