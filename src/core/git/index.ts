import { execFileSync } from 'child_process';
import { GitAnalysisResult, GitChangedFile } from '../models/types.js';

export class GitAnalyzer {
  private execGit(args: string[], cwd: string): string {
    try {
      return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
    } catch {
      throw new Error(`Git command failed: git ${args.join(' ')}`);
    }
  }

  public analyze(rootDir: string): GitAnalysisResult {
    // 1. Check if it's a git repo
    let isRepository = false;
    try {
      const isInside = this.execGit(['rev-parse', '--is-inside-work-tree'], rootDir);
      isRepository = isInside === 'true';
    } catch {
      isRepository = false;
    }

    if (!isRepository) {
      return {
        isRepository: false,
        changedFiles: [],
        summary: {
          filesChanged: 0,
          linesAdded: 0,
          linesDeleted: 0,
        },
      };
    }

    // 2. Get current branch and commit
    let branch: string | undefined;
    let commit: string | undefined;
    try {
      branch = this.execGit(['branch', '--show-current'], rootDir);
      if (!branch) {
        // Detached HEAD
        branch = 'detached';
      }
      commit = this.execGit(['rev-parse', 'HEAD'], rootDir);
    } catch {
      // Ignore if no commits yet
    }

    // 3. Get changes
    // We'll look at uncommitted changes (both staged and unstaged)
    // To do this, we can get diff --numstat for HEAD (or empty tree if no HEAD)
    const changedFiles: GitChangedFile[] = [];
    let linesAdded = 0;
    let linesDeleted = 0;

    let hasHead = false;
    try {
      this.execGit(['rev-parse', 'HEAD'], rootDir);
      hasHead = true;
    } catch {
      hasHead = false;
    }

    try {
      // Get statuses
      const statusOut = this.execGit(['status', '--porcelain'], rootDir);
      const statuses = new Map<string, string>();
      if (statusOut) {
        const lines = statusOut.split('\n');
        for (const line of lines) {
          if (line.length > 3) {
            const code = line.substring(0, 2);
            let file = line.substring(3);
            
            // Handle renames (R  old -> new)
            if (code.includes('R') && file.includes(' -> ')) {
              file = file.split(' -> ')[1];
            }
            
            // Normalize quotes if any
            if (file.startsWith('"') && file.endsWith('"')) {
              file = file.substring(1, file.length - 1);
            }
            statuses.set(file, code);
          }
        }
      }

      // Get diff numstat (staged and unstaged)
      const diffArgs = hasHead ? ['diff', 'HEAD', '--numstat'] : ['diff', '--cached', '--numstat'];
      const numstatOut = this.execGit(diffArgs, rootDir);
      
      if (numstatOut) {
        const lines = numstatOut.split('\n');
        for (const line of lines) {
          const parts = line.split('\t');
          if (parts.length >= 3) {
            const addedStr = parts[0];
            const deletedStr = parts[1];
            let path = parts[2];
            
            // handle renames in numstat (e.g. {old => new})
            if (path.includes('=>')) {
              // Extremely simplified rename parse
              const renameRegex = /{(.*) => (.*)}/;
              path = path.replace(renameRegex, '$2'); // keep new name
              path = path.replace(/\/\//g, '/');
            }

            const adds = addedStr === '-' ? 0 : parseInt(addedStr, 10);
            const dels = deletedStr === '-' ? 0 : parseInt(deletedStr, 10);

            const statusCode = statuses.get(path) || ' M';
            let status: 'added' | 'modified' | 'deleted' | 'renamed' = 'modified';
            
            if (statusCode.includes('A') || statusCode.includes('?')) status = 'added';
            else if (statusCode.includes('D')) status = 'deleted';
            else if (statusCode.includes('R')) status = 'renamed';

            changedFiles.push({
              path,
              status,
              additions: adds,
              deletions: dels,
            });

            linesAdded += adds;
            linesDeleted += dels;
          }
        }
      }

      // Add untracked files that aren't in diff HEAD
      for (const [file, code] of statuses.entries()) {
        if (code.includes('?') && !changedFiles.find(c => c.path === file)) {
          // Untracked. No numstat for untracked unless diffed against /dev/null
          // For now just report as added with 0 lines
          changedFiles.push({
            path: file,
            status: 'added',
            additions: 0, 
            deletions: 0
          });
        }
      }

    } catch {
      // Ignore diff errors
    }

    return {
      isRepository,
      branch,
      commit,
      changedFiles,
      summary: {
        filesChanged: changedFiles.length,
        linesAdded,
        linesDeleted,
      },
    };
  }
}
