import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GitAnalyzer } from '../src/core/git/index.js';
import * as cp from 'child_process';

vi.mock('child_process', () => ({
  execFileSync: vi.fn(),
}));

describe('GitAnalyzer', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('handles non-git directory', () => {
    vi.mocked(cp.execFileSync).mockImplementation(() => {
      throw new Error('Not a git repository');
    });

    const analyzer = new GitAnalyzer();
    const result = analyzer.analyze('.');

    expect(result.isRepository).toBe(false);
  });

  it('parses git diff and status correctly', () => {
    vi.mocked(cp.execFileSync).mockImplementation((cmd: string, args: readonly string[] | undefined) => {
      const a = args as string[];
      if (a.includes('rev-parse') && a.includes('--is-inside-work-tree')) {
        return 'true\n';
      }
      if (a.includes('branch')) {
        return 'main\n';
      }
      if (a.includes('rev-parse') && a.includes('HEAD')) {
        return 'abcd123\n';
      }
      if (a.includes('status')) {
        return ' M src/index.ts\n?? new-file.ts\n D old-file.ts\n';
      }
      if (a.includes('diff')) {
        return '10\t5\tsrc/index.ts\n0\t20\told-file.ts\n';
      }
      return '';
    });

    const analyzer = new GitAnalyzer();
    const result = analyzer.analyze('.');

    expect(result.isRepository).toBe(true);
    expect(result.branch).toBe('main');
    expect(result.commit).toBe('abcd123');
    expect(result.summary.filesChanged).toBe(3);
    
    // new-file is untracked but in status
    const newFile = result.changedFiles.find(f => f.path === 'new-file.ts');
    expect(newFile?.status).toBe('added');
    expect(newFile?.additions).toBe(0);

    const indexFile = result.changedFiles.find(f => f.path === 'src/index.ts');
    expect(indexFile?.status).toBe('modified');
    expect(indexFile?.additions).toBe(10);
    expect(indexFile?.deletions).toBe(5);

    const oldFile = result.changedFiles.find(f => f.path === 'old-file.ts');
    expect(oldFile?.status).toBe('deleted');
    expect(oldFile?.additions).toBe(0);
    expect(oldFile?.deletions).toBe(20);
  });
});
