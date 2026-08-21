$ErrorActionPreference = 'Stop'

Write-Host "1. Building and Packing..."
npm run build
npm pack

Write-Host "2. Globally installing..."
npm install -g ./ghost-analyzer-0.1.0.tgz

Write-Host "3. Verifying global installation..."
npm list -g --depth=0
where.exe ghost

Write-Host "4. Testing basic commands..."
ghost --version
ghost --help

Write-Host "5. Creating temporary external project..."
$TempDir = Join-Path $env:TEMP "ghost-test-project"
if (Test-Path $TempDir) { Remove-Item -Recurse -Force $TempDir }
New-Item -ItemType Directory -Path $TempDir | Out-Null
Set-Location $TempDir

Set-Content -Path "package.json" -Value '{"name":"test-proj","version":"1.0.0","dependencies":{"lodash":"1.0.0"}}'
New-Item -ItemType Directory -Path "src" | Out-Null
Set-Content -Path "src/index.ts" -Value "export const a = 1;"

Write-Host "6. Running ghost globally on external project..."
ghost
ghost --json

Write-Host "7. Uninstalling globally..."
npm uninstall -g ghost-analyzer

Write-Host "8. Verifying uninstallation..."
try {
  where.exe ghost
  Write-Host "ERROR: ghost is still available!"
  exit 1
} catch {
  Write-Host "Successfully uninstalled (where.exe returned non-zero as expected)."
}

Write-Host "SMOKE TEST PASSED"
