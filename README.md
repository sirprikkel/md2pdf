# md2pdf

> Convert Markdown files to beautifully formatted PDFs from the command line.

<!-- badges -->
[![npm version](https://img.shields.io/npm/v/md2pdf)](https://www.npmjs.com/package/md2pdf)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Features

- **Markdown → PDF** — Full GFM (GitHub Flavored Markdown) support via remark
- **Syntax highlighting** — Code blocks with Shiki (VS Code-quality highlighting)
- **Table of contents** — Auto-generated with `--toc`
- **Frontmatter** — YAML frontmatter support for document metadata
- **Custom themes** — CSS theme files for full styling control
- **Page layout** — Configurable page size, margins, headers, footers
- **Header logos** — Add a logo image to document headers
- **Images** — Local and remote image embedding with timeout control
- **Line numbers** — Optional line numbers in code blocks
- **Glob patterns** — Process multiple files with glob expansion
- **Stdin/stdout** — Pipe-friendly for scripting workflows
- **Config files** — YAML configuration with CLI override support
- **Strict mode** — Treat warnings as errors for CI pipelines
- **Programmatic API** — Use `convert()` directly from Node.js

## Installation

```bash
npm install md2pdf
```

Or run directly with npx:

```bash
npx md2pdf README.md
```

**Requires Node.js >= 18.0.0**

## Quick Start

```bash
# Convert a single file
md2pdf README.md

# Convert to a specific output file
md2pdf doc.md -o doc.pdf

# Convert multiple files
md2pdf docs/*.md -o output/

# With table of contents
md2pdf report.md --toc -o report.pdf
```

## CLI Reference

```
Usage: md2pdf [options] [files...]

Convert Markdown files to PDF

Arguments:
  files                    Markdown files or - for stdin

Options:
  -V, --version            Output the version number
  -o, --output <path>      Output file or directory
  --page-size <size>       Page size (A4, Letter, Legal, etc.)
  --toc                    Generate table of contents
  --no-header              Suppress header
  --no-footer              Suppress footer
  --header <text>          Header text template
  --footer <text>          Footer text template
  --header-logo <path>     Path to header logo image
  --line-numbers           Show line numbers in code blocks
  --margins <json>         Page margins as JSON (e.g. '{"top":72,"bottom":72}')
  --image-timeout <ms>     Timeout for remote image fetches (ms)
  --theme <path>           Path to CSS theme file
  --config <path>          Path to config file
  --strict                 Treat warnings as errors
  --verbose                Verbose logging
  --quiet                  Suppress warnings
  -h, --help               Display help
```

## Programmatic API

```typescript
import { convert } from 'md2pdf';

const markdown = '# Hello World\n\nThis is a **PDF**.';
const pdfBuffer = await convert(markdown, {
  pageSize: 'A4',
  toc: true,
});

// Write to file
import { writeFile } from 'node:fs/promises';
await writeFile('output.pdf', pdfBuffer);
```

### `convert(input, options?)`

Converts a Markdown string to a PDF buffer.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `input` | `string` | Markdown content |
| `options` | `ConvertOptions` | Optional configuration (see below) |

**Returns:** `Promise<Buffer>` — the PDF as a buffer.

### ConvertOptions

| Option | Type | Description |
|--------|------|-------------|
| `pageSize` | `string` | Page size: `A4`, `Letter`, `Legal`, etc. |
| `toc` | `boolean` | Generate table of contents |
| `lineNumbers` | `boolean` | Line numbers in code blocks |
| `header` | `string` | Header text template |
| `footer` | `string` | Footer text template |
| `noHeader` | `boolean` | Suppress header |
| `noFooter` | `boolean` | Suppress footer |
| `headerLogo` | `string` | Path to header logo image |
| `margins` | `object` | `{ top, bottom, left, right }` in points |
| `imageTimeout` | `number` | Remote image fetch timeout (ms) |
| `theme` | `string` | Path to CSS theme file |
| `config` | `string` | Path to config file |
| `strict` | `boolean` | Treat warnings as errors |
| `verbose` | `boolean` | Verbose logging |
| `quiet` | `boolean` | Suppress warnings |

## Configuration

md2pdf supports YAML config files for reusable settings. By default it looks for `md2pdf.config.yaml` or `md2pdf.config.yml` in the current directory.

```yaml
# md2pdf.config.yaml
pageSize: A4
toc: true
lineNumbers: true
theme: ./my-theme.css
header: "My Document"
margins:
  top: 72
  bottom: 72
  left: 54
  right: 54
```

### Precedence (highest to lowest)

1. CLI flags
2. Frontmatter in the Markdown file
3. Config file
4. Built-in defaults

Specify a custom config path:

```bash
md2pdf doc.md --config ./custom-config.yaml
```

## Theming

Create a CSS theme file to customize the look of your PDFs:

```bash
md2pdf doc.md --theme ./my-theme.css
```

Themes control typography, colors, spacing, and code block styling.

## Examples

### Single file

```bash
md2pdf report.md -o report.pdf
```

### Multiple files to a directory

```bash
md2pdf docs/*.md -o output/
```

### Glob patterns

```bash
md2pdf "src/**/*.md" -o pdfs/
```

### Stdin to stdout (piping)

```bash
cat README.md | md2pdf - -o readme.pdf
```

```bash
echo "# Hello" | md2pdf - > hello.pdf
```

### With config file

```bash
md2pdf doc.md --config company-style.yaml
```

### Full options

```bash
md2pdf report.md \
  --toc \
  --page-size Letter \
  --header "Quarterly Report" \
  --header-logo logo.png \
  --line-numbers \
  --theme corporate.css \
  -o report.pdf
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Make your changes
4. Run tests: `npm test`
5. Run lint: `npm run lint`
6. Commit and push
7. Open a Pull Request

### Development

```bash
npm install
npm run build
npm test
```

## License

[MIT](LICENSE)
