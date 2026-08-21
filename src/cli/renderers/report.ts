import { AnalysisResult, Finding } from '../../core/models/types.js';
import chalk from 'chalk';

interface RenderOptions {
  isVerbose?: boolean;
  isQuiet?: boolean;
}

export function renderReport(result: AnalysisResult, options: RenderOptions = {}): string {
  const { findings } = result;
  
  if (findings.length === 0) {
    return chalk.green('\n✨ No issues found! Your codebase is clean.\n');
  }

  const width = 40;
  const thickDivider = chalk.dim('═'.repeat(width));
  const thinDivider = chalk.dim('─'.repeat(width));
  
  let output = '\n';
  output += chalk.bold.cyan('👻 Ghost Detailed Report\n');
  output += thickDivider + '\n\n';

  const grouped = findings.reduce((acc, finding) => {
    if (finding.confidence.level === 'LOW' && !options.isVerbose) {
      return acc;
    }
    if (!acc[finding.type]) acc[finding.type] = [];
    acc[finding.type].push(finding);
    return acc;
  }, {} as Record<string, Finding[]>);

  if (Object.keys(grouped).length === 0) {
     return chalk.green('\n✨ No high or medium confidence issues found! (Run with --verbose to see low confidence findings)\n');
  }

  const sections = [
    { type: 'unused-file', title: 'UNUSED FILES' },
    { type: 'unused-export', title: 'UNUSED EXPORTS' },
    { type: 'circular-dependency', title: 'CIRCULAR DEPENDENCIES' },
    { type: 'unused-dependency', title: 'UNUSED DEPENDENCIES' },
    { type: 'unresolved-import', title: 'UNRESOLVED IMPORTS' },
  ];

  for (const section of sections) {
    const typeFindings = grouped[section.type];
    if (!typeFindings || typeFindings.length === 0) continue;

    output += chalk.bold(`${section.title} (${typeFindings.length})\n`);
    output += thinDivider + '\n\n';

    for (const f of typeFindings) {
      let findingTitle = '';
      if (f.type === 'unused-file') findingTitle = 'Potential dead file';
      else if (f.type === 'unused-export') findingTitle = 'Unused export';
      else if (f.type === 'circular-dependency') findingTitle = 'Circular dependency';
      else if (f.type === 'unused-dependency') findingTitle = 'Possibly unused dependency';
      else if (f.type === 'unresolved-import') findingTitle = 'Unresolved import';
      
      output += chalk.yellow(`${f.id}  ${findingTitle}\n\n`);
      
      if (f.type === 'unused-file') {
        const relativePath = f.file.replace(process.cwd(), '').replace(/^\\|^\//, '');
        output += `${relativePath}\n\n`;
        output += chalk.dim('File:\n');
        output += `${f.file}\n\n`;
      } else if (f.type === 'unused-export') {
        output += `${f.symbol}\n`;
        let location = f.file;
        if (f.line !== undefined) {
          location += `:${f.line}`;
          if (f.column !== undefined) location += `:${f.column}`;
        }
        output += `${location.replace(process.cwd(), '').replace(/^\\|^\//, '')}\n\n`;
      } else if (f.type === 'circular-dependency') {
        output += f.message + '\n\n';
      } else if (f.type === 'unused-dependency') {
        output += `${f.symbol}\n\n`;
        output += `${f.file.replace(process.cwd(), '').replace(/^\\|^\//, '')}\n\n`;
      } else {
        if (f.symbol) output += `${f.symbol}\n`;
        output += `${f.file}\n\n`;
      }

      if (f.confidence.reasons && f.confidence.reasons.length > 0) {
        output += chalk.dim(`Reason${f.confidence.reasons.length > 1 ? 's' : ''}:\n`);
        for (const reason of f.confidence.reasons) {
          output += `  - ${reason}\n`;
        }
        output += '\n';
      }
      
      output += chalk.dim('Confidence:\n');
      const confColor = f.confidence.level === 'HIGH' ? chalk.green : f.confidence.level === 'MEDIUM' ? chalk.yellow : chalk.red;
      const scoreString = f.confidence.score !== undefined ? ` (${f.confidence.score}%)` : '';
      output += `  ${confColor(f.confidence.level)}${scoreString}\n\n\n`;
    }
  }

  if (options.isVerbose) {
    output += chalk.bold('Verbose Diagnostics\n');
    output += thinDivider + '\n';
    output += `Files discovered: ${result.summary.repository.filesScanned}\n`;
    output += `Files parsed: ${result.summary.repository.filesParsed}\n`;
    output += `Imports resolved: ${result.summary.imports.internalResolved}\n`;
    output += `Imports unresolved: ${result.summary.imports.internalUnresolved}\n`;
    output += `External imports ignored: ${result.summary.imports.external}\n`;
    output += `Graph nodes created: ${result.summary.graph.nodes}\n`;
    output += `Graph edges created: ${result.summary.graph.edges}\n`;
    output += `Total analysis time: ${result.summary.durationMs}ms\n\n`;
  }

  return output.trimEnd() + '\n';
}
