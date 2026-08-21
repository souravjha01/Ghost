import React from 'react';
import { render } from 'ink';
import { App } from './components/App.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { DefaultAnalysisPipeline } from '../core/pipeline/index.js';
import { AnalysisResult } from '../core/models/types.js';
import { DeadFileAnalyzer, UnusedExportAnalyzer, CircularDependencyAnalyzer, UnusedDependencyAnalyzer, UnresolvedImportAnalyzer } from '../core/analyzers/index.js';
import { GitAnalyzer } from '../core/git/index.js';
import { renderJson } from './renderers/json.js';
import { renderHuman } from './renderers/human.js';
import { renderReport } from './renderers/report.js';
import { renderComplexity } from './renderers/complexity.js';
import { renderGit } from './renderers/git.js';
import { renderDiff } from './renderers/diff.js';

export async function runCLI(): Promise<void> {
  const args = process.argv.slice(2);
  const isJson = args.includes('--json');
  const isVerbose = args.includes('--verbose');
  const isQuiet = args.includes('--quiet');
  const isDebug = args.includes('--debug');
  
  let failOn = 'any';
  const failOnIndex = args.indexOf('--fail-on');
  if (failOnIndex !== -1 && args.length > failOnIndex + 1) {
    failOn = args[failOnIndex + 1].toLowerCase();
  }

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
👻 Ghost CLI - Deterministic Static Analysis Tool

Usage:
  ghost [command] [options] <directory>

Commands:
  scan       Scan codebase and output concise results (default)
  report     Scan codebase and output detailed report
  complexity Analyze cyclomatic complexity of functions and classes
  git        Analyze local git changes (diffs and status)
  diff       Show what changed and how it affects code health

Options:
  -h, --help     Show this help message
  -v, --version  Show version information
  --json         Output results in JSON format
  --verbose      Output detailed analysis information
  --quiet        Suppress decorative output
  --debug        Show internal stack traces for errors
  --fail-on      Fail on findings of confidence: high, medium, or any (default: any)
`);
    return;
  }

  const positionalArgs: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--fail-on') {
      i++; // skip its value
      continue;
    }
    if (!arg.startsWith('-')) {
      positionalArgs.push(arg);
    }
  }

  if (args.includes('--version') || args.includes('-v') || (positionalArgs.length > 0 && positionalArgs[0] === 'version')) {
    try {
      const currentDir = path.dirname(fileURLToPath(import.meta.url));
      const packageJsonPath = path.join(currentDir, '..', '..', 'package.json');
      const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
      console.log(`Ghost v${packageJson.version}`);
    } catch {
      console.log('Ghost v0.0.0 (unknown version)');
    }
    return;
  }

  let command: 'scan' | 'report' | 'complexity' | 'git' | 'diff' = 'scan';
  let targetDirArg = '.';

  if (positionalArgs.length > 0) {
    const firstArg = positionalArgs[0];
    if (firstArg === 'report' || firstArg === 'scan' || firstArg === 'complexity' || firstArg === 'git' || firstArg === 'diff') {
      command = firstArg as 'scan' | 'report' | 'complexity' | 'git' | 'diff';
      if (positionalArgs.length > 1) {
        targetDirArg = positionalArgs[1];
      }
    } else {
      targetDirArg = firstArg;
    }
  }

  const rootDir = path.resolve(process.cwd(), targetDirArg);

  if (command === 'git') {
    try {
      const gitAnalyzer = new GitAnalyzer();
      const gitResult = gitAnalyzer.analyze(rootDir);
      
      if (isJson) {
        console.log(JSON.stringify(gitResult, null, 2));
      } else {
        console.log(renderGit(gitResult, { isVerbose, isQuiet }));
      }
      process.exit(0);
    } catch (error) {
      if (isJson) {
        console.error(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
      } else {
        console.error(`\n✖ Git Analysis failed: ${error instanceof Error ? error.message : String(error)}`);
      }
      process.exit(2);
    }
    return;
  }

  const executePipeline = async () => {
    const pipeline = new DefaultAnalysisPipeline();
    const analyzers = [
      new DeadFileAnalyzer(),
      new UnusedExportAnalyzer(),
      new CircularDependencyAnalyzer(),
      new UnusedDependencyAnalyzer(),
      new UnresolvedImportAnalyzer(),
    ];
    return await pipeline.run({
      rootDir,
      config: {
        exclude: [],
        include: [],
        confidenceThreshold: 0,
        detectCircular: true,
        detectUnusedFiles: true,
        detectUnusedExports: true,
        detectUnusedDependencies: true,
        computeComplexity: command === 'complexity' || isJson
      }
    }, analyzers);
  };

  const getExitCode = (result: AnalysisResult) => {
    if (result.findings.length === 0) return 0;
    
    if (failOn === 'high') {
      return result.findings.some(f => f.confidence.level === 'HIGH') ? 1 : 0;
    } else if (failOn === 'medium') {
      return result.findings.some(f => f.confidence.level === 'HIGH' || f.confidence.level === 'MEDIUM') ? 1 : 0;
    }
    
    return 1;
  };

  if (isJson || isQuiet) {
    try {
      const result = await executePipeline();
      
      if (isJson) {
        if (command === 'complexity' && result.complexity) {
          console.log(JSON.stringify(result.complexity, null, 2));
        } else {
          console.log(renderJson(result));
        }
      } else if (isVerbose) {
        // quiet wins
      }
      
      if (command === 'complexity') {
        process.exit(0); // Complexity doesn't fail right now unless we add a fail-on threshold
      } else {
        process.exit(getExitCode(result));
      }
    } catch (error) {
      if (isJson) {
        console.error(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
      } else {
        if (isDebug && error instanceof Error) {
          console.error(error.stack);
        } else {
          console.error(`\n✖ Analysis failed: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      process.exit(2);
    }
  } else {
    let finalResult: AnalysisResult | null = null;
    
    const app = render(React.createElement(App, { 
      targetDir: rootDir,
      computeComplexity: command === 'complexity' || command === 'diff',
      onComplete: (res: AnalysisResult) => { finalResult = res; }
    }));
    
    try {
      await app.waitUntilExit();
    } catch (error) {
      if (error instanceof Error) {
        console.error(`\n👻 Ghost could not analyze the repository.`);
        console.error(`\nReason:\n${error.message}`);
        if (isDebug) {
          console.error(`\nStack Trace:\n${error.stack}`);
        } else {
          console.error(`\nTry:\n1. Run \`ghost --verbose\` for more details.\n2. Run \`ghost --debug\` for a stack trace.`);
        }
      } else {
        console.error(`\n✖ Unknown error occurred`);
      }
      process.exit(2);
    }

    const result = finalResult as AnalysisResult | null;
    if (result) {
      app.unmount();
      if (command === 'report') {
        console.log(renderReport(result, { isVerbose, isQuiet }));
      } else if (command === 'diff') {
        console.log(renderDiff(result, { isVerbose, isQuiet }));
      } else if (command === 'complexity') {
        if (result.complexity) {
          console.log(renderComplexity(result, { isVerbose, isQuiet }));
        }
      } else {
        console.log(renderHuman(result, { isVerbose, isQuiet }));
      }
      
      if (command === 'complexity' || command === 'diff') {
        process.exit(0);
      } else {
        process.exit(getExitCode(result));
      }
    } else {
      process.exit(2);
    }
  }
}

