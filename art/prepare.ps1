param(
    [string]$Blender = "$env:ProgramFiles\Blender Foundation\Blender 5.1\blender.exe",
    [string]$Archive
)
$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
if (!(Test-Path -LiteralPath $Blender -PathType Leaf)) {
    $Blender=(Get-Command blender.exe -CommandType Application).Source
}
$work=Join-Path $root '.tmp'
New-Item -ItemType Directory -Path $work -Force | Out-Null
$version='human-base-meshes-bundle-v1.4.1'
if (!$Archive) {
    $Archive=Join-Path $work 'reference.zip'
    if (!(Test-Path -LiteralPath $Archive)) {
        Invoke-WebRequest -Uri "https://mirror.blender.org/demo/asset-bundles/human-base-meshes/$version.zip" -OutFile $Archive
    }
}
$digest='811F43ACCBB31A88266D932F8F5563B2D13586FCA0BA2693AAD1F5FE582B3515'
if ((Get-FileHash -LiteralPath $Archive -Algorithm SHA256).Hash -ne $digest) {
    throw 'Unexpected base mesh archive hash'
}
$mesh="$version/human_base_meshes_bundle.blend"
tar.exe -xf $Archive -C $work $mesh
if ($LASTEXITCODE -ne 0) {throw 'Could not extract the reference mesh'}
& $Blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python (Join-Path $PSScriptRoot 'build_shoppers.py') -- (Join-Path $work $mesh)
if ($LASTEXITCODE -ne 0) {throw 'Blender export failed'}
