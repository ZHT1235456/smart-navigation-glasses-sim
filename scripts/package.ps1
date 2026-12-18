# Run after npm run release on Windows. No profile, cache, or build output is put into the source archive.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$release = Join-Path $root '发布版'
$title = (Get-Content -LiteralPath (Join-Path $root 'src-tauri/tauri.conf.json') -Raw -Encoding UTF8 | ConvertFrom-Json).mainBinaryName
if (!$title -or $title.IndexOfAny([IO.Path]::GetInvalidFileNameChars()) -ge 0) { throw 'Invalid application name' }
New-Item -ItemType Directory -Path $release -Force | Out-Null
$binary = "$title.exe"
$built = Join-Path $root "src-tauri/target/release/$binary"
Copy-Item -LiteralPath $built -Destination $release -Force
$kit = @(& (Join-Path $PSScriptRoot 'stage-npc.ps1') -Destination $release)
foreach ($doc in '第三方声明.txt','使用说明.txt') {
    $content = [IO.File]::ReadAllText((Join-Path $root "docs/$doc")).Replace("`r`n","`n").Replace("`n","`r`n")
    [IO.File]::WriteAllText((Join-Path $release $doc), $content, [Text.UTF8Encoding]::new($true))
}

function New-VerifiedArchive {
    param([string]$Base, [string]$Name, [System.IO.FileInfo[]]$Files)
    if ($Name -ne [IO.Path]::GetFileName($Name)) { throw 'Invalid archive name' }
    $finalPath = Join-Path $release $Name
    # Only publish the archive after a successful read-back of every entry.
    $path = Join-Path $release ('.build-' + [Guid]::NewGuid().ToString('N') + '.tmp')
    try {
        $entries = @{}
        $zipStream = [IO.File]::Open($path, [IO.FileMode]::CreateNew, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
        try {
            $zip = [IO.Compression.ZipArchive]::new($zipStream, [IO.Compression.ZipArchiveMode]::Create, $true, [Text.Encoding]::UTF8)
            try {
                foreach ($file in $Files) {
                    if (!$file.FullName.StartsWith($Base + '\', [StringComparison]::OrdinalIgnoreCase) -or
                        ($file.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw "Unexpected file $file" }
                    $entry = $file.FullName.Substring($Base.Length + 1).Replace('\','/')
                    if ($entries.ContainsKey($entry)) { throw "Duplicate $entry" }
                    $entries[$entry] = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
                    $method = if ($file.Extension -eq '.gguf') { [IO.Compression.CompressionLevel]::NoCompression } else { [IO.Compression.CompressionLevel]::Optimal }
                    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $file.FullName, $entry, $method) | Out-Null
                }
            } finally { $zip.Dispose() }
        } finally { $zipStream.Dispose() }
        $archive = [IO.Compression.ZipFile]::OpenRead($path)
        try {
            if ($archive.Entries.Count -ne $entries.Count) { throw 'Archive count mismatch' }
            foreach ($item in $archive.Entries) {
                $reader = $item.Open()
                try { $digest = (Get-FileHash -InputStream $reader -Algorithm SHA256).Hash }
                finally { $reader.Dispose() }
                if ($digest -ne $entries[$item.FullName]) { throw "Bad entry $($item.FullName)" }
            }
        } finally { $archive.Dispose() }
        Move-Item -LiteralPath $path -Destination $finalPath -Force
    } finally {
        if (Test-Path -LiteralPath $path -PathType Leaf) { Remove-Item -LiteralPath $path -Force }
    }
    Write-Host "Verified $($entries.Count) files in $Name"
}

& node.exe (Join-Path $PSScriptRoot 'build-comparison.mjs') | Out-Host
if ($LASTEXITCODE -ne 0) { throw 'Comparison viewer generation failed' }

& node.exe (Join-Path $PSScriptRoot 'build-signs.mjs') | Out-Host
if ($LASTEXITCODE -ne 0) { throw 'Sign catalogue generation failed' }

$source = @(
    foreach ($path in 'README.md','.gitignore','index.html','package.json','package-lock.json','playwright.config.ts','vite.config.ts','tsconfig.json',
                      'src-tauri/Cargo.lock','src-tauri/Cargo.toml','src-tauri/build.rs','src-tauri/tauri.conf.json') {
        Get-Item -LiteralPath (Join-Path $root $path) -Force
    }
    foreach ($dir in 'src','tests','public','docs','art','reports','scripts','src-tauri/src','src-tauri/icons','src-tauri/capabilities') {
        Get-ChildItem -LiteralPath (Join-Path $root $dir) -Recurse -File |
            Where-Object { $_.Name -notlike '*.blend[0-9]*' -and $_.Extension -notin '.log','.tmp','.pyc' }
    }
)
$portable = @(
    foreach ($file in $binary,'使用说明.txt','第三方声明.txt') { Get-Item -LiteralPath (Join-Path $release $file) }
    $kit
)
New-VerifiedArchive -Base $root -Name "$title-源码.zip" -Files $source
New-VerifiedArchive -Base $release -Name "$title-Windows-x64.zip" -Files $portable
$hashes = @(
    foreach ($file in $binary, "$title-源码.zip", "$title-Windows-x64.zip", '第一人称导航演示.mp4','离线听写与路线确认.mp4','景物问路与自动记忆.mp4','行人与店面近景.mp4','游乐与对话演示.mp4','人脸动态近景.mp4','发型动态近景.mp4','发型与商场对照.html',
                      '水族馆导览与水下观测.mp4','导游铠甲与披风.mp4','商标与店招.html') {
        $path = Join-Path $release $file
        if (Test-Path -LiteralPath $path -PathType Leaf) {
            $hash = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
            "$hash  $file"
        }
    }
)
[IO.File]::WriteAllLines((Join-Path $release 'SHA256.txt'), [string[]]$hashes, [Text.UTF8Encoding]::new($false))
