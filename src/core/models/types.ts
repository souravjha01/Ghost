export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export interface Confidence {
  level: ConfidenceLevel;
  score: number; // 0 to 100
  reasons: string[];
}

export interface SourceFile {
  absolutePath: string;
  relativePath: string;
  extension: string;
  size: number;
}

export interface ImportInfo {
  source: string;
  kind: 'static' | 'dynamic' | 'require';
  importedNames: string[];
  isDefaultImport?: boolean;
  isNamespaceImport?: boolean;
  isTypeOnly?: boolean;
}

export interface ExportInfo {
  name: string;
  kind: string;
  isDefault: boolean;
  source?: string;
}

export interface DeclarationInfo {
  name: string;
  kind: 'function' | 'class' | 'variable' | 'interface' | 'type' | 'enum';
}

export interface ParsedFile {
  file: SourceFile;
  imports: ImportInfo[];
  exports: ExportInfo[];
  declarations: DeclarationInfo[];
  complexity?: ComplexityFileResult;
}

export type FindingType =
  'unused-file' | 'unused-export' | 'circular-dependency' | 'unused-dependency' | 'unresolved-import';

export type Severity = 'INFO' | 'WARNING' | 'ERROR';

export interface Finding {
  id: string;
  type: FindingType;
  file: string;
  line?: number;
  column?: number;
  symbol?: string;
  message: string;
  confidence: Confidence;
  severity: Severity;
  metadata?: Record<string, unknown>;
}

export interface AnalysisSummary {
  version: string;
  repository: {
    filesScanned: number;
    filesParsed: number;
  };
  imports: {
    total: number;
    internalResolved: number;
    internalUnresolved: number;
    external: number;
  };
  exports: number;
  graph: {
    nodes: number;
    edges: number;
    cycles: number;
  };
  analysisHealth: {
    confidence: ConfidenceLevel;
  };
  durationMs: number;
  findingsByType?: Record<string, number>;
}

export interface AnalysisResult {
  summary: AnalysisSummary;
  findings: Finding[];
  complexity?: ComplexityResult;
  git?: GitAnalysisResult;
}

export interface AnalysisConfig {
  exclude: string[];
  include: string[];
  confidenceThreshold: number;
  detectCircular: boolean;
  detectUnusedFiles: boolean;
  detectUnusedExports: boolean;
  detectUnusedDependencies: boolean;
  computeComplexity?: boolean;
}

export interface AnalysisContext {
  rootDir: string;
  config: AnalysisConfig;
  packageJson?: Record<string, unknown>;
  tsconfigJson?: Record<string, unknown>;
}

export interface DependencyNode {
  filePath: string;
  imports: {
    moduleSpecifier: string;
    resolvedPath?: string;
    symbols: string[];
    isTypeOnly: boolean;
    isDynamic?: boolean;
    isRequire?: boolean;
    isExternal?: boolean;
  }[];
  exports: {
    name: string;
    isDefault: boolean;
    isTypeOnly: boolean;
  }[];
  
  // Metadata for advanced analysis
  isEntryPoint: boolean;
  isTestEntry: boolean;
  isConfigEntry: boolean;
  isPackageExport: boolean;
  isBarrel?: boolean;
}

export interface DependencyGraph {
  nodes: Map<string, DependencyNode>;
  getNeighbors(filePath: string): string[];
}

export interface Analyzer {
  name: string;
  analyze(context: AnalysisContext, graph: DependencyGraph): Promise<Finding[]>;
}

// --- Complexity Metrics (Phase 0.4) ---

export interface ComplexityFunction {
  name: string;
  file: string;
  line: number;
  complexity: number;
  parameters: number;
  async: boolean;
  generator: boolean;
  className?: string;
}

export interface ComplexityFileResult {
  file: string;
  functions: ComplexityFunction[];
  classes: number;
  logicalLines: number;
}

export interface ComplexityResult {
  files: ComplexityFileResult[];
  summary: {
    totalFunctions: number;
    totalClasses: number;
    totalLines: number;
    averageFunctionComplexity: number;
    maxFunctionComplexity: number;
  };
}

// --- Git Analysis (Phase 0.4) ---

export interface GitChangedFile {
  path: string;
  status: "added" | "modified" | "deleted" | "renamed";
  additions: number;
  deletions: number;
  oldPath?: string;
}

export interface GitAnalysisResult {
  isRepository: boolean;
  branch?: string;
  commit?: string;
  changedFiles: GitChangedFile[];
  summary: {
    filesChanged: number;
    linesAdded: number;
    linesDeleted: number;
  };
}

