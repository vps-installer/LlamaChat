$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot '..'
$staging = Join-Path ([System.IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString())
$voice = Join-Path $root 'resources/voice'
New-Item -ItemType Directory -Force $staging, $voice | Out-Null

function Save-VerifiedFile($Url, $Path, $Sha256) {
  Invoke-WebRequest -Uri $Url -OutFile $Path
  if ((Get-FileHash $Path -Algorithm SHA256).Hash -ine $Sha256) {
    throw "Voice resource digest mismatch for $Path"
  }
}

try {
  $archive = Join-Path $staging 'whisper.zip'
  Save-VerifiedFile 'https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip' $archive 'ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b'
  Expand-Archive -Path $archive -DestinationPath $staging
  $cli = Get-ChildItem -LiteralPath $staging -Recurse -Filter 'whisper-cli.exe' | Select-Object -First 1
  if (!$cli) { throw 'whisper-cli.exe was missing from the release' }
  Copy-Item -LiteralPath $cli.FullName -Destination $voice
  Get-ChildItem -LiteralPath $cli.Directory.FullName -Filter '*.dll' | Copy-Item -Destination $voice
  Save-VerifiedFile 'https://huggingface.co/ggerganov/whisper.cpp/resolve/f281eb45af861ab5e5297d23694b7d46e090c02c/ggml-base-q5_1.bin' (Join-Path $voice 'ggml-base-q5_1.bin') '422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898'
  Copy-Item (Join-Path $PSScriptRoot 'whisper-LICENSE.txt') (Join-Path $voice 'LICENSE')
} finally {
  Remove-Item -LiteralPath $staging -Recurse -Force
}
