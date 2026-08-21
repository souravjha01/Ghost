import React, { useEffect, useState } from 'react';
import { Text, Box, useApp } from 'ink';
import { DefaultAnalysisPipeline } from '../../core/pipeline/index.js';
import { DeadFileAnalyzer, UnusedExportAnalyzer, CircularDependencyAnalyzer, UnusedDependencyAnalyzer } from '../../core/analyzers/index.js';
import { AnalysisResult } from '../../core/models/types.js';

interface AppProps {
  targetDir: string;
  computeComplexity?: boolean;
  onComplete?: (result: AnalysisResult) => void;
}

export function App({ targetDir, computeComplexity, onComplete }: AppProps) {
  const { exit } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(true);

  useEffect(() => {
    const runAnalysis = async () => {
      try {
        const pipeline = new DefaultAnalysisPipeline();
        const analyzers = [
          new DeadFileAnalyzer(),
          new UnusedExportAnalyzer(),
          new CircularDependencyAnalyzer(),
          new UnusedDependencyAnalyzer()
        ];
        
        const res = await pipeline.run({
          rootDir: targetDir,
          config: {
            exclude: [],
            include: [],
            confidenceThreshold: 0,
            detectCircular: true,
            detectUnusedFiles: true,
            detectUnusedExports: true,
            detectUnusedDependencies: true,
            computeComplexity: computeComplexity
          }
        }, analyzers);
        
        setIsScanning(false);
        if (onComplete) {
          onComplete(res);
        }
        
        // Give Ink a tick to clear the scanning state before exiting
        setTimeout(() => {
          exit();
        }, 50);
      } catch (err: unknown) {
        setIsScanning(false);
        setError(err instanceof Error ? err.message : String(err));
        setTimeout(() => {
          exit(err as Error);
        }, 50);
      }
    };

    runAnalysis();
  }, [targetDir, exit, onComplete]);

  if (isScanning) {
    return (
      <Box padding={1}>
        <Text color="cyan">🔍 Scanning and analyzing codebase in {targetDir}...</Text>
      </Box>
    );
  }

  if (error) {
    return (
      <Box padding={1}>
        <Text color="red">✖ Analysis failed: {error}</Text>
      </Box>
    );
  }

  return null;
}
