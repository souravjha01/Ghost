import { Analyzer, AnalysisContext, DependencyGraph, Finding } from '../models/types.js';

export class UnresolvedImportAnalyzer implements Analyzer {
  name = 'UnresolvedImportAnalyzer';

  async analyze(context: AnalysisContext, graph: DependencyGraph): Promise<Finding[]> {
    const findings: Finding[] = [];

    for (const [nodePath, node] of graph.nodes.entries()) {
      for (const imp of node.imports) {
        if (!imp.isExternal && !imp.resolvedPath) {
          findings.push({
            id: 'GF005',
            type: 'unresolved-import',
            file: nodePath,
            symbol: imp.moduleSpecifier,
            message: `Unresolved internal import: '${imp.moduleSpecifier}'`,
            severity: 'WARNING',
            confidence: {
              level: 'HIGH',
              score: 100,
              reasons: [
                'Import specifier does not resolve to an existing file in the repository',
              ],
            },
          });
        }
      }
    }

    return findings;
  }
}
