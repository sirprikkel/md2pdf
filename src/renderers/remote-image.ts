import { Logger, getSharedLogger, type SourceContext } from '../core/logger.js';

const defaultLogger = getSharedLogger();

/**
 * Check if a URL is a remote URL (http:// or https://).
 */
export function isRemoteUrl(url: string): boolean {
  return url.startsWith('http://') || url.startsWith('https://');
}

/**
 * Fetch a remote image and return it as a Buffer.
 * Returns null on failure (timeout, network error, non-2xx, non-image content-type).
 * Logs warnings via Logger on failure.
 */
export async function fetchRemoteImage(
  url: string,
  timeoutMs: number = 10000,
  logger?: Logger,
  context?: SourceContext,
): Promise<Buffer | null> {
  const log = logger ?? defaultLogger;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      log.warn(`HTTP ${res.status} for image: ${url}`, context);
      return null;
    }

    // Check Content-Length before downloading (50MB limit)
    const contentLength = res.headers.get('content-length');
    const MAX_IMAGE_BYTES = 50 * 1024 * 1024; // 50MB
    if (contentLength && parseInt(contentLength, 10) > MAX_IMAGE_BYTES) {
      log.warn(`Remote image too large (${contentLength} bytes, max ${MAX_IMAGE_BYTES}): ${url}`, context);
      return null;
    }

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.startsWith('image/')) {
      log.warn(`Non-image content-type (${contentType}) for: ${url}`, context);
      return null;
    }

    // Stream with byte counter to enforce 50MB limit even without Content-Length
    const body = res.body;
    if (body) {
      const reader = body.getReader();
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_IMAGE_BYTES) {
          reader.cancel();
          log.warn(`Remote image exceeded ${MAX_IMAGE_BYTES} bytes during download: ${url}`, context);
          return null;
        }
        chunks.push(value);
      }
      return Buffer.concat(chunks);
    }
    // Fallback for environments without ReadableStream body
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength > MAX_IMAGE_BYTES) {
      log.warn(`Remote image exceeded ${MAX_IMAGE_BYTES} bytes: ${url}`, context);
      return null;
    }
    return buf;
  } catch (err: unknown) {
    clearTimeout(timer);
    const message = err instanceof Error ? err.message : String(err);
    log.warn(`Failed to fetch image ${url}: ${message}`, context);
    return null;
  }
}
