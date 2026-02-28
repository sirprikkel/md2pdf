import fg from 'fast-glob';
import { Md2pdfError } from '../core/errors.js';

/**
 * Check if a string contains glob metacharacters.
 */
export function isGlobPattern(pattern: string): boolean {
  return /[*?{[\]]/.test(pattern);
}

/**
 * Expand an array of file paths and/or glob patterns into a deduplicated
 * list of resolved file paths.
 *
 * - Plain file paths are passed through as-is.
 * - Glob patterns are expanded via fast-glob.
 * - If a glob pattern matches zero files, an error is thrown.
 * - Duplicate paths are removed.
 */
export async function expandGlobs(patterns: string[]): Promise<string[]> {
  const files = new Set<string>();

  for (const pattern of patterns) {
    if (isGlobPattern(pattern)) {
      const matches = await fg(pattern, { dot: false, onlyFiles: true });
      if (matches.length === 0) {
        throw new Md2pdfError('NO_MATCH', `No files matched: ${pattern}`);
      }
      for (const m of matches) {
        files.add(m);
      }
    } else {
      files.add(pattern);
    }
  }

  return [...files];
}
