import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { runCLI } from '../src/cli/index.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

describe('Ghost CLI', () => {
  let originalArgv: string[];
  let consoleLogMock: any;
  let processExitMock: any;

  beforeEach(() => {
    originalArgv = process.argv;
    consoleLogMock = vi.spyOn(console, 'log').mockImplementation(() => {});
    processExitMock = vi.spyOn(process, 'exit').mockImplementation((() => {}) as any);
  });

  afterEach(() => {
    process.argv = originalArgv;
    vi.restoreAllMocks();
  });

  it('should print the correct version from package.json', async () => {
    process.argv = ['node', 'ghost', '--version'];
    
    await runCLI();

    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const packageJsonPath = path.resolve(__dirname, '..', 'package.json');
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    expect(consoleLogMock).toHaveBeenCalledWith(`Ghost v${packageJson.version}`);
  });

  it('should print the correct version from package.json in JSON output', async () => {
    process.argv = ['node', 'ghost', '--json'];
    
    // We mock the executePipeline internally or we actually let it run on the current dir.
    // However, if we let it run, we don't know the exact finding output because it depends on CWD.
    // We can just inspect the JSON output parsed from console.log.
    // wait, runCLI uses `DefaultAnalysisPipeline` and runs it.
    // Let's just mock console.log and parse it.
    await runCLI();

    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const packageJsonPath = path.resolve(__dirname, '..', 'package.json');
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

    // Find the log call that contains valid JSON
    let jsonOutput = null;
    for (const call of consoleLogMock.mock.calls) {
      if (call[0] && typeof call[0] === 'string' && call[0].includes('"version":')) {
        try {
          jsonOutput = JSON.parse(call[0]);
          break;
        } catch {}
      }
    }

    expect(jsonOutput).toBeTruthy();
    expect(jsonOutput.version).toBe(packageJson.version);
  });
});
