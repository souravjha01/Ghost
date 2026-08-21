import path from 'path';
import fs from 'fs/promises';
import { Analyzer, AnalysisContext, DependencyGraph, Finding } from '../models/types.js';

export class UnusedDependencyAnalyzer implements Analyzer {
  name = 'UnusedDependencyAnalyzer';

  async analyze(context: AnalysisContext, graph: DependencyGraph): Promise<Finding[]> {
    const findings: Finding[] = [];
    
    let packageJson: Record<string, unknown>;
    const pkgPath = path.join(context.rootDir, 'package.json');
    try {
      const content = await fs.readFile(pkgPath, 'utf8');
      packageJson = JSON.parse(content);
    } catch {
      // If no package.json, we can't analyze dependencies
      return [];
    }

    const allDeps = [
      { key: 'dependencies', level: 'HIGH', baseScore: 90 },
      { key: 'devDependencies', level: 'LOW', baseScore: 40 },
      { key: 'peerDependencies', level: 'LOW', baseScore: 20 },
      { key: 'optionalDependencies', level: 'LOW', baseScore: 20 },
    ] as const;

    const usedModules = new Set<string>();

    for (const node of graph.nodes.values()) {
      for (const imp of node.imports) {
        if (!imp.resolvedPath) {
          let moduleName = imp.moduleSpecifier;
          if (moduleName.startsWith('@')) {
            const parts = moduleName.split('/');
            if (parts.length >= 2) {
              moduleName = `${parts[0]}/${parts[1]}`;
            }
          } else {
            moduleName = moduleName.split('/')[0];
          }
          usedModules.add(moduleName);
        }
      }
    }

    // Tools and configs commonly used in scripts but not imported
    const toolPatterns = [
      'eslint', 'prettier', 'vitest', 'jest', 'vite', 'webpack', 'rollup', 'typescript',
      'ts-node', 'tsx', 'tsc', 'nodemon', 'playwright', 'cypress', 'husky', 'lint-staged',
      'tsc-alias', 'npm-run-all', 'rimraf', 'cross-env', 'dotenv'
    ];

    const isCommonTool = (dep: string) => {
      for (const pattern of toolPatterns) {
        if (dep.includes(pattern)) return true;
      }
      if (dep.startsWith('@types/') && dep !== '@types/node' && dep !== '@types/react') return true;
      return false;
    };

    const isUsedInEnvironment = (dep: string) => {
      type TsConfig = { compilerOptions?: { types?: unknown[], jsx?: unknown } };
      const tsconfig = context.tsconfigJson as TsConfig | undefined;

      // 1. @types/node check
      if (dep === '@types/node') {
        const types = tsconfig?.compilerOptions?.types;
        if (Array.isArray(types) && types.includes('node')) {
          return true; // Used explicitly via tsconfig types
        }
        // If node modules like 'fs', 'path' are used anywhere, it's used
        if (usedModules.has('fs') || usedModules.has('path') || usedModules.has('process')) {
          return true;
        }
      }

      // 2. @types/react check
      if (dep === '@types/react') {
        const jsx = tsconfig?.compilerOptions?.jsx;
        if (jsx === 'react' || jsx === 'react-jsx' || jsx === 'react-jsxdev') {
          return true; // Used explicitly via tsconfig jsx
        }
        if (usedModules.has('react')) {
          return true;
        }
        // If any .tsx file was parsed, it needs react types implicitly
        for (const node of graph.nodes.values()) {
          if (node.filePath.endsWith('.tsx')) {
            return true;
          }
        }
      }

      return false;
    };

    const isUsedInScripts = (dep: string) => {
      const scripts = packageJson.scripts as Record<string, string> | undefined;
      if (!scripts) return false;
      for (const script of Object.values(scripts)) {
        if (script.includes(dep)) return true;
      }
      return false;
    };

    for (const depGroup of allDeps) {
      const depRecord = packageJson[depGroup.key] as Record<string, string> | undefined;
      const deps = Object.keys(depRecord || {});
      for (const dep of deps) {
        if (!usedModules.has(dep)) {
          
          if (isUsedInScripts(dep)) {
            continue; // It's clearly used in scripts, skip finding
          }
          if (isUsedInEnvironment(dep)) {
            continue; // Used in TypeScript/environment configuration
          }

          let confidenceLevel = depGroup.level as 'HIGH' | 'MEDIUM' | 'LOW';
          let score: number = depGroup.baseScore;
          const reasons = [
            `Dependency '${dep}' is in ${depGroup.key}`,
            `Not statically or dynamically imported by any scanned file`,
          ];

          if (isCommonTool(dep)) {
            // Highly likely to be used in scripts/configs
            confidenceLevel = 'LOW';
            score = Math.min(score, 10);
            reasons.push('Matches common build tool or plugin pattern');
          }

          findings.push({
            id: 'GF004',
            type: 'unused-dependency',
            file: pkgPath,
            symbol: dep,
            message: `Potentially unused dependency '${dep}' in ${depGroup.key}`,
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
