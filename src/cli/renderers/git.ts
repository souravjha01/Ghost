import { GitAnalysisResult } from '../../core/models/types.js';

export function renderGit(result: GitAnalysisResult, options: { isVerbose?: boolean, isQuiet?: boolean }): string {
  if (options.isQuiet) return '';

  let output = `\n🌿 Ghost Git Analysis\n`;
  output += `=====================\n`;

  if (!result.isRepository) {
    output += `\n✖ Not a git repository.\n`;
    return output;
  }

  output += `\nBranch: ${result.branch || 'unknown'}\n`;
  output += `Commit: ${result.commit || 'unknown'}\n`;

  output += `\nChanges:\n`;
  if (result.changedFiles.length === 0) {
    output += `  No uncommitted changes.\n`;
  } else {
    for (const file of result.changedFiles) {
      const statusColor = file.status === 'added' ? '\x1b[32m(A)\x1b[0m' :
                          file.status === 'deleted' ? '\x1b[31m(D)\x1b[0m' :
                          file.status === 'renamed' ? '\x1b[34m(R)\x1b[0m' : '\x1b[33m(M)\x1b[0m';
      
      output += `  ${statusColor} ${file.path} (+${file.additions} -${file.deletions})\n`;
    }
  }

  output += `\nSummary: ${result.summary.filesChanged} files changed, +${result.summary.linesAdded} -${result.summary.linesDeleted}\n`;
  
  return output;
}
