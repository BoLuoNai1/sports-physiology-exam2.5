$ErrorActionPreference = "Stop"

$runtimeNode = "C:\Users\MECHREVO\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
$localNode = Get-Command node -ErrorAction SilentlyContinue

if (Test-Path $runtimeNode) {
  & $runtimeNode ".\tools\serve.js" 4173
} elseif ($localNode) {
  & $localNode.Source ".\tools\serve.js" 4173
} else {
  Write-Host "没有找到 Node.js，无法启动手机/平板访问服务。"
  Write-Host "仍可在电脑上直接打开 index.html。"
}
