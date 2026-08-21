# 👻 Ghost: Development Guide

This guide describes how to set up the Ghost project, build, test, lint, and run the development environments.

## Development Setup

1. **Install Dependencies:**
   ```bash
   npm install
   ```

2. **Build the Application:**
   Compiles code to the `dist` directory:
   ```bash
   npm run build
   ```

3. **Start Watch Mode:**
   Automatically compiles TypeScript files during editing:
   ```bash
   npm run dev
   ```

4. **Run Unit Tests:**
   Runs the Vitest suite in single-run mode:
   ```bash
   npm run test
   ```
   Or run the watch suite:
   ```bash
   npm run test:watch
   ```

5. **Lint and Format Check:**
   Validate code styles and standards:
   ```bash
   npm run lint
   ```
   To check formatting:
   ```bash
   npm run format
   ```
   To auto-apply formatting:
   ```bash
   npm run format:write
   ```

6. **Static Typechecking:**
   Validate typing soundness across both CLI and Core without generating files:
   ```bash
   npm run typecheck
   ```
