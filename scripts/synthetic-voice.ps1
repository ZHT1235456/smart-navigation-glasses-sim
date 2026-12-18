﻿$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
$zh=[cultureinfo]'zh-CN'
$voice.SelectVoice(($voice.GetInstalledVoices($zh) | Where-Object Enabled | Select-Object -First 1).VoiceInfo.Name)
$format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
$folder=Join-Path (Split-Path -Parent $PSScriptRoot) 'tests/fixtures/mandarin'
$words = Get-Content -LiteralPath (Join-Path $folder 'phrases.txt') -Encoding UTF8
$n = 0
try {
foreach($text in $words){
    $path=Join-Path $folder ("cn"+$n+".wav")
    $voice.SetOutputToWaveFile($path,$format)
    $prompt=[System.Speech.Synthesis.PromptBuilder]::new($zh)
    $prompt.AppendBreak([TimeSpan]::FromMilliseconds(420))
    $prompt.AppendText($text)
    $prompt.AppendBreak([TimeSpan]::FromMilliseconds(920))
    $voice.Speak($prompt)
    $voice.SetOutputToNull()
    $n++
}
} finally {$voice.Dispose()}
Write-Output "synthetic $n"
