export { DEFAULT_CONFIG, DEFAULT_MARGINS, VALID_PAGE_SIZES } from './defaults.js';
export { validateConfig, type ConfigError } from './schema.js';
export {
  discoverConfigFile,
  discoverConfigFiles,
  loadConfigFile,
  mergeConfig,
  resolveConfig,
} from './config.js';
