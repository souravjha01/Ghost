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
});
