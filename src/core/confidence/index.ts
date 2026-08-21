import { Confidence, DependencyGraph, Finding } from '../models/types.js';

export interface ConfidenceHeuristic {
  name: string;
  evaluate(finding: Finding, graph: DependencyGraph): Confidence;
}

export class ConfidenceEngine {
  private heuristics: ConfidenceHeuristic[] = [];

  registerHeuristic(heuristic: ConfidenceHeuristic) {
    this.heuristics.push(heuristic);
  }

  evaluate(finding: Finding, graph: DependencyGraph): Finding {
    let currentScore = finding.confidence.score;
    const reasons = [...finding.confidence.reasons || []];

    for (const heuristic of this.heuristics) {
      const adjustment = heuristic.evaluate(finding, graph);
      // We apply a simple weighted adjustment. If a heuristic returns < 100, we lower the score.
      if (adjustment.score < 100) {
        currentScore = Math.min(100, Math.max(0, currentScore - (100 - adjustment.score)));
        reasons.push(...adjustment.reasons);
      }
    }

    let level: 'HIGH' | 'MEDIUM' | 'LOW' = 'HIGH';
    if (currentScore < 50) level = 'LOW';
    else if (currentScore < 80) level = 'MEDIUM';

    return {
      ...finding,
      confidence: {
        level,
        score: currentScore,
        reasons,
      },
    };
  }
}

export class DynamicImportHeuristic implements ConfidenceHeuristic {
  name = 'DynamicImportHeuristic';

  evaluate(finding: Finding, graph: DependencyGraph): Confidence {
    let hasDynamicImports = false;
    for (const node of graph.nodes.values()) {
      if (node.imports.some(imp => imp.moduleSpecifier.includes('import('))) {
        hasDynamicImports = true;
        break;
      }
    }

    if (hasDynamicImports && (finding.type === 'unused-file' || finding.type === 'unused-export')) {
      return {
        level: 'MEDIUM',
        score: 70, // Decrease confidence
        reasons: ['Graph contains dynamic imports which may obscure usage at runtime'],
      };
    }

    return {
      level: 'HIGH',
      score: 100,
      reasons: [],
    };
  }
}
