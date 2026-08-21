import { describe, it, expect } from 'vitest';
import { ComplexityAnalyzer } from '../src/core/complexity/index.js';
import ts from 'typescript';

describe('ComplexityAnalyzer', () => {
  it('computes complexity correctly', () => {
    const code = `
      function simple() {
        return 1;
      }

      class MyClass {
        complexMethod(a: number) {
          if (a > 10) {
            for (let i = 0; i < a; i++) {
              if (i % 2 === 0) {
                console.log(i);
              }
            }
          } else if (a < 0) {
            return -1;
          } else {
            switch (a) {
              case 1: break;
              case 2: break;
            }
          }
          return a && true || false;
        }
      }

      const arrow = async () => {
        try {
          await Promise.resolve();
        } catch (e) {
          console.error(e);
        }
      };
    `;

    const sourceFile = ts.createSourceFile('test.ts', code, ts.ScriptTarget.Latest, true);
    const analyzer = new ComplexityAnalyzer();
    const result = analyzer.analyze(sourceFile);

    expect(result.classes).toBe(1);
    expect(result.functions.length).toBe(3);

    const simple = result.functions.find(f => f.name === 'simple');
    expect(simple?.complexity).toBe(1);

    const complex = result.functions.find(f => f.name === 'complexMethod');
    // base (1) + if (1) + for (1) + if (1) + if(else if) (1) + case (1) + case (1) + && (1) + || (1) = 9
    expect(complex?.complexity).toBe(9);
    expect(complex?.className).toBe('MyClass');

    const arr = result.functions.find(f => f.name === 'arrow');
    // base (1) + catch (1) = 2
    expect(arr?.complexity).toBe(2);
    expect(arr?.async).toBe(true);
  });
});
