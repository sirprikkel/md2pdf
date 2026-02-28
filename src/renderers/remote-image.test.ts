import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isRemoteUrl, fetchRemoteImage } from './remote-image.js';

describe('isRemoteUrl', () => {
  it('returns true for http:// URLs', () => {
    expect(isRemoteUrl('http://example.com/image.png')).toBe(true);
  });

  it('returns true for https:// URLs', () => {
    expect(isRemoteUrl('https://example.com/image.png')).toBe(true);
  });

  it('returns false for relative paths', () => {
    expect(isRemoteUrl('./images/photo.png')).toBe(false);
  });

  it('returns false for absolute paths', () => {
    expect(isRemoteUrl('/home/user/image.png')).toBe(false);
  });
});

describe('fetchRemoteImage', () => {
  let stderrSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    stderrSpy.mockRestore();
    vi.restoreAllMocks();
  });

  it('returns Buffer on successful fetch with image content-type', async () => {
    const fakeImage = Buffer.from([0x89, 0x50, 0x4e, 0x47]); // PNG magic bytes
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'image/png' }),
      arrayBuffer: () => Promise.resolve(fakeImage.buffer.slice(fakeImage.byteOffset, fakeImage.byteOffset + fakeImage.byteLength)),
    }));

    const result = await fetchRemoteImage('https://example.com/img.png');
    expect(result).toBeInstanceOf(Buffer);
    expect(result!.length).toBe(4);
  });

  it('returns null and warns on HTTP 404', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      headers: new Headers(),
    }));

    const result = await fetchRemoteImage('https://example.com/missing.png');
    expect(result).toBeNull();
    expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('HTTP 404'));
  });

  it('returns null and warns on non-image content-type', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'text/html' }),
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
    }));

    const result = await fetchRemoteImage('https://example.com/page.html');
    expect(result).toBeNull();
    expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('Non-image content-type'));
  });

  it('returns null and warns on network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ENOTFOUND')));

    const result = await fetchRemoteImage('https://nonexistent.invalid/img.png');
    expect(result).toBeNull();
    expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('Failed to fetch image'));
    expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('ENOTFOUND'));
  });

  it('returns null and warns on timeout (abort)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation((_url: string, opts: { signal: AbortSignal }) => {
      return new Promise((_resolve, reject) => {
        opts.signal.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'));
        });
      });
    }));

    const result = await fetchRemoteImage('https://slow.example.com/img.png', 50);
    expect(result).toBeNull();
    expect(stderrSpy).toHaveBeenCalledWith(expect.stringContaining('Failed to fetch image'));
  });
});
