import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Readable } from 'node:stream';

describe('readStdin', () => {
  let originalStdin: typeof process.stdin;

  beforeEach(() => {
    originalStdin = process.stdin;
  });

  afterEach(() => {
    Object.defineProperty(process, 'stdin', { value: originalStdin, writable: true });
  });

  function mockStdin(content: string) {
    const readable = new Readable({
      read() {
        this.push(content);
        this.push(null);
      },
    });
    (readable as any).isTTY = false;
    (readable as any).setEncoding = vi.fn();
    Object.defineProperty(process, 'stdin', { value: readable, writable: true });
  }

  function mockEmptyStdin() {
    const readable = new Readable({
      read() {
        this.push(null);
      },
    });
    (readable as any).isTTY = false;
    (readable as any).setEncoding = vi.fn();
    Object.defineProperty(process, 'stdin', { value: readable, writable: true });
  }

  it('reads content from stdin stream', async () => {
    mockStdin('# Hello World\n\nSome content');
    // Dynamic import to pick up mocked stdin
    const { readStdin } = await import('./stdin.js');
    const result = await readStdin();
    expect(result).toBe('# Hello World\n\nSome content');
  });

  it('returns empty string for empty stream', async () => {
    mockEmptyStdin();
    const { readStdin } = await import('./stdin.js');
    const result = await readStdin();
    expect(result).toBe('');
  });
});
