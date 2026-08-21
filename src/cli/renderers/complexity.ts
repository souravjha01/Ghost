import { AnalysisResult } from '../../core/models/types.js';

export function renderComplexity(result: AnalysisResult, options: { isVerbose?: boolean, isQuiet?: boolean, threshold?: number }): string {
  if (options.isQuiet) return '';

  const threshold = options.threshold || 10;
  const complexity = result.complexity;
  
  let output = `\n👻 Ghost Complexity\n`;
  output += `════════════════════════════════\n`;

  if (!complexity || complexity.files.length === 0) {
    output += `\nNo files analyzed for complexity.\n`;
    return output;
  }

  output += `\nRepository\n`;
  output += `────────────────────────────────\n`;
  output += `Files scanned                 ${result.summary.repository.filesScanned}\n`;
  output += `Lines of code                 ${complexity.summary.totalLines}\n`;
  output += `Functions                     ${complexity.summary.totalFunctions}\n`;
  output += `Classes                       ${complexity.summary.totalClasses}\n`;

  output += `\nComplexity\n`;
  output += `────────────────────────────────\n`;
  output += `Average complexity            ${complexity.summary.averageFunctionComplexity.toFixed(1)}\n`;
  output += `Maximum complexity            ${complexity.summary.maxFunctionComplexity}\n`;

  // Find functions exceeding threshold
  const complexFunctions = [];
  for (const file of complexity.files) {
    for (const fn of file.functions) {
      if (fn.complexity >= threshold) {
        complexFunctions.push(fn);
      }
    }
  }

  // Sort by complexity descending
  complexFunctions.sort((a, b) => b.complexity - a.complexity);

  output += `\nHigh Complexity Functions\n`;
  output += `────────────────────────────────\n`;
  
  if (complexFunctions.length === 0) {
    output += `✨ No high-complexity functions found.\n`;
  } else {
    for (const fn of complexFunctions) {
      let displayName = fn.name;
      if (fn.className) displayName = `${fn.className}.${fn.name}`;
      
      const paddedName = displayName.padEnd(29, ' ');
      output += `${paddedName} ${fn.complexity}\n`;
    }
  }

  return output;
}
