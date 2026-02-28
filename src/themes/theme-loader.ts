import { readFile } from 'node:fs/promises';
import { getSharedLogger } from '../core/logger.js';
import { DEFAULT_THEME } from './default-theme.js';
import type { ThemeConfig, ElementStyle, CodeBlockStyle } from './types.js';

/** Map CSS selectors to ThemeConfig keys */
const SELECTOR_MAP: Record<string, keyof ThemeConfig> = {
  h1: 'heading1',
  h2: 'heading2',
  h3: 'heading3',
  h4: 'heading4',
  h5: 'heading5',
  h6: 'heading6',
  p: 'paragraph',
  code: 'code',
  pre: 'codeBlock',
  'pre code': 'codeBlock',
  blockquote: 'blockquote',
  a: 'link',
};

/** CSS properties that only apply to codeBlock */
const CODE_BLOCK_ONLY_PROPS = new Set(['background-color', 'padding']);

/** Supported CSS properties */
const SUPPORTED_PROPERTIES = new Set([
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'color',
  'background-color',
  'line-height',
  'text-align',
  'margin-top',
  'margin-bottom',
  'margin',
  'padding',
]);

/** Result of parsing CSS theme content */
export interface ParseCssThemeResult {
  theme: Partial<ThemeConfig>;
  warnings: string[];
}

/**
 * Strip CSS comments from content.
 */
function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/**
 * Parse a CSS value with units to points.
 * Supports px (converted to pt at 0.75 ratio) and pt.
 */
function parseUnit(value: string): number | null {
  const trimmed = value.trim();
  const pxMatch = trimmed.match(/^([\d.]+)\s*px$/);
  if (pxMatch) {
    return parseFloat(pxMatch[1]) * 0.75;
  }
  const ptMatch = trimmed.match(/^([\d.]+)\s*pt$/);
  if (ptMatch) {
    return parseFloat(ptMatch[1]);
  }
  const numMatch = trimmed.match(/^([\d.]+)$/);
  if (numMatch) {
    return parseFloat(numMatch[1]);
  }
  return null;
}

/**
 * Map a CSS property + value to ElementStyle fields.
 * Returns the mapped fields and any warnings.
 */
function mapProperty(
  property: string,
  value: string,
  selector: string,
  themeKey: keyof ThemeConfig,
): { fields: Record<string, unknown>; warnings: string[] } {
  const fields: Record<string, unknown> = {};
  const warnings: string[] = [];
  const trimValue = value.trim();

  // Check if property is code-block-only and warn if used elsewhere
  if (CODE_BLOCK_ONLY_PROPS.has(property) && themeKey !== 'codeBlock') {
    warnings.push(`Property '${property}' on '${selector}' is only supported for code blocks (pre/pre code) — ignored`);
    return { fields, warnings };
  }

  switch (property) {
    case 'font-family':
      fields.fontFamily = trimValue.replace(/['"]/g, '');
      break;

    case 'font-size': {
      const size = parseUnit(trimValue);
      if (size !== null) {
        fields.fontSize = size;
      } else {
        warnings.push(`Cannot parse font-size value '${trimValue}' on '${selector}' — ignored`);
      }
      break;
    }

    case 'font-weight':
      if (trimValue === 'bold' || trimValue === '700') {
        fields.fontWeight = 'bold';
      } else {
        fields.fontWeight = 'normal';
      }
      break;

    case 'font-style':
      if (trimValue === 'italic') {
        fields.fontStyle = 'italic';
      } else {
        fields.fontStyle = 'normal';
      }
      break;

    case 'color':
      fields.color = trimValue;
      break;

    case 'background-color':
      fields.backgroundColor = trimValue;
      break;

    case 'line-height': {
      const lh = parseFloat(trimValue);
      if (!isNaN(lh)) {
        fields.lineHeight = lh;
      } else {
        warnings.push(`Cannot parse line-height value '${trimValue}' on '${selector}' — ignored`);
      }
      break;
    }

    case 'text-align':
      if (['left', 'center', 'right', 'justify'].includes(trimValue)) {
        fields.textAlign = trimValue;
      } else {
        warnings.push(`Unsupported text-align value '${trimValue}' on '${selector}' — ignored`);
      }
      break;

    case 'margin-top': {
      const mt = parseUnit(trimValue);
      if (mt !== null) {
        fields.marginTop = mt;
      } else {
        warnings.push(`Cannot parse margin-top value '${trimValue}' on '${selector}' — ignored`);
      }
      break;
    }

    case 'margin-bottom': {
      const mb = parseUnit(trimValue);
      if (mb !== null) {
        fields.marginBottom = mb;
      } else {
        warnings.push(`Cannot parse margin-bottom value '${trimValue}' on '${selector}' — ignored`);
      }
      break;
    }

    case 'margin': {
      // Shorthand: extract top/bottom only (first = top, third or first = bottom for 1-2 value shorthand)
      const parts = trimValue.split(/\s+/);
      if (parts.length === 1) {
        const val = parseUnit(parts[0]);
        if (val !== null) {
          fields.marginTop = val;
          fields.marginBottom = val;
        }
      } else if (parts.length >= 2) {
        const top = parseUnit(parts[0]);
        const bottom = parts.length >= 3 ? parseUnit(parts[2]) : top !== null ? top : null;
        if (top !== null) fields.marginTop = top;
        if (bottom !== null) fields.marginBottom = bottom;
      }
      break;
    }

    case 'padding': {
      const pad = parseUnit(trimValue);
      if (pad !== null) {
        fields.padding = pad;
      } else {
        warnings.push(`Cannot parse padding value '${trimValue}' on '${selector}' — ignored`);
      }
      break;
    }

    default:
      warnings.push(`Unsupported CSS property '${property}' on '${selector}' — ignored`);
      break;
  }

  return { fields, warnings };
}

/**
 * Parse CSS content into a partial ThemeConfig.
 * Only supports the documented subset of CSS selectors and properties.
 */
export function parseCssTheme(cssContent: string): ParseCssThemeResult {
  const warnings: string[] = [];
  const theme: Record<string, Record<string, unknown>> = {};

  const cleaned = stripComments(cssContent);

  // Check for media queries and warn
  if (/@media\b/.test(cleaned)) {
    warnings.push('Media queries are not supported — ignored');
  }

  // Match rule blocks: selector { declarations }
  const ruleRegex = /([^{}@]+?)\s*\{([^}]*)\}/g;
  let match: RegExpExecArray | null;

  while ((match = ruleRegex.exec(cleaned)) !== null) {
    const rawSelector = match[1].trim();
    const declarations = match[2].trim();

    // Skip @-rules content
    if (rawSelector.startsWith('@')) continue;

    const themeKey = SELECTOR_MAP[rawSelector];
    if (!themeKey) {
      warnings.push(`Unknown CSS selector '${rawSelector}' — ignored`);
      continue;
    }

    if (!theme[themeKey]) {
      theme[themeKey] = {};
    }

    // Parse declarations
    const declParts = declarations.split(';').filter((d) => d.trim().length > 0);
    for (const decl of declParts) {
      const colonIdx = decl.indexOf(':');
      if (colonIdx === -1) continue;

      const property = decl.substring(0, colonIdx).trim();
      const value = decl.substring(colonIdx + 1).trim();

      if (!SUPPORTED_PROPERTIES.has(property)) {
        warnings.push(`Unsupported CSS property '${property}' on '${rawSelector}' — ignored`);
        continue;
      }

      const { fields, warnings: propWarnings } = mapProperty(property, value, rawSelector, themeKey);
      warnings.push(...propWarnings);
      Object.assign(theme[themeKey], fields);
    }
  }

  return { theme: theme as unknown as Partial<ThemeConfig>, warnings };
}

/**
 * Deep-merge a partial theme into the default theme.
 */
export function mergeTheme(partial: Partial<ThemeConfig>): ThemeConfig {
  const result: Record<string, unknown> = {};

  for (const [key, defaultValue] of Object.entries(DEFAULT_THEME)) {
    const override = (partial as Record<string, unknown>)[key];
    if (override && typeof override === 'object' && typeof defaultValue === 'object') {
      result[key] = { ...defaultValue, ...override };
    } else {
      result[key] = defaultValue;
    }
  }

  return result as unknown as ThemeConfig;
}

/**
 * Load a CSS theme file, parse it, and merge with defaults.
 * Logs warnings for unsupported properties.
 * Throws if file is not found.
 */
export async function loadTheme(themePath: string): Promise<ThemeConfig> {
  const content = await readFile(themePath, 'utf-8');
  const { theme, warnings } = parseCssTheme(content);

  const logger = getSharedLogger();
  for (const warning of warnings) {
    logger.warn(`Theme: ${warning}`);
  }

  return mergeTheme(theme);
}
