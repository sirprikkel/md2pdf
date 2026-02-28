/** Error context for Md2pdfError */
export interface ErrorContext {
  file?: string;
  line?: number;
}

/** Base error class for md2pdf */
export class Md2pdfError extends Error {
  public readonly code: string;
  public readonly file?: string;
  public readonly line?: number;

  constructor(code: string, message: string, context?: ErrorContext) {
    super(message);
    this.name = 'Md2pdfError';
    this.code = code;
    this.file = context?.file;
    this.line = context?.line;
  }
}
