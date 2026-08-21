import { AnalysisResult } from '../../core/models/types.js';

export function renderJson(result: AnalysisResult): string {
  // To ensure determinism, we sort findings by file path and then ID
  const sortedFindings = [...result.findings].sort((a, b) => {
    if (a.file === b.file) {
      return a.id.localeCompare(b.id);
    }
    return a.file.localeCompare(b.file);
  });

  const deterministicResult = {
    ...result.summary,
    findings: sortedFindings,
  };
  delete deterministicResult.findingsByType;

  return JSON.stringify(deterministicResult, null, 2);
}
