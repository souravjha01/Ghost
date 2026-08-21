import { AnalysisResult } from '../../core/models/types.js';

export function renderDiff(result: AnalysisResult, options: { isVerbose?: boolean, isQuiet?: boolean }): string {
  if (options.isQuiet) return '';

  let output = `\n👻 Ghost Diff Analysis\n`;
  output += `======================\n`;

  if (!result.git || !result.git.isRepository) {
    output += `\n✖ Git analysis unavailable / Not a Git repository.\n`;
    return output;
  }

  output += `\nBranch: ${result.git.branch || 'unknown'}\n`;
  output += `Commit: ${result.git.commit || 'unknown'}\n`;

  const addedFiles = result.git.changedFiles.filter(f => f.status === 'added');
  const deletedFiles = result.git.changedFiles.filter(f => f.status === 'deleted');
  const modifiedFiles = result.git.changedFiles.filter(f => f.status === 'modified');
  const renamedFiles = result.git.changedFiles.filter(f => f.status === 'renamed');

  output += `\nFiles changed: ${result.git.summary.filesChanged}\n`;
  output += `  Added:    ${addedFiles.length}\n`;
  output += `  Deleted:  ${deletedFiles.length}\n`;
  output += `  Modified: ${modifiedFiles.length}\n`;
  output += `  Renamed:  ${renamedFiles.length}\n`;

  output += `\nLines:\n`;
  output += `  Added:   +${result.git.summary.linesAdded}\n`;
  output += `  Deleted: -${result.git.summary.linesDeleted}\n`;

  output += `\nComplexity Impact\n`;
  output += `────────────────────────\n`;
  output += `Historical complexity comparison is not safely available without modifying the working tree.\n`;

  output += `\nFindings Impact\n`;
  output += `────────────────────────\n`;
  output += `Historical dependency graph findings could not be safely calculated without modifying the working tree.\n`;

  const changedFilePaths = new Set(result.git.changedFiles.map(f => f.path));
  const newFindings = result.findings.filter(f => changedFilePaths.has(f.file.replace(/\\/g, '/')));

  output += `\nNew Findings (in changed files): ${newFindings.length}\n`;
  if (newFindings.length > 0) {
    for (const finding of newFindings) {
      output += `  - [${finding.type}] ${finding.file}\n`;
    }
  }

  output += `\nResolved Findings: (Requires full historical scan, omitted)\n`;

  return output;
}
