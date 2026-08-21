import path from 'path';
import { Analyzer, AnalysisContext, DependencyGraph, Finding } from '../models/types.js';

export class CircularDependencyAnalyzer implements Analyzer {
  name = 'CircularDependencyAnalyzer';

  async analyze(context: AnalysisContext, graph: DependencyGraph): Promise<Finding[]> {
    const findings: Finding[] = [];
    let index = 0;
    const indices = new Map<string, number>();
    const lowlinks = new Map<string, number>();
    const stack: string[] = [];
    const onStack = new Set<string>();
    const sccs: string[][] = [];

    const strongconnect = (v: string) => {
      indices.set(v, index);
      lowlinks.set(v, index);
      index++;
      stack.push(v);
      onStack.add(v);

      const neighbors = graph.getNeighbors(v);
      for (const w of neighbors) {
        if (!indices.has(w)) {
          strongconnect(w);
          lowlinks.set(v, Math.min(lowlinks.get(v)!, lowlinks.get(w)!));
        } else if (onStack.has(w)) {
          lowlinks.set(v, Math.min(lowlinks.get(v)!, indices.get(w)!));
        }
      }

      if (lowlinks.get(v) === indices.get(v)) {
        const scc: string[] = [];
        let w: string;
        do {
          w = stack.pop()!;
          onStack.delete(w);
          scc.push(w);
        } while (w !== v);
        sccs.push(scc);
      }
    };

    for (const v of graph.nodes.keys()) {
      if (!indices.has(v)) {
        strongconnect(v);
      }
    }

    // Process SCCs to generate findings
    for (const scc of sccs) {
      if (scc.length > 1 || (scc.length === 1 && graph.getNeighbors(scc[0]).includes(scc[0]))) {
        // Find a representative cycle path within this SCC
        // For MVP, we can just list the members of the SCC as the cycle
        scc.sort(); // Sort to make it deterministic
        const cycleId = scc.map(p => path.relative(context.rootDir, p).replace(/\\/g, '/')).join('->');
        
        findings.push({
          id: 'GF003',
          type: 'circular-dependency',
          file: scc[0], // Attribute to the first file deterministically
          message: `Circular dependency (Strongly Connected Component) detected with ${scc.length} members:\n  ${scc.map(p => path.relative(context.rootDir, p)).join('\n  <-> ')}`,
          severity: 'WARNING',
          confidence: {
            level: 'HIGH',
            score: 100,
            reasons: [
              `Found strongly connected component of size ${scc.length}`,
              'Files form a static import cycle',
            ],
          },
          metadata: {
            cycleId,
            cycleFiles: scc,
            cycleLength: scc.length
          },
        });
      }
    }

    // Sort findings deterministically by ID
    findings.sort((a, b) => a.id.localeCompare(b.id));

    return findings;
  }
}
