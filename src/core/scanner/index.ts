import fs from 'fs/promises';
import path from 'path';
import { SourceFile } from '../models/types.js';
import { ScannerError } from '../errors/index.js';

export interface ScannerOptions {
  rootDir: string;
  exclude?: string[];
  include?: string[];
}

export interface Scanner {
  scan(options: ScannerOptions): Promise<SourceFile[]>;
}

export class FileSystemScanner implements Scanner {
  private defaultExcludes = [
    'node_modules',
    '.git',
    'dist',
    'build',
    'coverage',
    '.next',
    '.nuxt',
    '.cache',
    '.turbo',
    '.vite',
    'out',
    'target',
    'vendor',
  ];

  private supportedExtensions = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'];

  async scan(options: ScannerOptions): Promise<SourceFile[]> {
    try {
      const rootDir = path.resolve(options.rootDir);
      const stat = await fs.stat(rootDir);
      
      if (!stat.isDirectory()) {
        throw new ScannerError('Target is not a directory', rootDir);
      }

      const files: SourceFile[] = [];
      const excludes = [...this.defaultExcludes, ...(options.exclude || [])];
      
      // Look for .gitignore and .ghostignore at root
      const ignoreFiles = ['.gitignore', '.ghostignore'];
      for (const ignoreFile of ignoreFiles) {
        try {
          const ignorePath = path.join(rootDir, ignoreFile);
          const ignoreContent = await fs.readFile(ignorePath, 'utf8');
          const lines = ignoreContent.split('\n');
          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed && !trimmed.startsWith('#')) {
              // Basic parsing: remove trailing slash and normalize to match entry names or relative prefixes
              excludes.push(trimmed.replace(/\/$/, ''));
            }
          }
        } catch {
          // ignore files are optional
        }
      }

      await this.traverse(rootDir, rootDir, files, excludes);
      
      // Deterministic sort
      return files.sort((a, b) => a.absolutePath.localeCompare(b.absolutePath));
    } catch (error: unknown) {
      if (error instanceof ScannerError) {
        throw error;
      }
      throw new ScannerError(
        error instanceof Error ? error.message : 'Unknown scanner error',
        options.rootDir
      );
    }
  }

  private async traverse(
    currentDir: string,
    rootDir: string,
    files: SourceFile[],
    excludes: string[]
  ): Promise<void> {
    const entries = await fs.readdir(currentDir, { withFileTypes: true });

    // Stop traversal if we find a nested package.json (treat as separate project)
    if (currentDir !== rootDir) {
      const hasPackageJson = entries.some(e => e.isFile() && e.name === 'package.json');
      if (hasPackageJson) {
        return;
      }
    }

    for (const entry of entries) {
      const absolutePath = path.join(currentDir, entry.name);
      const relativePath = path.relative(rootDir, absolutePath).replace(/\\/g, '/');

      // Check against excludes (allow exact name match or prefix match for directories)
      if (
        excludes.includes(entry.name) || 
        excludes.some(ex => relativePath === ex || relativePath.startsWith(ex + '/'))
      ) {
        continue;
      }

      if (entry.isDirectory()) {
        await this.traverse(absolutePath, rootDir, files, excludes);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name);
        if (this.supportedExtensions.includes(ext)) {
          const relativePath = path.relative(rootDir, absolutePath);
          const stat = await fs.stat(absolutePath);
          
          files.push({
            absolutePath,
            relativePath,
            extension: ext,
            size: stat.size,
          });
        }
      }
    }
  }
}
