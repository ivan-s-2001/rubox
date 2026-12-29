# Run by release builder on x64 Windows with Python 3.12 installed; never on player's offline machine.
param([string]$OutDir = "$PSScriptRoot\dist\voice-runtime")
$ErrorActionPreference='Stop'
if (!(Get-Command py -ErrorAction SilentlyContinue)) { throw 'Build machine needs Python launcher with Python 3.12 x64' }
$pyVersion = & py -3.12 -c 'import struct,sys; print(sys.version_info[:2], struct.calcsize("P")*8)'
if ($LASTEXITCODE -ne 0 -or $pyVersion -notmatch '64') { throw 'Need Python x64' }
$destination = [IO.Path]::GetFullPath($OutDir)
if(Test-Path $destination){ throw "Use a fresh destination: $destination" }
New-Item $destination -ItemType Directory | Out-Null
$pythonDir=Join-Path $destination 'python';New-Item $pythonDir -ItemType Directory|Out-Null
$embed=Join-Path $destination 'python-embed.zip'
Invoke-WebRequest -Uri 'https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip' -OutFile $embed
Expand-Archive $embed $pythonDir;Remove-Item $embed
$site=Join-Path $pythonDir 'Lib\site-packages';New-Item $site -ItemType Directory -Force | Out-Null
& py -3.12 -m pip install --target $site --only-binary=:all: --no-cache-dir --no-compile --report (Join-Path $destination "dependency-report.json") -r "$PSScriptRoot\requirements-win.txt"
if($LASTEXITCODE -ne 0){throw 'Dependency install failed'}
& py -3.12 -m pip install --target $site --only-binary=:all: --no-cache-dir --no-compile --no-deps --report (Join-Path $destination "torch-report.json") --index-url https://download.pytorch.org/whl/cpu 'torch==2.6.0+cpu'
if($LASTEXITCODE -ne 0){throw 'CPU Torch install failed'}
Set-Content (Join-Path $pythonDir 'python312._pth') @('python312.zip','.','Lib\site-packages','..','import site') -Encoding ASCII
foreach($name in @('worker.py','stress.py','voice_fx.py','natural_deep.py','underground.py','LICENSE-SILERO-CIS.txt','README.md')){Copy-Item (Join-Path $PSScriptRoot $name) $destination}
$model=Join-Path $destination 'model.pt';Invoke-WebRequest -Uri 'https://models.silero.ai/models/tts/ru/v5_cis_base.pt' -OutFile $model
if((Get-FileHash $model -Algorithm SHA256).Hash.ToLowerInvariant() -ne 'ba41b18f6a707ad93605a162998865e7c087153d2e010a26dd02229dab0e672a'){throw 'Model checksum mismatch'}
# GPL corresponding source for separately distributed standalone worker and library.
$sourceDir=Join-Path $destination 'corresponding-source';New-Item $sourceDir -ItemType Directory|Out-Null
$sdist=Join-Path $sourceDir 'praat_parselmouth-0.4.6.tar.gz';Invoke-WebRequest -Uri 'https://files.pythonhosted.org/packages/e4/93/4d617d749b37af96f0e10d84f3b89e7fff0b8d71b3d9cff9e7c947bf8b13/praat_parselmouth-0.4.6.tar.gz' -OutFile $sdist
if((Get-FileHash $sdist -Algorithm SHA256).Hash.ToLowerInvariant() -ne '844e09cfcab9d202043f2aaaf803908a54be6e1953c2f01c386cc2ea7cc6851a'){throw 'Parselmouth corresponding source checksum mismatch'}
foreach($name in @('worker.py','stress.py','voice_fx.py','natural_deep.py','underground.py','requirements-win.txt','build-windows.ps1','README.md','COPYING-GPL3.txt','DISTRIBUTION-NOTICES.md')){Copy-Item (Join-Path $PSScriptRoot $name) $sourceDir}
Copy-Item "$PSScriptRoot\COPYING-GPL3.txt" $destination; Copy-Item "$PSScriptRoot\DISTRIBUTION-NOTICES.md" $destination;Copy-Item "$PSScriptRoot\runtime-version.json" $destination
$env:OMP_NUM_THREADS='2';$env:PYTHONUTF8='1';$env:HF_HUB_OFFLINE='1';$env:TRANSFORMERS_OFFLINE='1';$env:PIP_NO_INDEX='1'
$test='{"type":"speak","id":"windows-smoke","text":"Проверка локального диктора. Сектор Бета открыт.","settings":{}}'
$out=$test | & (Join-Path $pythonDir 'python.exe') (Join-Path $destination 'worker.py') --model $model --speaker ru_alexandr
if($LASTEXITCODE -ne 0){throw 'Offline runtime smoke failed'};$j=@($out | ForEach-Object {$_ | ConvertFrom-Json})
if($j[0].type -ne 'ready' -or -not $j[1].ok -or $j[1].id -ne 'windows-smoke'){throw 'Invalid speech response'}
[IO.File]::WriteAllBytes((Join-Path $destination 'smoke.wav'),[Convert]::FromBase64String($j[1].wav));Write-Host 'Windows runtime speech smoke PASS; offline package ready for review'
