import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { parseCssTheme, loadTheme, mergeTheme } from './theme-loader.js';
import { DEFAULT_THEME } from './default-theme.js';

describe('parseCssTheme', () => {
  it('parses valid CSS with basic selectors and properties', () => {
    const css = `
      h1 {
        font-size: 32pt;
        font-weight: bold;
        color: #ff0000;
      }
      p {
        font-size: 12pt;
        line-height: 1.8;
        color: #333;
      }
    `;
    const { theme, warnings } = parseCssTheme(css);
    expect(warnings).toHaveLength(0);
    expect(theme.heading1).toEqual({
      fontSize: 32,
      fontWeight: 'bold',
      color: '#ff0000',
    });
    expect(theme.paragraph).toEqual({
      fontSize: 12,
      lineHeight: 1.8,
      color: '#333',
    });
  });

  it('converts px to pt (0.75 ratio)', () => {
    const css = `h2 { font-size: 24px; margin-top: 16px; }`;
    const { theme, warnings } = parseCssTheme(css);
    expect(warnings).toHaveLength(0);
    expect(theme.heading2).toEqual({
      fontSize: 18, // 24 * 0.75
      marginTop: 12, // 16 * 0.75
    });
  });

  it('maps font-weight bold/700 correctly', () => {
    const css = `
      h1 { font-weight: 700; }
      h2 { font-weight: normal; }
    `;
    const { theme } = parseCssTheme(css);
    expect(theme.heading1).toMatchObject({ fontWeight: 'bold' });
    expect(theme.heading2).toMatchObject({ fontWeight: 'normal' });
  });

  it('maps font-style italic correctly', () => {
    const css = `blockquote { font-style: italic; }`;
    const { theme } = parseCssTheme(css);
    expect(theme.blockquote).toMatchObject({ fontStyle: 'italic' });
  });

  it('strips quotes from font-family', () => {
    const css = `p { font-family: "Helvetica Neue"; }`;
    const { theme } = parseCssTheme(css);
    expect(theme.paragraph).toMatchObject({ fontFamily: 'Helvetica Neue' });
  });

  it('parses text-align values', () => {
    const css = `p { text-align: center; }`;
    const { theme } = parseCssTheme(css);
    expect(theme.paragraph).toMatchObject({ textAlign: 'center' });
  });

  it('parses margin shorthand (single value)', () => {
    const css = `h3 { margin: 10pt; }`;
    const { theme } = parseCssTheme(css);
    expect(theme.heading3).toMatchObject({ marginTop: 10, marginBottom: 10 });
  });

  it('parses margin shorthand (multiple values, extracts top/bottom)', () => {
    const css = `h3 { margin: 10pt 5pt 20pt 5pt; }`;
    const { theme } = parseCssTheme(css);
    expect(theme.heading3).toMatchObject({ marginTop: 10, marginBottom: 20 });
  });

  it('maps pre selector to codeBlock', () => {
    const css = `pre { background-color: #282c34; padding: 12pt; font-size: 9pt; }`;
    const { theme, warnings } = parseCssTheme(css);
    expect(warnings).toHaveLength(0);
    expect(theme.codeBlock).toMatchObject({
      backgroundColor: '#282c34',
      padding: 12,
      fontSize: 9,
    });
  });

  it('maps "pre code" selector to codeBlock', () => {
    const css = `pre code { font-family: 'Fira Code'; }`;
    const { theme } = parseCssTheme(css);
    expect(theme.codeBlock).toMatchObject({ fontFamily: 'Fira Code' });
  });

  it('maps a selector to link', () => {
    const css = `a { color: #e74c3c; }`;
    const { theme } = parseCssTheme(css);
    expect(theme.link).toMatchObject({ color: '#e74c3c' });
  });

  it('warns on unsupported properties', () => {
    const css = `p { display: flex; position: absolute; color: red; }`;
    const { theme, warnings } = parseCssTheme(css);
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toContain('display');
    expect(warnings[1]).toContain('position');
    expect(theme.paragraph).toMatchObject({ color: 'red' });
  });

  it('warns on unknown selectors', () => {
    const css = `.custom { color: red; }`;
    const { warnings } = parseCssTheme(css);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('.custom');
  });

  it('warns on background-color used on non-codeBlock', () => {
    const css = `p { background-color: #fff; }`;
    const { theme, warnings } = parseCssTheme(css);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('background-color');
    expect(warnings[0]).toContain('only supported for code blocks');
    expect(theme.paragraph).not.toHaveProperty('backgroundColor');
  });

  it('warns on padding used on non-codeBlock', () => {
    const css = `h1 { padding: 10pt; }`;
    const { warnings } = parseCssTheme(css);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('padding');
  });

  it('handles empty CSS', () => {
    const { theme, warnings } = parseCssTheme('');
    expect(warnings).toHaveLength(0);
    expect(Object.keys(theme)).toHaveLength(0);
  });

  it('handles CSS comments', () => {
    const css = `
      /* This is a comment */
      h1 {
        /* heading color */
        color: blue;
      }
    `;
    const { theme, warnings } = parseCssTheme(css);
    expect(warnings).toHaveLength(0);
    expect(theme.heading1).toMatchObject({ color: 'blue' });
  });

  it('warns on media queries', () => {
    const css = `@media print { h1 { color: black; } }`;
    const { warnings } = parseCssTheme(css);
    expect(warnings.some((w) => w.includes('Media queries'))).toBe(true);
  });

  it('warns on unsupported text-align value', () => {
    const css = `p { text-align: start; }`;
    const { warnings } = parseCssTheme(css);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('text-align');
  });

  it('handles unitless font-size as points', () => {
    const css = `p { font-size: 14; }`;
    const { theme } = parseCssTheme(css);
    expect(theme.paragraph).toMatchObject({ fontSize: 14 });
  });
});

describe('mergeTheme', () => {
  it('returns default theme when partial is empty', () => {
    const result = mergeTheme({});
    expect(result).toEqual(DEFAULT_THEME);
  });

  it('overrides specific properties while keeping defaults', () => {
    const result = mergeTheme({
      heading1: { fontSize: 36, color: '#ff0000' } as any,
    });
    expect(result.heading1.fontSize).toBe(36);
    expect(result.heading1.color).toBe('#ff0000');
    expect(result.heading1.fontWeight).toBe('bold'); // from default
    expect(result.paragraph).toEqual(DEFAULT_THEME.paragraph); // untouched
  });
});

describe('loadTheme', () => {
  it('loads and merges a theme file', async () => {
    const themePath = join(__dirname, '../../themes/default.css');
    const theme = await loadTheme(themePath);
    // Should have all keys from DEFAULT_THEME
    expect(theme.heading1).toBeDefined();
    expect(theme.paragraph).toBeDefined();
    expect(theme.codeBlock).toBeDefined();
  });

  it('throws on nonexistent file', async () => {
    await expect(loadTheme('/nonexistent/theme.css')).rejects.toThrow();
  });
});
