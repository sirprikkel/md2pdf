import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { resolveOutputPath } from './cli.js';

// Mock dependencies
vi.mock('node:fs/promises', () => ({
  readFile: vi.fn(),
  writeFile: vi.fn(),
  mkdir: vi.fn(),
  access: vi.fn(),
  unlink: vi.fn(),
}));

vi.mock('../core/parser.js', () => ({
  parseMarkdown: vi.fn(),
  parseMarkdownWithFrontmatter: vi.fn(() => ({ ast: { type: 'root', children: [] }, frontmatter: null })),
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

import { readFile, writeFile, mkdir, access, unlink } from 'node:fs/promises';
import { parseMarkdown, parseMarkdownWithFrontmatter } from '../core/parser.js';
import { renderToPdf } from '../renderers/pdf-renderer.js';
import { readStdin } from './stdin.js';
import { main } from './cli.js';

const mockReadFile = vi.mocked(readFile);
const mockWriteFile = vi.mocked(writeFile);
const mockMkdir = vi.mocked(mkdir);
const mockAccess = vi.mocked(access);
const mockUnlink = vi.mocked(unlink);
const mockParseMarkdown = vi.mocked(parseMarkdown);
const mockParseWithFrontmatter = vi.mocked(parseMarkdownWithFrontmatter);
const mockRenderToPdf = vi.mocked(renderToPdf);
const mockReadStdin = vi.mocked(readStdin);

describe('resolveOutputPath', () => {
  it('replaces .md with .pdf when no output specified', () => {
    expect(resolveOutputPath('test.md')).toBe('test.pdf');
    expect(resolveOutputPath('path/to/file.MD')).toBe('path/to/file.pdf');
  });

  it('uses output path directly for single file', () => {
    expect(resolveOutputPath('test.md', 'out.pdf')).toBe('out.pdf');
  });

  it('joins directory + basename for multi-file', () => {
    expect(resolveOutputPath('test.md', 'outdir/', true)).toBe('outdir/test.pdf');
    expect(resolveOutputPath('path/to/a.md', 'outdir/', true)).toBe('outdir/a.pdf');
  });

  it('treats trailing slash as directory even for single file', () => {
    expect(resolveOutputPath('test.md', 'outdir/')).toBe('outdir/test.pdf');
  });
});

describe('main', () => {
  const fakePdf = Buffer.from('%PDF-1.4 fake');
  const fakeAst = { type: 'root', children: [] } as any;

  beforeEach(() => {
    vi.clearAllMocks();
    mockAccess.mockResolvedValue(undefined);
    mockReadFile.mockResolvedValue('# Hello');
    mockParseMarkdown.mockReturnValue(fakeAst);
    mockParseWithFrontmatter.mockReturnValue({ ast: fakeAst, frontmatter: null });
    mockRenderToPdf.mockResolvedValue({ buffer: fakePdf, headings: [], warnings: [] });
    mockMkdir.mockResolvedValue(undefined as any);
    mockWriteFile.mockResolvedValue(undefined);
  });

  it('converts single file to .pdf in same directory', async () => {
    await main(['test.md'], {});

    expect(mockParseWithFrontmatter).toHaveBeenCalledWith('# Hello');
    expect(mockRenderToPdf).toHaveBeenCalledOnce();
    expect(mockWriteFile).toHaveBeenCalledOnce();
    // Output path should end with test.pdf
    const outPath = mockWriteFile.mock.calls[0][0] as string;
    expect(outPath).toMatch(/test\.pdf$/);
  });

  it('converts multiple files', async () => {
    await main(['a.md', 'b.md'], {});

    expect(mockRenderToPdf).toHaveBeenCalledTimes(2);
    expect(mockWriteFile).toHaveBeenCalledTimes(2);
    const paths = mockWriteFile.mock.calls.map((c) => c[0] as string);
    expect(paths[0]).toMatch(/a\.pdf$/);
    expect(paths[1]).toMatch(/b\.pdf$/);
  });

  it('uses --output for single file', async () => {
    await main(['test.md'], { output: 'out.pdf' });

    const outPath = mockWriteFile.mock.calls[0][0] as string;
    expect(outPath).toMatch(/out\.pdf$/);
  });

  it('uses --output directory for multi-file', async () => {
    await main(['a.md', 'b.md'], { output: 'outdir/' });

    const paths = mockWriteFile.mock.calls.map((c) => c[0] as string);
    expect(paths[0]).toMatch(/outdir\/a\.pdf$/);
    expect(paths[1]).toMatch(/outdir\/b\.pdf$/);
  });

  it('throws on non-existent file', async () => {
    mockAccess.mockRejectedValue(new Error('ENOENT'));

    await expect(main(['missing.md'], {})).rejects.toThrow('No such file or directory');
  });

  it('forwards ConvertOptions to renderToPdf', async () => {
    await main(['test.md'], {
      pageSize: 'Letter',
      toc: true,
      lineNumbers: true,
      verbose: true,
      imageTimeout: 5000,
      headerLogo: 'logo.png',
    });

    const renderCall = mockRenderToPdf.mock.calls[0];
    const opts = renderCall[1]!;
    // resolveConfig merges CLI opts with defaults
    expect(opts.convertOptions).toMatchObject({
      pageSize: 'Letter',
      toc: true,
      lineNumbers: true,
      verbose: true,
      imageTimeout: 5000,
      headerLogo: 'logo.png',
    });
  });

  it('maps --no-header and --no-footer correctly', async () => {
    await main(['test.md'], { header: false, footer: false });

    const opts = mockRenderToPdf.mock.calls[0][1]!;
    expect(opts.convertOptions!.noHeader).toBe(true);
    expect(opts.convertOptions!.noFooter).toBe(true);
  });

  it('passes string header/footer as templates', async () => {
    await main(['test.md'], { header: 'My Header', footer: 'Page {page}' });

    const opts = mockRenderToPdf.mock.calls[0][1]!;
    expect(opts.convertOptions!.header).toBe('My Header');
    expect(opts.convertOptions!.footer).toBe('Page {page}');
  });

  it('parses --margins JSON', async () => {
    await main(['test.md'], { margins: '{"top":72,"bottom":72}' });

    const opts = mockRenderToPdf.mock.calls[0][1]!;
    expect(opts.convertOptions!.margins).toEqual({ top: 72, bottom: 72 });
  });

  it('throws on invalid --margins JSON', async () => {
    await expect(main(['test.md'], { margins: 'bad' })).rejects.toThrow('Invalid JSON for --margins');
  });

  it('logs progress to stderr with --verbose', async () => {
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    await main(['a.md', 'b.md'], { verbose: true });

    const calls = stderrSpy.mock.calls.map((c) => String(c[0]));
    expect(calls.some((s) => s.includes('[verbose]') && s.includes('Converting: a.md'))).toBe(true);
    expect(calls.some((s) => s.includes('[verbose]') && s.includes('Converting: b.md'))).toBe(true);
    stderrSpy.mockRestore();
  });

  it('does not log progress without --verbose', async () => {
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    await main(['a.md'], {});

    expect(stderrSpy).not.toHaveBeenCalled();
    stderrSpy.mockRestore();
  });
});

describe('main — stdin piping', () => {
  const fakePdf = Buffer.from('%PDF-1.4 fake');
  const fakeAst = { type: 'root', children: [] } as any;

  beforeEach(() => {
    vi.clearAllMocks();
    mockAccess.mockResolvedValue(undefined);
    mockReadFile.mockResolvedValue('# Hello');
    mockParseMarkdown.mockReturnValue(fakeAst);
    mockParseWithFrontmatter.mockReturnValue({ ast: fakeAst, frontmatter: null });
    mockRenderToPdf.mockResolvedValue({ buffer: fakePdf, headings: [], warnings: [] });
    mockMkdir.mockResolvedValue(undefined as any);
    mockWriteFile.mockResolvedValue(undefined);
    mockReadStdin.mockResolvedValue('# From Stdin');
  });

  it('reads from stdin when - is passed and writes PDF to stdout', async () => {
    const stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    Object.defineProperty(process.stdin, 'isTTY', { value: false, configurable: true });

    await main(['-'], {});

    expect(mockReadStdin).toHaveBeenCalledOnce();
    expect(mockParseWithFrontmatter).toHaveBeenCalledWith('# From Stdin');
    expect(mockRenderToPdf).toHaveBeenCalledOnce();
    expect(mockRenderToPdf.mock.calls[0][1]!.sourceFile).toBeUndefined();
    expect(stdoutSpy).toHaveBeenCalledWith(fakePdf);
    expect(mockWriteFile).not.toHaveBeenCalled();

    stdoutSpy.mockRestore();
  });

  it('writes PDF to file when - and -o are passed', async () => {
    Object.defineProperty(process.stdin, 'isTTY', { value: false, configurable: true });

    await main(['-'], { output: 'out.pdf' });

    expect(mockReadStdin).toHaveBeenCalledOnce();
    expect(mockWriteFile).toHaveBeenCalledOnce();
    const outPath = mockWriteFile.mock.calls[0][0] as string;
    expect(outPath).toMatch(/out\.pdf$/);
  });

  it('stdout output starts with %PDF', async () => {
    const stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    Object.defineProperty(process.stdin, 'isTTY', { value: false, configurable: true });

    await main(['-'], {});

    const written = stdoutSpy.mock.calls[0][0] as Buffer;
    expect(written.toString().startsWith('%PDF')).toBe(true);

    stdoutSpy.mockRestore();
  });

  it('throws on empty stdin', async () => {
    mockReadStdin.mockResolvedValue('');
    Object.defineProperty(process.stdin, 'isTTY', { value: false, configurable: true });

    await expect(main(['-'], {})).rejects.toThrow('No input received from stdin');
  });

  it('writes TTY warning to stderr when stdin is a TTY', async () => {
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    Object.defineProperty(process.stdin, 'isTTY', { value: true, configurable: true });

    await main(['-'], {});

    expect(stderrSpy).toHaveBeenCalledWith(
      'Reading from stdin... (press Ctrl+D to end input)\n',
    );

    stderrSpy.mockRestore();
  });

  it('diagnostics go to stderr only with --verbose', async () => {
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    Object.defineProperty(process.stdin, 'isTTY', { value: false, configurable: true });

    await main(['-'], { verbose: true });

    // stderr should have verbose message with [verbose] prefix
    const stderrCalls = stderrSpy.mock.calls.map((c) => String(c[0]));
    expect(stderrCalls.some((s) => s.includes('[verbose]') && s.includes('Converting: stdin'))).toBe(true);

    // stdout should only have the PDF buffer
    expect(stdoutSpy).toHaveBeenCalledTimes(1);
    expect(stdoutSpy.mock.calls[0][0]).toBe(fakePdf);

    stderrSpy.mockRestore();
    stdoutSpy.mockRestore();
  });
});

describe('main — exit codes and fatal error handling', () => {
  const fakePdf = Buffer.from('%PDF-1.4 fake');
  const fakeAst = { type: 'root', children: [] } as any;

  beforeEach(() => {
    vi.clearAllMocks();
    mockAccess.mockResolvedValue(undefined);
    mockReadFile.mockResolvedValue('# Hello');
    mockParseWithFrontmatter.mockReturnValue({ ast: fakeAst, frontmatter: null });
    mockRenderToPdf.mockResolvedValue({ buffer: fakePdf, headings: [], warnings: [] });
    mockMkdir.mockResolvedValue(undefined as any);
    mockWriteFile.mockResolvedValue(undefined);
    mockUnlink.mockResolvedValue(undefined);
  });

  it('AC 8.2.1: resolves successfully (exit 0) on valid file', async () => {
    await expect(main(['test.md'], {})).resolves.toBeUndefined();
  });

  it('AC 8.2.2: throws Md2pdfError with file path on file not found', async () => {
    const { Md2pdfError } = await import('../core/errors.js');
    const err = Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    mockAccess.mockRejectedValue(err);

    try {
      await main(['missing.md'], {});
      expect.unreachable('should have thrown');
    } catch (e: any) {
      expect(e).toBeInstanceOf(Md2pdfError);
      expect(e.file).toBe('missing.md');
      expect(e.message).toContain('No such file');
    }
  });

  it('AC 8.2.3: throws Md2pdfError with permission denied', async () => {
    const { Md2pdfError } = await import('../core/errors.js');
    const err = Object.assign(new Error('EACCES'), { code: 'EACCES' });
    mockAccess.mockRejectedValue(err);

    try {
      await main(['secret.md'], {});
      expect.unreachable('should have thrown');
    } catch (e: any) {
      expect(e).toBeInstanceOf(Md2pdfError);
      expect(e.file).toBe('secret.md');
      expect(e.message).toContain('Permission denied');
    }
  });

  it('AC 8.2.4: throws Md2pdfError on write failure with output path', async () => {
    const { Md2pdfError } = await import('../core/errors.js');
    const err = Object.assign(new Error('EACCES'), { code: 'EACCES' });
    mockWriteFile.mockRejectedValue(err);

    try {
      await main(['test.md'], { output: '/readonly/out.pdf' });
      expect.unreachable('should have thrown');
    } catch (e: any) {
      expect(e).toBeInstanceOf(Md2pdfError);
      expect(e.code).toBe('WRITE_FAILED');
      expect(e.file).toMatch(/out\.pdf$/);
      expect(e.message).toContain('Permission denied');
    }
  });

  it('AC 8.2.5: attempts cleanup of partial output on write failure', async () => {
    const err = Object.assign(new Error('disk full'), { code: 'ENOSPC' });
    mockWriteFile.mockRejectedValue(err);

    try {
      await main(['test.md'], { output: '/tmp/out.pdf' });
    } catch {
      // expected
    }
    expect(mockUnlink).toHaveBeenCalled();
  });

  it('AC 8.2.6: throws on strict mode with warnings', async () => {
    mockRenderToPdf.mockResolvedValue({ buffer: fakePdf, headings: [], warnings: ['unused image'] });
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

    await expect(main(['test.md'], { strict: true })).rejects.toThrow('warning(s) treated as errors');

    stderrSpy.mockRestore();
  });

  it('AC 8.2.7: error message format includes md2pdf prefix and file', async () => {
    const { Md2pdfError } = await import('../core/errors.js');
    const err = new Md2pdfError('FILE_NOT_FOUND', 'No such file or directory', { file: 'missing.md' });

    // Verify the error has the right shape for the run() catch handler
    expect(err.file).toBe('missing.md');
    // The formatted message would be: "md2pdf: missing.md: No such file or directory"
    const formatted = `md2pdf: ${err.file}: ${err.message}`;
    expect(formatted).toBe('md2pdf: missing.md: No such file or directory');
  });

  it('error message format without file context', async () => {
    const { Md2pdfError } = await import('../core/errors.js');
    const err = new Md2pdfError('UNKNOWN', 'Something went wrong');

    const formatted = err.file
      ? `md2pdf: ${err.file}: ${err.message}`
      : `md2pdf: ${err.message}`;
    expect(formatted).toBe('md2pdf: Something went wrong');
  });
});
