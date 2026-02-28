import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Logger } from './logger.js';

describe('Logger', () => {
  let stderrSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('warn() with source context', () => {
    it('formats warning with file and line', () => {
      const logger = new Logger();
      logger.warn('Image not found', { file: 'doc.md', line: 42 });
      expect(stderrSpy).toHaveBeenCalledWith('[warn] [doc.md:42] Image not found\n');
      expect(logger.warnings).toEqual(['[doc.md:42] Image not found']);
    });

    it('formats warning with file only', () => {
      const logger = new Logger();
      logger.warn('Bad page size', { file: 'readme.md' });
      expect(stderrSpy).toHaveBeenCalledWith('[warn] [readme.md] Bad page size\n');
    });

    it('formats warning with line only', () => {
      const logger = new Logger();
      logger.warn('Missing alt text', { line: 10 });
      expect(stderrSpy).toHaveBeenCalledWith('[warn] [10] Missing alt text\n');
    });

    it('formats warning without context', () => {
      const logger = new Logger();
      logger.warn('General warning');
      expect(stderrSpy).toHaveBeenCalledWith('[warn] General warning\n');
      expect(logger.warnings).toEqual(['General warning']);
    });

    it('formats warning with empty context object', () => {
      const logger = new Logger();
      logger.warn('No context', {});
      expect(stderrSpy).toHaveBeenCalledWith('[warn] No context\n');
    });
  });

  describe('error() with source context', () => {
    it('formats error with file and line', () => {
      const logger = new Logger();
      logger.error('Fatal error', { file: 'input.md', line: 5 });
      expect(stderrSpy).toHaveBeenCalledWith('[error] [input.md:5] Fatal error\n');
    });

    it('formats error without context', () => {
      const logger = new Logger();
      logger.error('Something broke');
      expect(stderrSpy).toHaveBeenCalledWith('[error] Something broke\n');
    });
  });

  describe('warning collection', () => {
    it('collects all warnings with context', () => {
      const logger = new Logger();
      logger.warn('First', { file: 'a.md', line: 1 });
      logger.warn('Second', { file: 'b.md', line: 2 });
      logger.warn('Third');
      expect(logger.warningCount).toBe(3);
      expect(logger.warnings).toEqual([
        '[a.md:1] First',
        '[b.md:2] Second',
        'Third',
      ]);
    });
  });

  describe('quiet mode', () => {
    it('suppresses stderr but still collects warnings', () => {
      const logger = new Logger({ quiet: true });
      logger.warn('Silent warning', { file: 'test.md', line: 7 });
      expect(stderrSpy).not.toHaveBeenCalled();
      expect(logger.warnings).toEqual(['[test.md:7] Silent warning']);
    });
  });
});
