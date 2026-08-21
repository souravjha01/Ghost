import { describe, it, expect } from 'vitest';
import { DefaultAnalysisPipeline } from '../src/core/pipeline/index.js';
import { DeadFileAnalyzer, UnusedExportAnalyzer, CircularDependencyAnalyzer, UnusedDependencyAnalyzer, UnresolvedImportAnalyzer } from '../src/core/analyzers/index.js';
import path from 'path';

describe('Ghost Analysis Edge Cases', () => {
  it('should correctly handle all edge case scenarios', async () => {
    const rootDir = path.resolve(__dirname, 'fixtures', 'edge-cases');
    const pipeline = new DefaultAnalysisPipeline();
    const analyzers = [
      new DeadFileAnalyzer(),
      new UnusedExportAnalyzer(),
      new CircularDependencyAnalyzer(),
      new UnusedDependencyAnalyzer(),
      new UnresolvedImportAnalyzer()
    ];
    
    const result = await pipeline.run({
      rootDir,
      config: {
        exclude: [],
        include: [],
        confidenceThreshold: 0,
        detectCircular: true,
        detectUnusedFiles: true,
        detectUnusedExports: true,
        detectUnusedDependencies: true
      }
    }, analyzers);

    const getFindings = (type: string, fileMatcher?: RegExp) => {
      return result.findings.filter(f => {
        if (f.type !== type) return false;
        if (fileMatcher && !fileMatcher.test(f.file.replace(/\\/g, '/'))) return false;
        return true;
      });
    };

    console.log(JSON.stringify(result.findings, null, 2));

    // 1. Unused files
    const unusedFiles = getFindings('unused-file');
    // alias-user.ts (entry point not in package.json and not imported)
    // broken.ts (not imported)
    // dead.ts (not imported)
    // dynamic-loader.ts (not imported)
    expect(unusedFiles.length).toBe(4);
    expect(unusedFiles.some(f => f.file.endsWith('alias-user.ts'))).toBe(true);
    expect(unusedFiles.some(f => f.file.endsWith('broken.ts'))).toBe(true);
    expect(unusedFiles.some(f => f.file.endsWith('dead.ts'))).toBe(true);
    expect(unusedFiles.some(f => f.file.endsWith('dynamic-loader.ts'))).toBe(true);

    // 2. Unused exports
    const unusedExports = getFindings('unused-export');
    expect(unusedExports.length).toBe(2);
    // totallyDead from dead.ts
    expect(unusedExports.some(f => f.file.endsWith('dead.ts') && (f as any).symbol === 'totallyDead')).toBe(true);
    // unused from normal.ts
    expect(unusedExports.some(f => f.file.endsWith('normal.ts') && (f as any).symbol === 'unused')).toBe(true);

    // 3. Circular dependencies
    const circular = getFindings('circular-dependency');
    expect(circular.length).toBe(2); // Two cycles: circle1<->circle2 and cycleA<->cycleB<->cycleC

    // 4. Unresolved imports
    const unresolved = getFindings('unresolved-import');
    expect(unresolved.length).toBe(1);
    expect(unresolved[0].file.endsWith('broken.ts')).toBe(true);
    expect((unresolved[0] as any).symbol).toBe('./does-not-exist');
  });
});
