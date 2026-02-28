import { readFile, access } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { parseDocument } from 'yaml';
import type { ConvertOptions, PageMargins } from '../core/types.js';
import { DEFAULT_CONFIG } from './defaults.js';
import { Md2pdfError } from '../core/errors.js';
import { validateConfig } from './schema.js';

const CONFIG_FILENAME = '.md2pdf.yaml';

/**
 * Discover the config file to load.
 * Priority: explicit path → cwd → home directory.
 * Returns null if no config file is found.
 */
export async function discoverConfigFile(explicitPath?: string): Promise<string | null> {
  if (explicitPath) {
    const resolved = resolve(explicitPath);
    try {
      await access(resolved);
      return resolved;
    } catch {
      throw new Md2pdfError('CONFIG_NOT_FOUND', `Config file not found: ${explicitPath}`);
    }
  }

  // Check current working directory
  const cwdConfig = join(process.cwd(), CONFIG_FILENAME);
  try {
    await access(cwdConfig);
    return cwdConfig;
  } catch {
    // Not found in cwd, try home
  }

  // Check home directory
  const homeConfig = join(homedir(), CONFIG_FILENAME);
  try {
    await access(homeConfig);
    return homeConfig;
  } catch {
    return null;
  }
}

/**
 * Discover project and global config files separately.
 * Returns { project, global } paths (either may be null).
 */
export async function discoverConfigFiles(): Promise<{ project: string | null; global: string | null }> {
  let project: string | null = null;
  let global: string | null = null;

  const cwdConfig = join(process.cwd(), CONFIG_FILENAME);
  try {
    await access(cwdConfig);
    project = cwdConfig;
  } catch {
    // no project config
  }

  const homeConfig = join(homedir(), CONFIG_FILENAME);
  try {
    await access(homeConfig);
    // Only use global if it's not the same as project config
    if (homeConfig !== cwdConfig || !project) {
      global = homeConfig;
    }
  } catch {
    // no global config
  }

  return { project, global };
}

/**
 * Load and validate a config file.
 * Returns parsed config options.
 */
export async function loadConfigFile(filePath: string): Promise<Partial<ConvertOptions>> {
  const content = await readFile(filePath, 'utf-8');
  const doc = parseDocument(content);

  if (doc.errors.length > 0) {
    const firstErr = doc.errors[0];
    throw new Md2pdfError('CONFIG_PARSE_ERROR', `YAML parse error in ${filePath}: ${firstErr.message}`);
  }

  const raw: unknown = doc.toJS();

  if (raw === null || raw === undefined) {
    return {};
  }

  const { valid, errors } = validateConfig(raw);
  if (!valid) {
    const messages = errors.map((e) => `  - ${e.key}: ${e.message}`).join('\n');
    throw new Md2pdfError('CONFIG_INVALID', `Invalid config in ${filePath}:
${messages}`);
  }

  return raw as Partial<ConvertOptions>;
}

/**
 * Deep-merge multiple partial configs. Last value wins.
 * Special handling for margins (deep merge).
 */
export function mergeConfig(...configs: Array<Partial<ConvertOptions>>): ConvertOptions {
  const result: ConvertOptions = {
    ...DEFAULT_CONFIG,
    margins: { ...DEFAULT_CONFIG.margins },
  };

  for (const config of configs) {
    for (const [key, value] of Object.entries(config)) {
      if (value === undefined) continue;

      if (key === 'margins' && typeof value === 'object' && value !== null) {
        result.margins = {
          ...(result.margins as PageMargins),
          ...(value as Partial<PageMargins>),
        };
      } else {
        (result as Record<string, unknown>)[key] = value;
      }
    }
  }

  return result;
}

/**
 * Resolve the final config by discovering, loading, and merging configs.
 * Merge order: defaults → global → project → CLI
 */
export async function resolveConfig(cliOptions: Partial<ConvertOptions>): Promise<ConvertOptions> {
  // If explicit --config, load only that file
  if (cliOptions.config) {
    const configPath = await discoverConfigFile(cliOptions.config);
    if (configPath) {
      const fileConfig = await loadConfigFile(configPath);
      return mergeConfig(fileConfig, cliOptions);
    }
    return mergeConfig(cliOptions);
  }

  // Discover global and project configs
  const { project, global } = await discoverConfigFiles();

  const layers: Array<Partial<ConvertOptions>> = [];

  if (global) {
    layers.push(await loadConfigFile(global));
  }

  if (project) {
    layers.push(await loadConfigFile(project));
  }

  layers.push(cliOptions);

  return mergeConfig(...layers);
}
