import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mergeConfig, loadConfigFile } from './config.js';
import { DEFAULT_CONFIG } from './defaults.js';
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

describe('mergeConfig', () => {
  it('returns defaults when no overrides', () => {
    const result = mergeConfig();
    expect(result.pageSize).toBe(DEFAULT_CONFIG.pageSize);
    expect(result.toc).toBe(DEFAULT_CONFIG.toc);
  });

  it('overrides with last-wins', () => {
    const result = mergeConfig(
      { pageSize: 'Letter' },
      { pageSize: 'A4' },
    );
    expect(result.pageSize).toBe('A4');
  });

  it('deep merges margins', () => {
    const result = mergeConfig(
      { margins: { top: 50, right: 72, bottom: 72, left: 72 } },
      { margins: { top: 100 } },
    );
    expect(result.margins!.top).toBe(100);
    expect(result.margins!.right).toBe(72);
  });

  it('CLI overrides global and project', () => {
    const result = mergeConfig(
      { toc: true, pageSize: 'Letter' },  // global
      { pageSize: 'A4' },                  // project
      { toc: false },                       // CLI
    );
    expect(result.toc).toBe(false);
    expect(result.pageSize).toBe('A4');
  });
});

describe('loadConfigFile', () => {
  const tmpDir = join(tmpdir(), 'md2pdf-test-' + Date.now());

  beforeEach(async () => {
    await mkdir(tmpDir, { recursive: true });
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('loads valid YAML config', async () => {
    const configPath = join(tmpDir, '.md2pdf.yaml');
    await writeFile(configPath, 'pageSize: Letter\ntoc: true\n');
    const result = await loadConfigFile(configPath);
    expect(result.pageSize).toBe('Letter');
    expect(result.toc).toBe(true);
  });

  it('returns empty object for empty file', async () => {
    const configPath = join(tmpDir, '.md2pdf.yaml');
    await writeFile(configPath, '');
    const result = await loadConfigFile(configPath);
    expect(result).toEqual({});
  });

  it('throws on invalid YAML', async () => {
    const configPath = join(tmpDir, '.md2pdf.yaml');
    await writeFile(configPath, 'pageSize: Tabloid\n');
    await expect(loadConfigFile(configPath)).rejects.toThrow('Invalid config');
  });
});
