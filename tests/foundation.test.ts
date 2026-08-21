import { describe, it, expect } from 'vitest';
import { GhostError, ScannerError } from '../src/core/errors/index.js';

describe('Ghost Foundation Tests', () => {
  it('should correctly instantiate and classify custom Ghost errors', () => {
    const error = new ScannerError('Failed to read files', '/root/project');

    expect(error).toBeInstanceOf(GhostError);
    expect(error).toBeInstanceOf(ScannerError);
    expect(error.message).toBe('Failed to read files');
    expect(error.code).toBe('SCANNER_ERROR');
    expect(error.path).toBe('/root/project');
  });

  it('should construct a valid diagnostic finding model format', () => {
    const mockFinding = {
      id: 'find-1',
      type: 'unused-file' as const,
      file: 'src/old.ts',
      message: 'File is not imported anywhere',
      confidence: {
        level: 'high' as const,
        score: 100,
        reasons: ['No dynamic imports found', 'Zero graph edges connected'],
      },
    };

    expect(mockFinding.type).toBe('unused-file');
    expect(mockFinding.confidence.score).toBe(100);
    expect(mockFinding.confidence.level).toBe('high');
  });
});
