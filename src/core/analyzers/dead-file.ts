import path from 'path';
import { Analyzer, AnalysisContext, DependencyGraph, Finding } from '../models/types.js';

export class DeadFileAnalyzer implements Analyzer {
  name = 'DeadFileAnalyzer';

  async analyze(context: AnalysisContext, graph: DependencyGraph): Promise<Finding[]> {
    const findings: Finding[] = [];
    
    // Find incoming edges
    const incomingEdges = new Map<string, number>();
    for (const [nodePath, node] of graph.nodes.entries()) {
      if (!incomingEdges.has(nodePath)) {
        incomingEdges.set(nodePath, 0);
      }
      for (const imp of node.imports) {
        if (imp.resolvedPath) {
          const count = incomingEdges.get(imp.resolvedPath) || 0;
          incomingEdges.set(imp.resolvedPath, count + 1);
        }
      }
    }

    for (const [nodePath, count] of incomingEdges.entries()) {
      const node = graph.nodes.get(nodePath);
      if (!node) continue;

      if (node.isEntryPoint || node.isTestEntry || node.isConfigEntry || node.isPackageExport || node.isBarrel) {
        continue;
      }

      if (count === 0) {
        findings.push({
          id: 'GF001',
          type: 'unused-file',
          file: nodePath,
          message: `Potential dead file: ${path.relative(context.rootDir, nodePath)}`,
          severity: 'INFO',
          confidence: {
            level: 'MEDIUM', // Default to medium, confidence engine can adjust
            score: 75,
            reasons: [
              'No incoming static imports detected',
              'Not a recognized entry point',
              'Not a recognized configuration file',
              'Not a recognized test file',
              'Not referenced by package.json exports',
            ],
          },
        });
      }
    }

    return findings;
  }
}
