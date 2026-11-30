# SANTI NEXUS - Script de Diagnostico CMO
# Ejecutar en PowerShell en el PC de Wyse
# Encuentra el archivo exacto que renderiza el tab CMO

$BASE = "C:\Users\Wyse\Desktop\J-L-Sentinel-AI\05_Respaldo_Codigo\Intelligent-Patrols"

Write-Host ""
Write-Host "=============================================="
Write-Host "  SANTI NEXUS - Diagnostico CMO"
Write-Host "=============================================="
Write-Host ""

# 1) Encontrar todos los archivos relacionados con CMO
Write-Host "[1] Buscando archivos CMO/Command/Mando..."
Get-ChildItem -Path $BASE -Recurse -Include "*.tsx","*.ts","*.jsx","*.js" |
  Where-Object { $_.Name -match "Command|Mando|CMO|cmo" } |
  ForEach-Object { Write-Host "  ARCHIVO: $($_.FullName)" }

Write-Host ""
Write-Host "[2] Buscando referencias a CommandView en src..."
Get-ChildItem -Path "$BASE\src" -Recurse -Include "*.tsx","*.ts","*.jsx","*.js" |
  Select-String -Pattern "CommandView|command-view|cmo|CMO" -SimpleMatch |
  Select-Object FileName, LineNumber, Line |
  ForEach-Object { Write-Host "  $($_.FileName):$($_.LineNumber) => $($_.Line.Trim())" }

Write-Host ""
Write-Host "[3] Revisando App.tsx o App.jsx..."
$appFile = Get-ChildItem -Path "$BASE\src" -Recurse -Include "App.tsx","App.jsx","App.ts" | Select-Object -First 1
if ($appFile) {
    Write-Host "  Encontrado: $($appFile.FullName)"
    Get-Content $appFile.FullName | Select-String "cmo|CMO|Command|Mando|tab|Tab|route|Route" |
      ForEach-Object { Write-Host "  Linea $($_.LineNumber): $($_.Line.Trim())" }
} else {
    Write-Host "  No se encontro App.tsx"
}

Write-Host ""
Write-Host "[4] Estructura src/components..."
if (Test-Path "$BASE\src\components") {
    Get-ChildItem "$BASE\src\components" | ForEach-Object { Write-Host "  $($_.Name)" }
} else {
    Write-Host "  Directorio src\components NO existe"
    Write-Host "  Revisando estructura src..."
    if (Test-Path "$BASE\src") {
        Get-ChildItem "$BASE\src" -Recurse -Include "*.tsx" | ForEach-Object { Write-Host "  $($_.FullName)" }
    }
}

Write-Host ""
Write-Host "[5] Revisando Intelligent-Patrols raiz (archivos .tsx)..."
Get-ChildItem -Path $BASE -Maxdepth 1 -Include "*.tsx","*.jsx" -File |
  ForEach-Object { Write-Host "  $($_.Name)" }

Write-Host ""
Write-Host "[6] Limpiando cache Vite..."
$cacheDir = "$BASE\node_modules\.vite"
if (Test-Path $cacheDir) {
    Remove-Item -Path $cacheDir -Recurse -Force
    Write-Host "  Cache Vite eliminada: $cacheDir"
} else {
    Write-Host "  No hay cache Vite en $cacheDir"
}

Write-Host ""
Write-Host "=============================================="
Write-Host "  Copia y pega la salida de arriba"
Write-Host "  para que podamos identificar el archivo"
Write-Host "=============================================="
