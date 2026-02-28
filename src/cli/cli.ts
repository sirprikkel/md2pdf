import { Command } from 'commander';
import { readFile, writeFile, mkdir, access, unlink } from 'node:fs/promises';
import { resolve, dirname, basename, join } from 'node:path';
import { createRequire } from 'node:module';
import { parseMarkdown, parseMarkdownWithFrontmatter } from '../core/parser.js';
import { renderToPdf } from '../renderers/pdf-renderer.js';
import type { ConvertOptions } from '../core/types.js';
import { Logger } from '../core/logger.js';
import { resolveConfig } from '../config/index.js';
import { loadTheme } from '../themes/theme-loader.js';
import type { ThemeConfig } from '../themes/types.js';
import { expandGlobs } from './glob.js';
import { readStdin } from './stdin.js';
import { Md2pdfError } from '../core/errors.js';

/**
 * Resolve the output path for a given input file.
 */
export function resolveOutputPath(
  inputFile: string,
  output?: string,
  isMulti?: boolean,
): string {
  if (!output) {
    return inputFile.replace(/\.md$/i, '.pdf');
  }
  if (isMulti || output.endsWith('/') || output.endsWith('\\')) {
    return join(output, basename(inputFile).replace(/\.md$/i, '.pdf'));
  }
  return output;
}

/**
 * Build ConvertOptions from CLI option flags.
 */
function buildConvertOptions(opts: Record<string, unknown>): ConvertOptions {
  const convertOpts: ConvertOptions = {};

  if (opts.pageSize !== undefined) convertOpts.pageSize = opts.pageSize as string;
  if (opts.toc === true) convertOpts.toc = true;
  if (opts.lineNumbers === true) convertOpts.lineNumbers = true;
  if (opts.verbose === true) convertOpts.verbose = true;
  if (opts.quiet === true) convertOpts.quiet = true;
  if (opts.imageTimeout !== undefined) convertOpts.imageTimeout = opts.imageTimeout as number;
  if (opts.headerLogo !== undefined) convertOpts.headerLogo = opts.headerLogo as string;
  if (opts.theme !== undefined) convertOpts.theme = opts.theme as string;
  if (opts.config !== undefined) convertOpts.config = opts.config as string;
  if (opts.strict === true) convertOpts.strict = true;

  // Commander's --no-header sets opts.header to false
  if (opts.header === false) {
    convertOpts.noHeader = true;
  } else if (typeof opts.header === 'string') {
    convertOpts.header = opts.header;
  }

  if (opts.footer === false) {
    convertOpts.noFooter = true;
  } else if (typeof opts.footer === 'string') {
    convertOpts.footer = opts.footer;
  }

  if (typeof opts.margins === 'string') {
    try {
      convertOpts.margins = JSON.parse(opts.margins);
    } catch {
      throw new Md2pdfError('INVALID_OPTIONS', `Invalid JSON for --margins: ${opts.margins}`);
    }
  }

  return convertOpts;
}

/**
 * Core conversion function — testable without CLI parsing.
 */
export async function main(
  files: string[],
  opts: Record<string, unknown>,
): Promise<void> {
  const hasStdin = files.includes('-');
  const regularFiles = files.filter((f) => f !== '-');

  // Validate all regular files exist first (fail fast)
  for (const file of regularFiles) {
    const filePath = resolve(file);
    try {
      await access(filePath);
    } catch (err: unknown) {
      const nodeErr = err as NodeJS.ErrnoException;
      if (nodeErr.code === 'EACCES') {
        throw new Md2pdfError('PERMISSION_DENIED', 'Permission denied', { file });
      }
      throw new Md2pdfError('FILE_NOT_FOUND', 'No such file or directory', { file });
    }
  }

  const output = opts.output as string | undefined;
  const cliOpts = buildConvertOptions(opts);

  // Mutual exclusivity check
  if (cliOpts.verbose && cliOpts.quiet) {
    throw new Md2pdfError('INVALID_OPTIONS', '--verbose and --quiet are mutually exclusive');
  }

  const convertOpts = await resolveConfig(cliOpts);
  const logger = new Logger({ verbose: convertOpts.verbose, quiet: convertOpts.quiet });

  // Load custom theme if specified
  let resolvedTheme: ThemeConfig | undefined;
  if (convertOpts.theme) {
    try {
      resolvedTheme = await loadTheme(convertOpts.theme);
      logger.verbose(`Theme loaded: ${convertOpts.theme}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      throw new Md2pdfError('THEME_NOT_FOUND', `Theme file not found: ${convertOpts.theme}\n${message}`);
    }
  }

  // Collect all warnings across conversions
  const allWarnings: string[] = [];

  // Handle stdin if `-` was passed
  if (hasStdin) {
    if (process.stdin.isTTY) {
      process.stderr.write('Reading from stdin... (press Ctrl+D to end input)\n');
    }

    const content = await readStdin();
    if (content.length === 0) {
      throw new Md2pdfError('NO_INPUT', 'No input received from stdin');
    }

    const { ast, frontmatter } = parseMarkdownWithFrontmatter(content);
    const result = await renderToPdf(ast, {
      sourceFile: undefined,
      convertOptions: convertOpts,
      frontmatter,
      theme: resolvedTheme,
    });
    allWarnings.push(...result.warnings);

    if (output) {
      const outputPath = resolve(output);
      logger.verbose(`Converting: stdin → ${outputPath}`);
      await mkdir(dirname(outputPath), { recursive: true });
      try {
        await writeFile(outputPath, result.buffer);
      } catch (err: unknown) {
        try { await unlink(outputPath); } catch { /* ignore */ }
        const nodeErr = err as NodeJS.ErrnoException;
        const detail = nodeErr.code === 'EACCES' ? 'Permission denied' : `Cannot write output: ${(err as Error).message}`;
        throw new Md2pdfError('WRITE_FAILED', detail, { file: outputPath });
      }
    } else {
      logger.verbose('Converting: stdin → stdout');
      process.stdout.write(result.buffer);
    }
  }

  // Handle regular files
  const isMulti = regularFiles.length > 1 || (hasStdin && regularFiles.length > 0);

  for (const file of regularFiles) {
    const filePath = resolve(file);
    const content = await readFile(filePath, 'utf-8');
    const { ast, frontmatter } = parseMarkdownWithFrontmatter(content);
    const result = await renderToPdf(ast, {
      sourceFile: filePath,
      convertOptions: convertOpts,
      frontmatter,
      theme: resolvedTheme,
    });
    allWarnings.push(...result.warnings);

    const outputPath = resolve(resolveOutputPath(file, output, isMulti));

    logger.verbose(`Converting: ${file} → ${outputPath}`);

    await mkdir(dirname(outputPath), { recursive: true });
    try {
      await writeFile(outputPath, result.buffer);
    } catch (err: unknown) {
      // Attempt cleanup of partial output
      try { await unlink(outputPath); } catch { /* ignore */ }
      const nodeErr = err as NodeJS.ErrnoException;
      const detail = nodeErr.code === 'EACCES' ? 'Permission denied' : `Cannot write output: ${(err as Error).message}`;
      throw new Md2pdfError('WRITE_FAILED', detail, { file: outputPath });
    }
  }

  // Strict mode: throw if any warnings were collected
  if (convertOpts.strict && allWarnings.length > 0) {
    for (const w of allWarnings) {
      logger.error(`warning treated as error: ${w}`);
    }
    throw new Md2pdfError('STRICT_WARNINGS', `${allWarnings.length} warning(s) treated as errors in strict mode`);
  }
}

/**
 * CLI entry point — wires Commander and calls main().
 */
export function run(argv?: string[]): void {
  const require = createRequire(import.meta.url);
  const pkg = require('../../package.json') as { version: string };

  const program = new Command();
  program
    .name('md2pdf')
    .description('Convert Markdown files to PDF')
    .version(pkg.version)
    .argument('[files...]', 'Markdown files or - for stdin')
    .option('-o, --output <path>', 'Output file or directory')
    .option('--page-size <size>', 'Page size (A4, Letter, Legal, etc.)')
    .option('--toc', 'Generate table of contents')
    .option('--no-header', 'Suppress header')
    .option('--no-footer', 'Suppress footer')
    .option('--line-numbers', 'Show line numbers in code blocks')
    .option('--verbose', 'Verbose logging')
    .option('--quiet', 'Suppress warnings')
    .option('--header <text>', 'Header text template')
    .option('--footer <text>', 'Footer text template')
    .option('--header-logo <path>', 'Path to header logo image')
    .option('--margins <json>', 'Page margins as JSON')
    .option('--image-timeout <ms>', 'Timeout for remote image fetches', parseInt)
    .option('--theme <path>', 'Path to CSS theme file')
    .option('--config <path>', 'Path to config file')
    .option('--strict', 'Treat warnings as errors')
    .action(async (files: string[], opts: Record<string, unknown>) => {
      if (!files || files.length === 0) {
        throw new Md2pdfError('NO_INPUT', 'No input files specified');
      }
      const stdinTokens = files.filter((f) => f === '-');
      const regularFiles = files.filter((f) => f !== '-');
      const expanded = regularFiles.length > 0 ? await expandGlobs(regularFiles) : [];
      await main([...stdinTokens, ...expanded], opts);
    });

  program.parseAsync(argv ?? process.argv).catch((err: Error) => {
    if (err instanceof Md2pdfError && err.file) {
      process.stderr.write(`md2pdf: ${err.file}: ${err.message}\n`);
    } else {
      process.stderr.write(`md2pdf: ${err.message}\n`);
    }
    process.exitCode = 1;
  });
}
