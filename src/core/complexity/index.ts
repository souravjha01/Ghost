import ts from 'typescript';
import { ComplexityFileResult, ComplexityFunction } from '../models/types.js';

export class ComplexityAnalyzer {
  public analyze(sourceFile: ts.SourceFile): ComplexityFileResult {
    const functions: ComplexityFunction[] = [];
    let classes = 0;
    let logicalLines = 0; // In a simple approximation, we count statements

    const getLine = (node: ts.Node) => {
      const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
      return line + 1;
    };

    let currentFunction: ComplexityFunction | null = null;
    let currentClassName: string | undefined = undefined;

    const visit = (node: ts.Node) => {
      // Basic statement counting as logical lines
      if (ts.isStatement(node) && !ts.isBlock(node)) {
        logicalLines++;
      }

      if (ts.isClassDeclaration(node)) {
        classes++;
        const prevClass = currentClassName;
        currentClassName = node.name?.text || 'AnonymousClass';
        ts.forEachChild(node, visit);
        currentClassName = prevClass;
        return;
      }

      const isFunctionNode = 
        ts.isFunctionDeclaration(node) || 
        ts.isMethodDeclaration(node) || 
        ts.isArrowFunction(node) || 
        ts.isFunctionExpression(node);

      if (isFunctionNode) {
        let name = 'anonymous';
        if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isFunctionExpression(node)) {
          if (node.name) {
            if (ts.isIdentifier(node.name)) {
              name = node.name.text;
            } else {
              name = node.name.getText(sourceFile);
            }
          }
        } else if (ts.isArrowFunction(node) && node.parent && ts.isVariableDeclaration(node.parent) && ts.isIdentifier(node.parent.name)) {
          name = node.parent.name.text; // get name from variable
        }

        const prevFunction = currentFunction;
        
        let isAsync = false;
        let isGenerator = false;
        if (node.modifiers) {
          isAsync = node.modifiers.some(m => m.kind === ts.SyntaxKind.AsyncKeyword);
        }
        
        const funcNode = node as ts.FunctionDeclaration | ts.MethodDeclaration | ts.FunctionExpression | ts.ArrowFunction;
        if ('asteriskToken' in funcNode && funcNode.asteriskToken) {
          isGenerator = true;
        }

        currentFunction = {
          name,
          file: sourceFile.fileName,
          line: getLine(node),
          complexity: 1, // Base complexity
          parameters: funcNode.parameters ? funcNode.parameters.length : 0,
          async: isAsync,
          generator: isGenerator,
          className: currentClassName,
        };
        
        functions.push(currentFunction);
        
        ts.forEachChild(node, visit);
        
        currentFunction = prevFunction;
        return;
      }

      // If we are inside a function, increment its complexity for branching
      if (currentFunction) {
        if (
          ts.isIfStatement(node) ||
          ts.isForStatement(node) ||
          ts.isForInStatement(node) ||
          ts.isForOfStatement(node) ||
          ts.isWhileStatement(node) ||
          ts.isDoStatement(node) ||
          ts.isCaseClause(node) ||
          ts.isCatchClause(node) ||
          ts.isConditionalExpression(node)
        ) {
          currentFunction.complexity++;
        }

        if (ts.isBinaryExpression(node)) {
          const kind = node.operatorToken.kind;
          if (
            kind === ts.SyntaxKind.AmpersandAmpersandToken ||
            kind === ts.SyntaxKind.BarBarToken ||
            kind === ts.SyntaxKind.QuestionQuestionToken
          ) {
            currentFunction.complexity++;
          }
        }
      }

      ts.forEachChild(node, visit);
    };

    ts.forEachChild(sourceFile, visit);

    return {
      file: sourceFile.fileName,
      functions,
      classes,
      logicalLines
    };
  }
}
