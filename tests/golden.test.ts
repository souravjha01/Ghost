import { describe, it, expect } from 'vitest';
import { DefaultAnalysisPipeline } from '../src/core/pipeline/index.js';
import { DeadFileAnalyzer } from '../src/core/analyzers/dead-file.js';
import { UnusedExportAnalyzer } from '../src/core/analyzers/unused-export.js';
import { CircularDependencyAnalyzer } from '../src/core/analyzers/circular-dependency.js';
import { UnusedDependencyAnalyzer } from '../src/core/analyzers/unused-dependency.js';
import path from 'path';

describe('Golden Fixture Validation', () => {
  it('identifies exact expected findings deterministically', async () => {
    const pipeline = new DefaultAnalysisPipeline();
    const analyzers = [
      new DeadFileAnalyzer(),
      new UnusedExportAnalyzer(),
      new CircularDependencyAnalyzer(),
      new UnusedDependencyAnalyzer(),
    ];

    const fixturePath = path.join(process.cwd(), 'tests', 'fixtures', 'golden');
    const result = await pipeline.run({
      rootDir: fixturePath,
      config: { 
        include: [], 
        exclude: [],
        confidenceThreshold: 0,
        detectCircular: true,
        detectUnusedFiles: true,
        detectUnusedExports: true,
        detectUnusedDependencies: true
      },
    }, analyzers);

    const findings = result.findings;

    // 1. One Circular Dependency (cycle-a.ts <-> cycle-b.ts)
    const cycles = findings.filter(f => f.type === 'circular-dependency');
    expect(cycles.length).toBe(1);
    expect(cycles[0].message).toContain('detected with 2 members');
    expect(cycles[0].message).toContain('cycle-a.ts');

    // 2. Dead files (alias-target.ts, dead.ts)
    const deadFiles = findings.filter(f => f.type === 'unused-file');
    expect(deadFiles.length).toBe(2);
    expect(deadFiles.some(f => f.file.includes('alias-target.ts'))).toBe(true);
    expect(deadFiles.some(f => f.file.includes('dead.ts'))).toBe(true);

    // 3. Unused Dependency (chalk)
    const unusedDeps = findings.filter(f => f.type === 'unused-dependency');
    // Chalk is high confidence, typescript and @types/node are low confidence
    const highConfDeps = unusedDeps.filter(f => f.confidence.level === 'HIGH');
    expect(highConfDeps.length).toBe(1);
    expect(highConfDeps[0].symbol).toBe('chalk');

    // 4. Unused Exports
    const unusedExports = findings.filter(f => f.type === 'unused-export' && f.confidence.level === 'HIGH');
    // aliasFn, deadFunction, doSomething
    expect(unusedExports.length).toBe(3);
    expect(unusedExports.some(f => f.message.includes("'aliasFn'"))).toBe(true);
    expect(unusedExports.some(f => f.message.includes("'deadFunction'"))).toBe(true);
    expect(unusedExports.some(f => f.message.includes("'doSomething'"))).toBe(true);
  });
});
