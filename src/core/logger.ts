/** Log level for the Logger */
export type LogLevel = 'error' | 'warn' | 'debug' | 'verbose';

/** Source context for warning/error messages */
export interface SourceContext {
  file?: string;
  line?: number;
}

/** Logger that outputs to stderr and collects warnings */
export class Logger {
  private verboseEnabled: boolean;
  private quietMode: boolean;
  private _warnings: string[] = [];

  constructor(options?: { verbose?: boolean; quiet?: boolean }) {
    this.verboseEnabled = options?.verbose ?? false;
    this.quietMode = options?.quiet ?? false;
  }

  /** All collected warnings */
  get warnings(): readonly string[] {
    return this._warnings;
  }

  /** Number of warnings collected */
  get warningCount(): number {
    return this._warnings.length;
  }

  /** Format a context prefix like [file:line] */
  private formatContext(context?: SourceContext): string {
    if (!context?.file && !context?.line) return '';
    const parts: string[] = [];
    if (context.file) parts.push(context.file);
    if (context.line != null) parts.push(String(context.line));
    return `[${parts.join(':')}] `;
  }

  /** Log an error message (always shown) */
  error(message: string, context?: SourceContext): void {
    const prefix = this.formatContext(context);
    process.stderr.write(`[error] ${prefix}${message}\n`);
  }

  /** Log a warning message and collect it */
  warn(message: string, context?: SourceContext): void {
    const prefix = this.formatContext(context);
    const formatted = `${prefix}${message}`;
    this._warnings.push(formatted);
    if (!this.quietMode) {
      process.stderr.write(`[warn] ${formatted}\n`);
    }
  }

  /** Log a debug message (only in verbose mode) */
  debug(message: string): void {
    if (this.verboseEnabled) {
      process.stderr.write(`[debug] ${message}\n`);
    }
  }

  /** Log a verbose message (only in verbose mode) */
  verbose(message: string): void {
    if (this.verboseEnabled) {
      process.stderr.write(`[verbose] ${message}\n`);
    }
  }
}

/**
 * Shared module-level logger instance.
 * Use `configureSharedLogger()` to update its settings.
 */
let _sharedLogger = new Logger();

/**
 * Proxy logger that always delegates to the current shared instance.
 * This ensures that modules capturing `getSharedLogger()` at import time
 * will always use the latest configured logger.
 */
const _sharedLoggerProxy: Logger = new Proxy({} as Logger, {
  get(_target, prop: string | symbol) {
    const current = _sharedLogger;
    const value = (current as unknown as Record<string | symbol, unknown>)[prop];
    if (typeof value === 'function') {
      return value.bind(current);
    }
    return value;
  },
});

/** Get the shared logger instance (returns a proxy that always delegates to the current configured instance) */
export function getSharedLogger(): Logger {
  return _sharedLoggerProxy;
}

/** Replace the shared logger with a new configured instance */
export function configureSharedLogger(options: { verbose?: boolean; quiet?: boolean }): void {
  _sharedLogger = new Logger(options);
}
