import { AnalysisResult } from '../../core/models/types.js';
import chalk from 'chalk';

interface RenderOptions {
  isVerbose?: boolean;
  isQuiet?: boolean;
}

function padRight(str: string, length: number): string {
  return str + ' '.repeat(Math.max(0, length - str.length));
}

function padLeft(str: string, length: number): string {
  return ' '.repeat(Math.max(0, length - str.length)) + str;
}

export function renderHuman(result: AnalysisResult, _options: RenderOptions = {}): string {
  const { summary, findings } = result;
  
  const width = 40;
  const thickDivider = chalk.dim('═'.repeat(width));
  const thinDivider = chalk.dim('─'.repeat(width));
  
  let output = '\n';
  output += chalk.bold.cyan('👻 Ghost Analysis Results\n');
  output += thickDivider + '\n\n';

  const totalFindings = findings.length;
  
  if (totalFindings === 0) {
    output += chalk.green('✨ No issues found! Your codebase is clean.\n\n');
  } else {
    output += chalk.yellow(`⚠ ${totalFindings} potential issue${totalFindings > 1 ? 's' : ''} found\n\n`);
  }

  // Findings
  output += chalk.bold('Findings\n');
  output += thinDivider + '\n';
  
  const fType = summary.findingsByType || {};
  const unusedFiles = fType['unused-file'] || 0;
  const unusedExports = fType['unused-export'] || 0;
  const circularDeps = fType['circular-dependency'] || 0;
  const unusedDeps = fType['unused-dependency'] || 0;

  output += `${padRight('💀 Unused files', 28)} ${padLeft(unusedFiles.toString(), 3)}\n`;
  output += `${padRight('👻 Unused exports', 28)} ${padLeft(unusedExports.toString(), 3)}\n`;
  output += `${padRight('🔁 Circular dependencies', 28)} ${padLeft(circularDeps.toString(), 3)}\n`;
  output += `${padRight('📦 Unused dependencies', 28)} ${padLeft(unusedDeps.toString(), 3)}\n\n`;

  // Repository
  output += chalk.bold('Repository\n');
  output += thinDivider + '\n';
  output += `${padRight('Files scanned', 28)} ${padLeft(summary.repository.filesScanned.toString(), 3)}\n`;
  output += `${padRight('Files parsed', 28)} ${padLeft(summary.repository.filesParsed.toString(), 3)}\n`;
  output += `${padRight('Imports', 28)} ${padLeft(summary.imports.total.toString(), 3)}\n`;
  output += `${padRight('  Internal', 28)} ${padLeft(summary.imports.internalResolved.toString(), 3)}\n`;
  output += `${padRight('  External', 28)} ${padLeft(summary.imports.external.toString(), 3)}\n`;
  output += `${padRight('  Unresolved', 28)} ${padLeft(summary.imports.internalUnresolved.toString(), 3)}\n`;
  output += `${padRight('Exports', 28)} ${padLeft(summary.exports.toString(), 3)}\n\n`;

  // Dependency Graph
  output += chalk.bold('Dependency Graph\n');
  output += thinDivider + '\n';
  output += `${padRight('Nodes', 28)} ${padLeft(summary.graph.nodes.toString(), 3)}\n`;
  output += `${padRight('Edges', 28)} ${padLeft(summary.graph.edges.toString(), 3)}\n`;
  output += `${padRight('Cycles', 28)} ${padLeft(summary.graph.cycles.toString(), 3)}\n\n`;

  // Analysis
  output += chalk.bold('Analysis\n');
  output += thinDivider + '\n';
  output += `${padRight('Duration', 27)} ${summary.durationMs}ms\n\n`;

  if (_options.isVerbose) {
    output += chalk.bold('Verbose Diagnostics\n');
    output += thinDivider + '\n';
    output += `Files discovered: ${summary.repository.filesScanned}\n`;
    output += `Files parsed: ${summary.repository.filesParsed}\n`;
    output += `Imports resolved: ${summary.imports.internalResolved}\n`;
    output += `Imports unresolved: ${summary.imports.internalUnresolved}\n`;
    output += `External imports ignored: ${summary.imports.external}\n`;
    output += `Graph nodes created: ${summary.graph.nodes}\n`;
    output += `Graph edges created: ${summary.graph.edges}\n`;
    output += `Total analysis time: ${summary.durationMs}ms\n\n`;
  }

  if (totalFindings > 0) {
    output += chalk.dim('Run `ghost report` for detailed findings.\n');
  }

  return output;
}
