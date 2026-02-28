import { describe, it, expect } from 'vitest';
import { validateConfig } from './schema.js';

describe('validateConfig', () => {
  it('accepts valid config', () => {
    const result = validateConfig({
      pageSize: 'A4',
      toc: true,
      margins: { top: 50, bottom: 50 },
      verbose: false,
    });
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('accepts null/undefined as empty config', () => {
    expect(validateConfig(null).valid).toBe(true);
    expect(validateConfig(undefined).valid).toBe(true);
  });

  it('rejects non-object config', () => {
    const result = validateConfig('string');
    expect(result.valid).toBe(false);
    expect(result.errors[0].key).toBe('(root)');
  });

  it('rejects unknown keys', () => {
    const result = validateConfig({ unknownKey: 'value' });
    expect(result.valid).toBe(false);
    expect(result.errors[0].key).toBe('unknownKey');
  });

  it('rejects invalid pageSize', () => {
    const result = validateConfig({ pageSize: 'Tabloid' });
    expect(result.valid).toBe(false);
    expect(result.errors[0].key).toBe('pageSize');
  });

  it('rejects wrong type for boolean fields', () => {
    const result = validateConfig({ toc: 'yes' });
    expect(result.valid).toBe(false);
    expect(result.errors[0].key).toBe('toc');
  });

  it('rejects invalid margins', () => {
    const result = validateConfig({ margins: { top: 'big' } });
    expect(result.valid).toBe(false);
    expect(result.errors[0].key).toBe('margins.top');
  });

  it('rejects negative margins', () => {
    const result = validateConfig({ margins: { left: -10 } });
    expect(result.valid).toBe(false);
  });
});
