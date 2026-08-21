import { AnalysisContext, AnalysisResult, DependencyNode, Finding, Analyzer, FindingType, ComplexityResult, ComplexityFileResult } from '../models/types.js';
import { FileSystemScanner } from '../scanner/index.js';
import { TypeScriptParser } from '../parser/index.js';
import { TypeScriptResolver } from '../resolver/index.js';
import { SimpleDependencyGraphBuilder } from '../graph/index.js';
import { isTestEntry, isConfigEntry, isCommonEntryPoint } from '../utils/entry-detector.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

export interface AnalysisPipeline {
  run(context: AnalysisContext, analyzers: Analyzer[]): Promise<AnalysisResult>;
}

import { GitAnalyzer } from '../git/index.js';

export class DefaultAnalysisPipeline implements AnalysisPipeline {
  async run(context: AnalysisContext, analyzers: Analyzer[]): Promise<AnalysisResult> {
    const startMs = Date.now();
    const scanner = new FileSystemScanner();
    const parser = new TypeScriptParser();
    const resolver = new TypeScriptResolver();
    const graphBuilder = new SimpleDependencyGraphBuilder();

    // 1. Scan
    const sourceFiles = await scanner.scan({
      rootDir: context.rootDir,
      exclude: context.config.exclude,
      include: context.config.include,
    });
    
    // Read package.json for dependency analysis and export detection
    let packageJson: Record<string, unknown> = {};
    try {
      const pkgPath = path.join(context.rootDir, 'package.json');
      const fs = await import('fs/promises');
      const content = await fs.readFile(pkgPath, 'utf8');
      packageJson = JSON.parse(content);
    } catch {
      // Ignore if no package.json
    }

    // Read tsconfig.json for environment tracking
    let tsconfigJson: Record<string, unknown> = {};
    try {
      const tsPath = path.join(context.rootDir, 'tsconfig.json');
      const fs = await import('fs/promises');
      const content = await fs.readFile(tsPath, 'utf8');
      // Very basic loose JSON parsing to handle trailing commas/comments gracefully if possible, or just parse
      // We will just do a basic strip comments regex then JSON parse
      const stripped = content.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '');
      tsconfigJson = JSON.parse(stripped);
    } catch {
      // Ignore
    }

    const isPackageExport = (relativePath: string) => {
      const normalized = relativePath.replace(/\\/g, '/');
      const anyPkg = packageJson as Record<string, unknown>;
      
      const checkPath = (p: unknown) => {
        if (typeof p === 'string' && normalized === p.replace(/^\.\//, '')) return true;
        return false;
      };

      if (checkPath(anyPkg.main)) return true;
      if (checkPath(anyPkg.module)) return true;
      if (checkPath(anyPkg.browser)) return true;
      
      if (anyPkg.bin) {
        if (checkPath(anyPkg.bin)) return true;
        if (typeof anyPkg.bin === 'object' && anyPkg.bin !== null) {
          for (const key in anyPkg.bin as Record<string, string>) {
            if (checkPath((anyPkg.bin as Record<string, string>)[key])) return true;
          }
        }
      }
      
      if (anyPkg.exports) {
        // Very basic `exports` field resolution
        if (checkPath(anyPkg.exports)) return true;
        if (typeof anyPkg.exports === 'object' && anyPkg.exports !== null) {
          const expObj = anyPkg.exports as Record<string, unknown>;
          for (const key in expObj) {
            const val = expObj[key];
            if (checkPath(val)) return true;
            if (typeof val === 'object' && val !== null) {
               const valRecord = val as Record<string, unknown>;
               if (checkPath(valRecord.default)) return true;
               if (checkPath(valRecord.import)) return true;
               if (checkPath(valRecord.require)) return true;
            }
          }
        }
      }
      
      return false;
    };

    // 2. Parse and Resolve
    let filesParsed = 0;
    let importsFound = 0;
    let exportsFound = 0;
    const complexityFiles: ComplexityFileResult[] = [];

    for (const file of sourceFiles) {
      // Parse
      const parsed = await parser.parse(file, await fs.readFile(file.absolutePath, 'utf8'), {
        computeComplexity: context.config.computeComplexity
      });
      filesParsed++;
      importsFound += parsed.imports.length;
      exportsFound += parsed.exports.length;

      if (parsed.complexity) {
        complexityFiles.push(parsed.complexity);
      }
      
      const compilerOpts = (tsconfigJson.compilerOptions || {}) as { baseUrl?: string, paths?: Record<string, string[]> };
      
      // Resolve
      const resolvedImports = [];
      for (const imp of parsed.imports) {
        const resolvedPath = await resolver.resolve(imp.source, file.absolutePath, {
          rootDir: context.rootDir,
          baseUrl: compilerOpts.baseUrl,
          paths: compilerOpts.paths,
        });
        
        // Track whether this is internal or external
        let isExternal = false;
        if (!imp.source.startsWith('.') && !imp.source.startsWith('/') && !imp.source.startsWith('C:\\')) {
           isExternal = true; // Very basic check for external module imports (e.g. 'fs', 'react')
        }
        
        if (resolvedPath) {
          // resolved
        } else if (!isExternal) {
          // unresolved internal
        }

        resolvedImports.push({
          moduleSpecifier: imp.source,
          resolvedPath: resolvedPath || undefined,
          symbols: imp.importedNames,
          isTypeOnly: imp.isTypeOnly || false,
          isDynamic: imp.kind === 'dynamic',
          isRequire: imp.kind === 'require',
          isExternal
        });
      }

      const isBarrel = parsed.declarations.length === 0 && parsed.exports.length > 0;

      const node: DependencyNode = {
        filePath: file.absolutePath,
        imports: resolvedImports,
        exports: parsed.exports.map(exp => ({
          name: exp.name,
          isDefault: exp.isDefault,
          isTypeOnly: false,
        })),
        isEntryPoint: isCommonEntryPoint(file.relativePath),
        isTestEntry: isTestEntry(file.relativePath),
        isConfigEntry: isConfigEntry(file.relativePath),
        isPackageExport: isPackageExport(file.relativePath),
        isBarrel,
      };

      // 3. Build Graph
      graphBuilder.addNode(node);
    }

    const graph = graphBuilder.build();

    // 4. Run Analyzers & Confidence
    const allFindings: Finding[] = [];
    const confidenceEngine = new (await import('../confidence/index.js')).ConfidenceEngine();
    confidenceEngine.registerHeuristic(new (await import('../confidence/index.js')).DynamicImportHeuristic());

    for (const analyzer of analyzers) {
      // In a real app we might respect config settings here to skip analyzers
      const augmentedContext = {
        ...context,
        packageJson,
        tsconfigJson,
      };
      const findings = await analyzer.analyze(augmentedContext, graph);
      for (const finding of findings) {
        allFindings.push(confidenceEngine.evaluate(finding, graph));
      }
    }

    // 5. Build Result
    const durationMs = Date.now() - startMs;
    
    const findingsByType: Record<FindingType, number> = {
      'unused-file': 0,
      'unused-export': 0,
      'circular-dependency': 0,
      'unused-dependency': 0,
      'unresolved-import': 0,
    };
    
    for (const finding of allFindings) {
      if (findingsByType[finding.type] !== undefined) {
        findingsByType[finding.type]++;
      }
    }

    let internalResolved = 0;
    let internalUnresolved = 0;
    let externalImports = 0;
    for (const node of graph.nodes.values()) {
      for (const imp of node.imports) {
        if (imp.isExternal) {
          externalImports++;
        } else if (imp.resolvedPath) {
          internalResolved++;
        } else {
          internalUnresolved++;
        }
      }
    }

    let overallConfidence: 'HIGH' | 'MEDIUM' | 'LOW' = 'HIGH';
    if (internalUnresolved > 0) {
      const missingRatio = internalUnresolved / (internalResolved + internalUnresolved);
      overallConfidence = missingRatio > 0.1 ? 'LOW' : 'MEDIUM';
    }

    let complexityResult: ComplexityResult | undefined = undefined;
    if (context.config.computeComplexity && complexityFiles.length > 0) {
      let totalFunctions = 0;
      let totalClasses = 0;
      let totalLines = 0;
      let maxFunctionComplexity = 0;
      let sumComplexity = 0;

      for (const cf of complexityFiles) {
        totalClasses += cf.classes;
        totalLines += cf.logicalLines;
        totalFunctions += cf.functions.length;

        for (const fn of cf.functions) {
          sumComplexity += fn.complexity;
          if (fn.complexity > maxFunctionComplexity) {
            maxFunctionComplexity = fn.complexity;
          }
        }
      }

      complexityResult = {
        files: complexityFiles,
        summary: {
          totalFunctions,
          totalClasses,
          totalLines,
          averageFunctionComplexity: totalFunctions > 0 ? sumComplexity / totalFunctions : 0,
          maxFunctionComplexity
        }
      };
    }

    let gitResult = undefined;
    try {
      gitResult = new GitAnalyzer().analyze(context.rootDir);
    } catch {
      // Ignore git analysis errors
    }

    let packageVersion = '0.0.0';
    try {
      const currentDir = path.dirname(fileURLToPath(import.meta.url));
      const packageJsonPath = path.join(currentDir, '..', '..', '..', 'package.json');
      const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf8'));
      if (packageJson.version) {
        packageVersion = packageJson.version;
      }
    } catch {
      // fallback to 0.0.0
    }

    return {
      summary: {
        version: packageVersion,
        repository: {
          filesScanned: sourceFiles.length,
          filesParsed,
        },
        imports: {
          total: importsFound,
          internalResolved,
          internalUnresolved,
          external: externalImports,
        },
        exports: exportsFound,
        graph: {
          nodes: graph.nodes.size,
          edges: internalResolved + internalUnresolved,
          cycles: findingsByType['circular-dependency'],
        },
        analysisHealth: {
          confidence: overallConfidence,
        },
        durationMs,
        findingsByType,
      },
      findings: allFindings,
      complexity: complexityResult,
      git: gitResult,
    };
  }
}
