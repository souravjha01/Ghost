# 👻 Ghost: Architecture Guide

This document outlines the design decisions and architectural components of Ghost.

## Decoupled Design Principle

Ghost's primary design goal is complete separation of the **Core Analysis Engine** from the **CLI presentation layer**. The core engine must have zero dependencies on:
- Interactive UI libraries (`ink`, `react`, etc.)
- Output formats or terminal styles (`chalk`, custom printers)
- Parameter parsing options (`process.argv`, parser frameworks)

This decoupling guarantees that the static-analysis engine can be packaged as a standalone library and reused by the future **CodeDNA** project.

## Theoretical Architecture Flow

The execution proceeds sequentially through the following pipeline:

```
CLI Parser / Arguments
↓ (Config & Dir)
Core Analysis Pipeline
↓
Scanner             (Recursively identifies files to analyze)
↓
Parser              (Extracts AST and imports/exports using TS Compiler API)
↓
Resolver            (Maps module import specifiers to exact file paths)
↓
Dependency Graph    (Assembles nodes and directional import edges)
↓
Analyzers           (Runs detection passes for dead files, exports, circulars)
↓
Confidence Engine   (Heuristically downgrades certainty on dynamic files)
↓
Findings Data       (Raw, serializable JSON-compatible data array)
↓ (JSON/Raw)
CLI Renderers       (Ink-based interactive layout or pure JSON stream)
```

### Core Architecture Components

1. **Scanner (`src/core/scanner/`):** Traverses the repository from the target root directory. Respects `.gitignore` rules and matches search patterns.
2. **Parser (`src/core/parser/`):** Generates and traverses Abstract Syntax Trees (AST) using TypeScript's Compiler API, identifying import specifiers, dynamic imports, export symbols, and local usages.
3. **Resolver (`src/core/resolver/`):** Resolves module specifiers (e.g. `../utils`, `@/components/Button`, `lodash`) to physical file system locations or external packages.
4. **Dependency Graph (`src/core/graph/`):** Maintains a directed graph of modules (nodes) and dependencies (edges), supporting fast path traversal.
5. **Analyzers (`src/core/analyzers/`):** Pluggable analysis engines executing individual rule sets:
   - `unused-file`: Unreferenced nodes in the graph.
   - `unused-export`: Exported symbols not imported by any other module.
   - `circular-dependency`: Cylindrical import loops.
   - `unused-dependency`: Package declarations missing from the import list.
6. **Confidence Engine (`src/core/confidence/`):** Attaches confidence scores (High, Medium, Low) and explanatory reasons based on structural heuristics (e.g., if dynamic `require` or `eval` is present in a file, analysis confidence for that branch is systematically lowered).
7. **Pipeline Engine (`src/core/pipeline/`):** Orchestrates the process, starting from scanning, proceeding through parsing, graph-building, running analyzers, and generating the consolidated report.
