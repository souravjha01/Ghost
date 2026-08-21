import { describe, it, expect } from 'vitest';
import { DefaultAnalysisPipeline } from '../src/core/pipeline/index.js';
import { DeadFileAnalyzer, UnusedExportAnalyzer, CircularDependencyAnalyzer, UnusedDependencyAnalyzer } from '../src/core/analyzers/index.js';
import path from 'path';

describe('Ghost Analysis Pipeline Integration', () => {
  it('should correctly analyze the simple fixture', async () => {
    const rootDir = path.resolve(__dirname, 'fixtures', 'simple');
    const pipeline = new DefaultAnalysisPipeline();
    const analyzers = [
      new DeadFileAnalyzer(),
      new UnusedExportAnalyzer(),
      new CircularDependencyAnalyzer(),
      new UnusedDependencyAnalyzer()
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

    expect(result.summary.repository.filesScanned).toBe(3);
    expect(result.findings.length).toBe(3);
    
    const findingIds = result.findings.map(f => f.id);
    expect(findingIds.includes('GF001')).toBe(true);
    expect(findingIds.includes('GF002')).toBe(true);
  });
});
