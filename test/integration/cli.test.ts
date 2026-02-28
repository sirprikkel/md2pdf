import { describe, it, expect, afterAll } from 'vitest';
import { execFile } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, unlinkSync, existsSync } from 'node:fs';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const binPath = resolve(__dirname, '../../bin/md2pdf.js');
const fixturePath = resolve(__dirname, '../fixtures/cli-test.md');
const fixtureOutputPath = resolve(__dirname, '../fixtures/cli-test.pdf');
const tmpOutput = '/tmp/md2pdf-cli-test-output.pdf';

const cleanupPaths: string[] = [fixtureOutputPath, tmpOutput];

afterAll(() => {
  for (const p of cleanupPaths) {
    try { unlinkSync(p); } catch { /* ignore */ }
  }
});

describe('CLI integration', () => {
  it('converts a single file to PDF', async () => {
    await execFileAsync('node', [binPath, fixturePath]);
    expect(existsSync(fixtureOutputPath)).toBe(true);
    const buf = readFileSync(fixtureOutputPath);
    expect(buf.subarray(0, 5).toString()).toBe('%PDF-');
  }, 30000);

  it('converts with -o flag', async () => {
    await execFileAsync('node', [binPath, fixturePath, '-o', tmpOutput]);
    expect(existsSync(tmpOutput)).toBe(true);
    const buf = readFileSync(tmpOutput);
    expect(buf.subarray(0, 5).toString()).toBe('%PDF-');
  }, 30000);

  it('errors on non-existent file', async () => {
    try {
      await execFileAsync('node', [binPath, 'nonexistent.md']);
      expect.unreachable('should have thrown');
    } catch (err: any) {
      expect(err.stderr).toContain('Input file not found');
      expect(err.code).not.toBe(0);
    }
  }, 10000);

  it('shows help with --help', async () => {
    const { stdout } = await execFileAsync('node', [binPath, '--help']);
    expect(stdout).toContain('md2pdf');
    expect(stdout).toContain('Convert Markdown');
  }, 10000);

  it('shows version with --version', async () => {
    const { stdout } = await execFileAsync('node', [binPath, '--version']);
    expect(stdout.trim()).toMatch(/^\d+\.\d+\.\d+/);
  }, 10000);
});
