param(
  [string]$Version = "dev"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$ReleaseDir = Join-Path $RepoRoot "release\win-x64"
$ZipPath = Join-Path $RepoRoot "release\Financeiro-win-x64-$Version.zip"
$ApiWwwRoot = Join-Path $RepoRoot "backend\src\Financeiro.Api\wwwroot"

Write-Host "1/4 Compilando frontend (client/dist)..." -ForegroundColor Cyan
Push-Location $RepoRoot
try {
  npm run build --workspace=client
  if ($LASTEXITCODE -ne 0) { throw "Falha ao compilar o frontend." }

  Write-Host "2/4 Publicando executavel unico Windows (Financeiro.exe)..." -ForegroundColor Cyan
  if (Test-Path $ReleaseDir) { Remove-Item -Recurse -Force $ReleaseDir }
  New-Item -ItemType Directory -Force -Path $ReleaseDir | Out-Null

  dotnet publish "backend/src/Financeiro.Tray/Financeiro.Tray.csproj" `
    -c Release `
    -r win-x64 `
    --self-contained true `
    -p:PublishSingleFile=true `
    -p:IncludeNativeLibrariesForSelfExtract=true `
    -p:PublishTrimmed=false `
    -o $ReleaseDir
  if ($LASTEXITCODE -ne 0) { throw "Falha ao publicar Financeiro.Tray." }

  Write-Host "3/4 Copiando frontend estatico (wwwroot/) e LEIA-ME..." -ForegroundColor Cyan
  $OutWwwRoot = Join-Path $ReleaseDir "wwwroot"
  if (Test-Path $OutWwwRoot) { Remove-Item -Recurse -Force $OutWwwRoot }
  Copy-Item -Recurse -Force (Join-Path $RepoRoot "client\dist") $OutWwwRoot

  @"
Financeiro Pessoal (Local) — Windows

COMO USAR:
1. Extraia esta pasta em qualquer lugar (ex.: Documentos\Financeiro).
2. De duplo clique em Financeiro.exe.
   - Se aparecer o aviso azul do Windows SmartScreen, clique em "Mais informacoes" -> "Executar assim mesmo".
3. O navegador abrira automaticamente em http://localhost:3000.
4. Mesmo se voce fechar o navegador, o app continua ativo perto do relogio (System Tray).
   - Clique com o botao direito no icone verde "F" para: Abrir, Fazer backup, Abrir pasta de dados, Iniciar com o Windows ou Sair.

SEUS DADOS:
- Todos os seus dados ficam salvos localmente em data\financeiro.db (ao lado do Financeiro.exe).
- Backups automaticos ficam em data\backups\.
- Para atualizar para uma nova versao, substitua apenas Financeiro.exe e a pasta wwwroot/, mantendo a pasta data/.
"@ | Set-Content -Path (Join-Path $ReleaseDir "LEIA-ME.txt") -Encoding UTF8

  # Garante que nunca exista dado pessoal ou .env no pacote de release.
  foreach ($forbidden in @(".env", "data")) {
    $target = Join-Path $ReleaseDir $forbidden
    if (Test-Path $target) { Remove-Item -Recurse -Force $target }
  }
  if (Test-Path $ApiWwwRoot) { Remove-Item -Recurse -Force $ApiWwwRoot }

  Write-Host "4/4 Gerando arquivo ZIP..." -ForegroundColor Cyan
  if (Test-Path $ZipPath) { Remove-Item -Force $ZipPath }
  Compress-Archive -Path (Join-Path $ReleaseDir "*") -DestinationPath $ZipPath

  Write-Host "Pronto! Pacote criado em: $ZipPath" -ForegroundColor Green
}
finally {
  Pop-Location
}
