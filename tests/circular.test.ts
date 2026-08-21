import { describe, it, expect } from 'vitest';
import { CircularDependencyAnalyzer } from '../src/core/analyzers/circular-dependency.js';
import { DependencyGraph, DependencyNode, AnalysisContext } from '../src/core/models/types.js';

describe('CircularDependencyAnalyzer', () => {
  const analyzer = new CircularDependencyAnalyzer();
  const mockContext = { rootDir: '/test', config: {} } as AnalysisContext;

  const createNode = (id: string, imports: string[]): DependencyNode => ({
    filePath: `/test/${id}.ts`,
    imports: imports.map(i => ({
      moduleSpecifier: `./${i}`,
      resolvedPath: `/test/${i}.ts`,
      symbols: ['*'],
      isTypeOnly: false,
      isDynamic: false,
    })),
    exports: [],
    isEntryPoint: false,
    isTestEntry: false,
    isConfigEntry: false,
    isPackageExport: false,
    isBarrel: false,
  });

  it('Fixture A: Simple 2-node cycle', async () => {
    const nodes = new Map([
      ['/test/a.ts', createNode('a', ['b'])],
      ['/test/b.ts', createNode('b', ['a'])],
    ]);
    const graph: DependencyGraph = {
      nodes,
      getNeighbors: (fp) => nodes.get(fp)?.imports.map(i => i.resolvedPath!).filter(Boolean) || [],
    };

    const findings = await analyzer.analyze(mockContext, graph);
    expect(findings.length).toBe(1);
    expect(findings[0].type).toBe('circular-dependency');
    expect(findings[0].message).toContain('detected with 2 members');
  });

  it('Fixture B: 3-node cycle', async () => {
    const nodes = new Map([
      ['/test/a.ts', createNode('a', ['b'])],
      ['/test/b.ts', createNode('b', ['c'])],
      ['/test/c.ts', createNode('c', ['a'])],
    ]);
    const graph: DependencyGraph = {
      nodes,
      getNeighbors: (fp) => nodes.get(fp)?.imports.map(i => i.resolvedPath!).filter(Boolean) || [],
    };

    const findings = await analyzer.analyze(mockContext, graph);
    expect(findings.length).toBe(1); // Tarjan returns 1 strongly connected component
    expect(findings[0].message).toContain('detected with 3 members');
  });

  it('Fixture C: No cycle (linear dependency)', async () => {
    const nodes = new Map([
      ['/test/a.ts', createNode('a', ['b'])],
      ['/test/b.ts', createNode('b', ['c'])],
      ['/test/c.ts', createNode('c', [])],
    ]);
    const graph: DependencyGraph = {
      nodes,
      getNeighbors: (fp) => nodes.get(fp)?.imports.map(i => i.resolvedPath!).filter(Boolean) || [],
    };

    const findings = await analyzer.analyze(mockContext, graph);
    expect(findings.length).toBe(0);
  });
  
  it('Fixture D: Multiple disjoint cycles', async () => {
    const nodes = new Map([
      ['/test/a.ts', createNode('a', ['b'])],
      ['/test/b.ts', createNode('b', ['a'])],
      ['/test/c.ts', createNode('c', ['d'])],
      ['/test/d.ts', createNode('d', ['c'])],
    ]);
    const graph: DependencyGraph = {
      nodes,
      getNeighbors: (fp) => nodes.get(fp)?.imports.map(i => i.resolvedPath!).filter(Boolean) || [],
    };

    const findings = await analyzer.analyze(mockContext, graph);
    expect(findings.length).toBe(2);
  });
});
