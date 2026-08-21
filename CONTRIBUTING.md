# Contributing to Ghost

Thank you for your interest in contributing to Ghost!

## Coding Conventions
1. **Strict Type Safety:** Never use implicit `any`, type assertions bypass, or reflection hacks. Keep the compiler configurations strict.
2. **Layer Isolation:** Code in `src/core/` must NEVER import anything from `src/cli/` or contain CLI-specific dependencies (such as React, Ink, or chalk).
3. **Pure Logic:** Core elements must behave deterministically, returning structural findings.
4. **Writing Tests:** Every new feature or bug fix must be covered by a unit test in the `tests/` directory.

## Pull Request Guidelines
- Ensure that `npm run typecheck`, `npm run lint`, `npm run format`, and `npm run test` all pass with zero errors.
- Ensure all public APIs inside the Core engine are well-documented.
