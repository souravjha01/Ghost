export function isTestEntry(relativePath: string): boolean {
  const lower = relativePath.toLowerCase().replace(/\\/g, '/');
  
  // Test directories
  if (lower.includes('__tests__/')) {
    return true;
  }
  
  // Test file extensions
  if (
    lower.endsWith('.test.ts') || lower.endsWith('.test.tsx') || lower.endsWith('.test.js') || lower.endsWith('.test.jsx') ||
    lower.endsWith('.spec.ts') || lower.endsWith('.spec.tsx') || lower.endsWith('.spec.js') || lower.endsWith('.spec.jsx')
  ) {
    return true;
  }
  
  return false;
}

export function isConfigEntry(relativePath: string): boolean {
  const lower = relativePath.toLowerCase().replace(/\\/g, '/');
  const basename = lower.split('/').pop() || lower;
  
  // Exact common config files
  if (basename.includes('eslint.config.') || basename.includes('.eslintrc.')) return true;
  if (basename.includes('prettier.config.') || basename.includes('.prettierrc.')) return true;
  if (basename.includes('vitest.config.') || basename.includes('vite.config.')) return true;
  if (basename.includes('webpack.config.')) return true;
  if (basename.includes('rollup.config.')) return true;
  if (basename.includes('next.config.')) return true;
  if (basename.includes('nuxt.config.')) return true;
  if (basename.includes('astro.config.')) return true;
  if (basename.includes('postcss.config.')) return true;
  if (basename.includes('tailwind.config.')) return true;
  if (basename.includes('babel.config.')) return true;
  if (basename.includes('jest.config.')) return true;
  if (basename.includes('playwright.config.')) return true;
  if (basename.includes('cypress.config.')) return true;
  if (basename.includes('tsup.config.')) return true;
  if (basename.includes('commitlint.config.')) return true;
  
  return false;
}

export function isCommonEntryPoint(relativePath: string): boolean {
  const lower = relativePath.toLowerCase().replace(/\\/g, '/');
  const basename = lower.split('/').pop() || lower;
  
  if (
    basename === 'index.ts' || basename === 'index.js' || basename === 'index.tsx' || basename === 'index.jsx' ||
    basename === 'main.ts' || basename === 'main.js' || basename === 'main.tsx' || basename === 'main.jsx' ||
    basename === 'app.ts' || basename === 'app.js' || basename === 'app.tsx' || basename === 'app.jsx' ||
    basename === 'server.ts' || basename === 'server.js' || basename === 'cli.ts' || basename === 'cli.js'
  ) {
    return true;
  }
  
  return false;
}
