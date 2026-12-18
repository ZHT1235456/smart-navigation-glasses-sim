# Pinned Windows x64 CPU runtime and local language model. Downloads stay
# in the project cache. Only the verified inference files are distributed.
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$cache=Join-Path $root '.tmp'
$runtime=Join-Path $root 'local-ai'
New-Item -ItemType Directory -Force -Path $runtime,$cache | Out-Null
function Get-VerifiedFile {
    param([string]$Filename,[string]$Source,[string]$Digest)
    $target=Join-Path $cache $Filename
    if (!(Test-Path -LiteralPath $target -PathType Leaf) -or
          (Get-FileHash -Algorithm SHA256 -LiteralPath $target).Hash -ne $Digest) {
        & curl.exe --fail --show-error --location --retry 3 --connect-timeout 20 --output $target $Source
        if($LASTEXITCODE -ne 0){ throw "Download failed for $Filename" }
        if((Get-FileHash -Algorithm SHA256 -LiteralPath $target).Hash -ne $Digest){
            throw "Unexpected SHA-256 for $Filename"
        }
    }
    return $target
}
$tag='b13398'
$zip=Get-VerifiedFile 'llama-win-x64.zip' "https://github.com/ggml-org/llama.cpp/releases/download/$tag/llama-$tag-bin-win-cpu-x64.zip" '95f0579ef6c14da80ae8d54ca2035a6785383c602e8261d2c0db1642ed9fe9c1'
$llama=Get-VerifiedFile 'LICENSE-llama.cpp' "https://raw.githubusercontent.com/ggml-org/llama.cpp/$tag/LICENSE" '94f29bbed6a22c35b992c5c6ebf0e7c92f13b836b90f36f461c9cf2f0f1d010d'
$license=Get-VerifiedFile 'LICENSE-Qwen' 'https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/90862c4b9d2787eaed51d12237eafdfe7c5f6077/LICENSE' '5de36594c10839788a8c589443a8ef9d8b8d17c65a1b5807206ae037fc36c6bd'
$weights=Get-VerifiedFile 'actor-q4.gguf' 'https://huggingface.co/unsloth/Qwen3-1.7B-GGUF/resolve/d7f544eead698dbd1f15126ef60b45a1e1933222/Qwen3-1.7B-Q4_K_M.gguf?download=true' 'b139949c5bd74937ad8ed8c8cf3d9ffb1e99c866c823204dc42c0d91fa181897'
$extracted=Join-Path $cache 'llama-cpu'
Expand-Archive -LiteralPath $zip -DestinationPath $extracted -Force
Get-ChildItem -LiteralPath $extracted -File | Where-Object {
    $_.Name -match '^(ggml(-base|-cpu-[a-z0-9]+)?|libomp|llama|llama-common|llama-completion-impl|mtmd)\.dll$|^llama-completion\.exe$|^LICENSE-LLVM-OpenMP$'
} | Copy-Item -Destination $runtime -Force
Copy-Item -LiteralPath $llama,$license,$weights -Destination $runtime -Force
Write-Output 'Verified and installed the local NPC runtime.'
