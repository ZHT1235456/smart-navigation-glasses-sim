# Validate before copying. Stage only the 26 expected files, never a
# user-added cache, configuration or prompt history.
param([Parameter(Mandatory=$true)][string]$Destination)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$manifest = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'npc-files.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$kit = Join-Path $root 'local-ai'
foreach ($entry in $manifest.PSObject.Properties) {
    $file = Join-Path $kit $entry.Name
    if ($entry.Name -ne [IO.Path]::GetFileName($entry.Name) -or
        !(Test-Path -LiteralPath $file -PathType Leaf) -or
        (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $entry.Value) {
        throw "Missing or modified model file $($entry.Name). Run npm run setup:npc."
    }
}
$output = Join-Path $Destination 'local-ai'
New-Item -ItemType Directory -Path $output -Force | Out-Null
foreach ($entry in $manifest.PSObject.Properties) {
    $to = Join-Path $output $entry.Name
    if (!(Test-Path -LiteralPath $to -PathType Leaf) -or
         (Get-FileHash -LiteralPath $to -Algorithm SHA256).Hash -ne $entry.Value) {
        Copy-Item -LiteralPath (Join-Path $kit $entry.Name) -Destination $to -Force
    }
    Get-Item -LiteralPath $to
}
