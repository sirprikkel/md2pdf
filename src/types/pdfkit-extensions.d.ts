/**
 * Extended PDFKit type declarations for internal APIs used by md2pdf.
 * These augment @types/pdfkit with methods/properties that exist at runtime
 * but are not in the published type definitions.
 */

declare namespace PDFKit {
  interface PDFImage {
    width: number;
    height: number;
  }

  interface PDFDocument {
    /** Add a named destination for internal linking (e.g., TOC) */
    addNamedDestination(name: string): void;

    /** Get the range of buffered pages when bufferPages is true */
    bufferedPageRange(): { start: number; count: number };

    /** Internal page buffer array — used for page reordering */
    _pageBuffer: number[];

    /** Open an image from path or buffer for dimension inspection before rendering */
    openImage(src: string | Buffer): PDFKit.PDFImage;
  }
}
