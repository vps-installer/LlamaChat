$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot '..'
$staging = Join-Path ([System.IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString())
$dest = Join-Path $root 'resources/piper'
$repo = 'https://huggingface.co/rhasspy/piper-voices'
$revision = '49a0d23f04e055f1766e5ad15ea2d121a90fa17a'
New-Item -ItemType Directory -Force $staging, $dest | Out-Null

function Save-VerifiedFile($Url, $Path, $Sha256) {
  Invoke-WebRequest -Uri $Url -OutFile $Path
  if ((Get-FileHash $Path -Algorithm SHA256).Hash -ine $Sha256) {
    throw "Piper resource digest mismatch for $Path"
  }
}

try {
  $archive = Join-Path $staging 'piper.zip'
  Save-VerifiedFile 'https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_windows_amd64.zip' $archive 'f3c58906402b24f3a96d92145f58acba6d86c9b5db896d207f78dc80811efcea'
  Expand-Archive -Path $archive -DestinationPath $staging
  $runtime = Join-Path $staging 'piper'
  Copy-Item (Join-Path $runtime 'piper.exe') -Destination $dest
  Copy-Item (Join-Path $runtime '*.dll') -Destination $dest
  Copy-Item (Join-Path $runtime 'espeak-ng-data') -Destination $dest -Recurse -Force
  foreach ($voice in @(
    @{ Path = 'pl/pl_PL/gosia/medium'; Name = 'pl_PL-gosia-medium'; Onnx = '38f66464240ed74f186e6b7dc13c6e3b22e023426299f25c2b3cc9dfa9373fbc'; Config = '956cd5b2a08dca5e780ad584a6d2e971ba3bd7fcd06297dfa6cd85c9fbcd3d42' },
    @{ Path = 'ru/ru_RU/denis/medium'; Name = 'ru_RU-denis-medium'; Onnx = '15fab56e11a097858ee115545d0f697fc2a316c41a291a5362349fb870411b0a'; Config = '9202ef02d10263c8f0150dd9fd1931c5dae48b997565c4a8038561855957b674' }
  )) {
    $source = "$repo/resolve/$revision/$($voice.Path)"
    $name = $voice.Name
    Save-VerifiedFile "$source/$name.onnx" (Join-Path $dest "$name.onnx") $voice.Onnx
    Save-VerifiedFile "$source/$name.onnx.json" (Join-Path $dest "$name.onnx.json") $voice.Config
    Invoke-WebRequest -Uri "$source/MODEL_CARD" -OutFile (Join-Path $dest "$name.MODEL_CARD")
  }
  Copy-Item (Join-Path $PSScriptRoot 'piper-NOTICES.txt') -Destination $dest
  Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/rhasspy/piper/2023.11.14-2/LICENSE.md' -OutFile (Join-Path $dest 'Piper-LICENSE.txt')
  Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/espeak-ng/espeak-ng/1.51/COPYING' -OutFile (Join-Path $dest 'eSpeak-NG-COPYING.txt')
  Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/microsoft/onnxruntime/v1.14.1/LICENSE' -OutFile (Join-Path $dest 'ONNX-Runtime-LICENSE.txt')
} finally {
  Remove-Item -LiteralPath $staging -Recurse -Force
}
