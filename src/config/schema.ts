import { VALID_PAGE_SIZES } from './defaults.js';

/** A config validation error */
export interface ConfigError {
  key: string;
  message: string;
}

/** Known config keys and their expected types */
const KNOWN_KEYS: Record<string, string> = {
  pageSize: 'string',
  margins: 'object',
  toc: 'boolean',
  theme: 'string',
  lineNumbers: 'boolean',
  header: 'string',
  footer: 'string',
  headerLogo: 'string',
  noHeader: 'boolean',
  noFooter: 'boolean',
  imageTimeout: 'number',
  strict: 'boolean',
  verbose: 'boolean',
  quiet: 'boolean',
};

const MARGIN_KEYS = ['top', 'right', 'bottom', 'left'];

/**
 * Validate a raw config object parsed from YAML.
 * Returns validation result with any errors found.
 */
export function validateConfig(raw: unknown): { valid: boolean; errors: ConfigError[] } {
  const errors: ConfigError[] = [];

  if (raw === null || raw === undefined) {
    return { valid: true, errors: [] };
  }

  if (typeof raw !== 'object' || Array.isArray(raw)) {
    errors.push({ key: '(root)', message: 'Config must be a YAML mapping (object)' });
    return { valid: false, errors };
  }

  const obj = raw as Record<string, unknown>;

  for (const key of Object.keys(obj)) {
    if (!(key in KNOWN_KEYS)) {
      errors.push({ key, message: `Unknown config key: ${key}` });
      continue;
    }

    const expectedType = KNOWN_KEYS[key];
    const value = obj[key];

    if (value === null || value === undefined) {
      continue;
    }

    if (key === 'margins') {
      if (typeof value !== 'object' || Array.isArray(value)) {
        errors.push({ key: 'margins', message: 'margins must be an object with top, right, bottom, left' });
        continue;
      }
      const marginsObj = value as Record<string, unknown>;
      for (const mk of Object.keys(marginsObj)) {
        if (!MARGIN_KEYS.includes(mk)) {
          errors.push({ key: `margins.${mk}`, message: `Unknown margin key: ${mk}` });
        } else if (typeof marginsObj[mk] !== 'number' || marginsObj[mk] as number < 0) {
          errors.push({ key: `margins.${mk}`, message: `margins.${mk} must be a non-negative number` });
        }
      }
      continue;
    }

    if (typeof value !== expectedType) {
      errors.push({ key, message: `${key} must be a ${expectedType}, got ${typeof value}` });
      continue;
    }

    if (key === 'pageSize' && !VALID_PAGE_SIZES.includes(value as typeof VALID_PAGE_SIZES[number])) {
      errors.push({ key: 'pageSize', message: `Invalid pageSize: ${String(value)}. Must be one of: ${VALID_PAGE_SIZES.join(', ')}` });
    }

    if (key === 'imageTimeout' && (value as number) < 0) {
      errors.push({ key: 'imageTimeout', message: 'imageTimeout must be a non-negative number' });
    }
  }

  return { valid: errors.length === 0, errors };
}
