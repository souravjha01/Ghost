import ts from 'typescript';
import { ParserError } from '../errors/index.js';
import { ParsedFile, SourceFile, ImportInfo, ExportInfo, DeclarationInfo } from '../models/types.js';
import { ComplexityAnalyzer } from '../complexity/index.js';

export interface ParserOptions {
  compilerOptions?: Record<string, unknown>;
  computeComplexity?: boolean;
}

export interface Parser {
  parse(file: SourceFile, content: string, options?: ParserOptions): Promise<ParsedFile>;
}

export class TypeScriptParser implements Parser {
  async parse(file: SourceFile, content: string, options?: ParserOptions): Promise<ParsedFile> {
    try {
      const sourceFile = ts.createSourceFile(
        file.absolutePath,
        content,
        ts.ScriptTarget.Latest,
        true,
        file.extension.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
      );

      const imports: ImportInfo[] = [];
      const exports: ExportInfo[] = [];
      const declarations: DeclarationInfo[] = [];

      const visit = (node: ts.Node) => {
        // --- Declarations ---
        if (ts.isFunctionDeclaration(node) && node.name) {
          declarations.push({ name: node.name.text, kind: 'function' });
        } else if (ts.isClassDeclaration(node) && node.name) {
          declarations.push({ name: node.name.text, kind: 'class' });
        } else if (ts.isVariableStatement(node)) {
          for (const dec of node.declarationList.declarations) {
            if (ts.isIdentifier(dec.name)) {
              declarations.push({ name: dec.name.text, kind: 'variable' });
            }
          }
        } else if (ts.isInterfaceDeclaration(node)) {
          declarations.push({ name: node.name.text, kind: 'interface' });
        } else if (ts.isTypeAliasDeclaration(node)) {
          declarations.push({ name: node.name.text, kind: 'type' });
        } else if (ts.isEnumDeclaration(node)) {
          declarations.push({ name: node.name.text, kind: 'enum' });
        }

        // --- Imports ---
        if (ts.isImportDeclaration(node)) {
          if (ts.isStringLiteral(node.moduleSpecifier)) {
            const source = node.moduleSpecifier.text;
            const importedNames: string[] = [];
            let isDefault = false;
            let isNamespace = false;
            let isTypeOnly = false;

            if (node.importClause) {
              if (node.importClause.isTypeOnly) {
                isTypeOnly = true;
              }
              if (node.importClause.name) {
                isDefault = true;
                importedNames.push('default');
              }
              if (node.importClause.namedBindings) {
                if (ts.isNamespaceImport(node.importClause.namedBindings)) {
                  isNamespace = true;
                  importedNames.push('*');
                } else if (ts.isNamedImports(node.importClause.namedBindings)) {
                  for (const specifier of node.importClause.namedBindings.elements) {
                    if (!isTypeOnly && specifier.isTypeOnly) {
                      // Some are type only, but we flag if ANY is not type-only,
                      // or we could flag the whole import as type-only if ALL are.
                      // For MVP, we'll just track if the whole statement is type-only.
                    }
                    importedNames.push(specifier.propertyName?.text || specifier.name.text);
                  }
                }
              }
            }
            imports.push({
              source,
              kind: 'static',
              importedNames,
              isDefaultImport: isDefault,
              isNamespaceImport: isNamespace,
              isTypeOnly,
            });
          }
        } else if (
          ts.isCallExpression(node) &&
          node.expression.kind === ts.SyntaxKind.ImportKeyword &&
          node.arguments.length > 0 &&
          ts.isStringLiteral(node.arguments[0])
        ) {
          // Dynamic import('...')
          imports.push({
            source: node.arguments[0].text,
            kind: 'dynamic',
            importedNames: [],
          });
        } else if (
          ts.isCallExpression(node) &&
          ts.isIdentifier(node.expression) &&
          node.expression.text === 'require' &&
          node.arguments.length > 0 &&
          ts.isStringLiteral(node.arguments[0])
        ) {
          // require('...')
          imports.push({
            source: node.arguments[0].text,
            kind: 'require',
            importedNames: [],
          });
        }

        // --- Exports ---
        const modifiers = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
        const isExportNode = modifiers?.some((m: ts.Modifier) => m.kind === ts.SyntaxKind.ExportKeyword);
        const isDefaultExport = modifiers?.some((m: ts.Modifier) => m.kind === ts.SyntaxKind.DefaultKeyword);

        if (ts.isExportDeclaration(node)) {
          // export { x, y } from './foo'
          // export * from './foo'
          let source: string | undefined = undefined;
          let isNamespaceExport = false;
          const exportedNames: string[] = [];
          
          if (node.exportClause && ts.isNamedExports(node.exportClause)) {
            for (const specifier of node.exportClause.elements) {
              exportedNames.push(specifier.name.text);
            }
          } else if (!node.exportClause) {
            isNamespaceExport = true;
            exportedNames.push('*');
          }
          
          if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
            source = node.moduleSpecifier.text;
            
            // Since it's a re-export, it also counts as an import from the source
            const importedNames: string[] = [];
            if (node.exportClause && ts.isNamedExports(node.exportClause)) {
              for (const specifier of node.exportClause.elements) {
                // If it's `export { a as b }`, we import `a`
                importedNames.push(specifier.propertyName?.text || specifier.name.text);
              }
            } else if (!node.exportClause) {
              importedNames.push('*');
            }
            
            imports.push({
              source,
              kind: 'static',
              importedNames,
              isNamespaceImport: isNamespaceExport,
            });
          }
          
          if (isNamespaceExport) {
            exports.push({
              name: '*',
              kind: 'namespace',
              isDefault: false,
              source,
            });
          } else {
            for (const name of exportedNames) {
              exports.push({
                name,
                kind: 'named',
                isDefault: false,
                source,
              });
            }
          }
        } else if (ts.isExportAssignment(node)) {
          // export default x;
          exports.push({
            name: 'default',
            kind: 'assignment',
            isDefault: true,
          });
        } else if (isExportNode) {
          if (ts.isFunctionDeclaration(node) && node.name) {
            exports.push({ name: node.name.text, kind: 'function', isDefault: !!isDefaultExport });
          } else if (ts.isClassDeclaration(node) && node.name) {
            exports.push({ name: node.name.text, kind: 'class', isDefault: !!isDefaultExport });
          } else if (ts.isVariableStatement(node)) {
            for (const dec of node.declarationList.declarations) {
              if (ts.isIdentifier(dec.name)) {
                exports.push({ name: dec.name.text, kind: 'variable', isDefault: false });
              }
            }
          } else if (ts.isInterfaceDeclaration(node)) {
            exports.push({ name: node.name.text, kind: 'interface', isDefault: false });
          } else if (ts.isTypeAliasDeclaration(node)) {
            exports.push({ name: node.name.text, kind: 'type', isDefault: false });
          } else if (ts.isEnumDeclaration(node)) {
            exports.push({ name: node.name.text, kind: 'enum', isDefault: false });
          }
        }

        ts.forEachChild(node, visit);
      };

      ts.forEachChild(sourceFile, visit);

      let complexity;
      if (options?.computeComplexity) {
        const complexityAnalyzer = new ComplexityAnalyzer();
        complexity = complexityAnalyzer.analyze(sourceFile);
      }

      return {
        file,
        imports,
        exports,
        declarations,
        complexity,
      };
    } catch (error: unknown) {
      throw new ParserError(
        error instanceof Error ? error.message : 'Unknown parsing error',
        file.absolutePath
      );
    }
  }
}
