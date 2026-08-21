import ts from 'typescript';
import path from 'path';

export interface ResolverOptions {
  rootDir: string;
  baseUrl?: string;
  paths?: Record<string, string[]>;
}

export interface Resolver {
  resolve(
    moduleSpecifier: string,
    containingFile: string,
    options: ResolverOptions
  ): Promise<string | null>;
}

export class TypeScriptResolver implements Resolver {
  private compilerOptionsCache: ts.CompilerOptions | null = null;
  private host: ts.ModuleResolutionHost;

  constructor() {
    this.host = {
      fileExists: ts.sys.fileExists,
      readFile: ts.sys.readFile,
    };
  }

  async resolve(
    moduleSpecifier: string,
    containingFile: string,
    options: ResolverOptions
  ): Promise<string | null> {
    if (!this.compilerOptionsCache) {
      this.compilerOptionsCache = {
        baseUrl: options.baseUrl ? path.resolve(options.rootDir, options.baseUrl) : undefined,
        paths: options.paths,
        moduleResolution: ts.ModuleResolutionKind.NodeJs,
      };
    }

    const resolved = ts.resolveModuleName(
      moduleSpecifier,
      containingFile,
      this.compilerOptionsCache,
      this.host
    );

    if (resolved.resolvedModule) {
      const isExternal = resolved.resolvedModule.isExternalLibraryImport;
      if (isExternal) {
        // Return null for external modules (e.g. standard library or node_modules)
        // We only care about tracking internal graph
        return null;
      }
      return path.resolve(resolved.resolvedModule.resolvedFileName);
    }

    return null;
  }
}
