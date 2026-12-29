$ErrorActionPreference='Stop'
$src=Join-Path $PSScriptRoot 'voice-runtime'
$target=Join-Path $env:LOCALAPPDATA 'Shlyuz\voice-runtime'
if(!(Test-Path (Join-Path $src 'runtime-version.json'))){throw 'Неполный комплект голосового движка'}
$hash=(Get-FileHash (Join-Path $src 'model.pt') -Algorithm SHA256).Hash.ToLowerInvariant()
if($hash -ne 'ba41b18f6a707ad93605a162998865e7c087153d2e010a26dd02229dab0e672a'){throw 'Модель повреждена'}
$root=Split-Path $target;New-Item $root -ItemType Directory -Force | Out-Null
$stage=Join-Path $root ('voice-runtime.staging-'+[guid]::NewGuid().ToString('N'));Copy-Item $src $stage -Recurse
$backup=$null
try{
 if(Test-Path $target){$backup=Join-Path $root ('voice-runtime.previous-'+[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss'));Move-Item $target $backup}
 Move-Item $stage $target
}catch{if($backup -and (Test-Path $backup) -and !(Test-Path $target)){Move-Item $backup $target};throw}
Write-Host "Голосовой движок установлен локально: $target. Перезапустите Шлюз." 
