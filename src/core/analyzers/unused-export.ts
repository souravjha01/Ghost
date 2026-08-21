import path from 'path';
import { Analyzer, AnalysisContext, DependencyGraph, Finding } from '../models/types.js';

export class UnusedExportAnalyzer implements Analyzer {
  name = 'UnusedExportAnalyzer';

  async analyze(context: AnalysisContext, graph: DependencyGraph): Promise<Finding[]> {
    const findings: Finding[] = [];
    
    // Map each file to the set of exports it uses from other files
    const usedExports = new Map<string, Set<string>>();

    for (const [, node] of graph.nodes.entries()) {
      for (const imp of node.imports) {
        if (imp.resolvedPath) {
          if (!usedExports.has(imp.resolvedPath)) {
            usedExports.set(imp.resolvedPath, new Set());
          }
          const exportsUsedInThisFile = usedExports.get(imp.resolvedPath)!;
          for (const sym of imp.symbols) {
            exportsUsedInThisFile.add(sym);
          }
        }
      }
    }

    for (const [nodePath, node] of graph.nodes.entries()) {
      const usedFromThisFile = usedExports.get(nodePath) || new Set<string>();
      
      for (const exp of node.exports) {
        if (exp.name === '*') continue;

        // If it's used directly, or a namespace import (*) is used, or it's a default export and 'default' is used
        const isUsed = usedFromThisFile.has(exp.name) || 
                       usedFromThisFile.has('*') || 
                       (exp.isDefault && usedFromThisFile.has('default'));
                       
        if (!isUsed) {
          
          let confidenceLevel: 'HIGH' | 'MEDIUM' | 'LOW' = 'HIGH';
          let score = 95;
          const reasons = [`Export '${exp.name}' is not statically imported by any internal file`];

          if (node.isConfigEntry) {
            // Config files are usually consumed externally
            continue; // Suppress entirely to avoid annoying false positives
          }

          if (node.isPackageExport) {
            confidenceLevel = 'LOW';
            score = 20;
            reasons.push('File is a public package export; symbol may be consumed externally');
          } else if (node.isEntryPoint || node.isBarrel) {
            confidenceLevel = 'LOW';
            score = 30;
            reasons.push('File is a recognized entry point or barrel file');
          } else if (node.isTestEntry) {
            // Test entries are executed by test runners (e.g., Jest, Vitest)
            // Any exported symbols are typically test helpers or test suites 
            // consumed dynamically. We shouldn't flag them as unused.
            continue; 
          } else if (exp.isDefault) {
            confidenceLevel = 'MEDIUM';
            score = 75;
            reasons.push('Default exports might be consumed by framework conventions');
          }

          findings.push({
            id: 'GF002',
            type: 'unused-export',
            file: nodePath,
            symbol: exp.name,
            message: `Potentially unused export '${exp.name}' in ${path.relative(context.rootDir, nodePath)}`,
            severity: 'INFO',
            confidence: {
              level: confidenceLevel,
              score,
              reasons,
            },
          });
        }
      }
    }

    return findings;
  }
}
