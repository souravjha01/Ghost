# 👻 Ghost: Development Roadmap

Ghost is scheduled for development in sequential, logical phases:

## Phase 1: Project Foundation (Completed)
- Set up ESM TypeScript project structure, `tsconfig`, and build configurations.
- Configure ESLint, Prettier, and Vitest.
- Define core engine models, contracts, and interfaces.
- Build the minimal Ink-based CLI entry point confirming execution and setup.

## Phase 2: Directory Scanning Engine
- Implement the recursive scanner.
- Integrate fast `.gitignore` matching to respect local workspace patterns.
- Add unit/fixture testing for repository scans.

## Phase 3: AST Parser & Resolver
- Leverage TS Compiler API to parse modules.
- Track imports, exports, dynamic syntax, and local references.
- Resolve import specifiers to exact system targets.

## Phase 4: Dependency Graph Assembly
- Map modular files as Nodes.
- Map unresolved/resolved imports as directed Edges.
- Provide cyclic detection primitives and traversal algorithms.

## Phase 5: Core Analyzers
- **Unused Files:** Identify unreferenced tree nodes.
- **Unused Exports:** Identify unreferenced symbol definitions.
- **Circular Dependencies:** Detect circular paths using depth-first search.
- **Unused Dependencies:** Match package imports against `package.json` dependencies.

## Phase 6: Confidence Scoring Heuristics
- Evaluate analysis dynamic behaviors (reflection, evaluators, wildcards).
- Quantify certainty as High, Medium, or Low scores.

## Phase 7: JSON & Text Formatters
- Formulate JSON serializers for stdout stream.
- Design textual, human-friendly terminal report logs.

## Phase 8: Interactive Ink Terminal Interface
- Implement visual parsing states, loading indicators, and summary metrics using React/Ink components.
