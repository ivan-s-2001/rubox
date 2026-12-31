# Build an x64 Windows application using the inbox .NET Framework and WebView2.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$version = (Get-Content 'package.json' -Raw | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected a numeric release version.' }
if (!(Test-Path server.cjs) -or !(Test-Path web/index.html)) { throw 'Run node desktop/prepare.mjs first.' }
if (!(Test-Path build/icon.ico)) { throw 'Generate the approved vault icon before packaging.' }
$nsis = Join-Path ${env:ProgramFiles(x86)} 'NSIS\makensis.exe'
if (!(Test-Path $nsis)) {
  choco install nsis -y --no-progress
  if ($LASTEXITCODE -ne 0) { throw 'Could not install NSIS on the build runner.' }
}
$node = (Get-Command node.exe).Source
if ((& $node -p "process.arch + ':' + process.versions.node.split('.')[0]") -ne 'x64:24') { throw 'Node.js 24 x64 required.' }
$payload = Join-Path $PWD 'out/payload'
New-Item -ItemType Directory -Force -Path 'out' | Out-Null
if (Test-Path $payload) { Remove-Item -Recurse -Force -LiteralPath $payload }
dotnet build Shlyuz.csproj -c Release --nologo "-p:Version=$version" -o $payload
if ($LASTEXITCODE -ne 0) { throw 'Native build failed.' }
$loader = Get-ChildItem $payload -Recurse -Filter WebView2Loader.dll | Where-Object { $_.FullName -notmatch 'win-(x86|arm64)' }
if (!$loader) { throw 'WebView2 x64 loader was not staged.' }
if (!(Test-Path "$payload/WebView2Loader.dll")) { Copy-Item ($loader | Select-Object -First 1).FullName $payload }
foreach ($name in @('Шлюз.exe','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll')) {
  if (!(Test-Path "$payload/$name")) { throw "Missing native file $name" }
}
$runtime = New-Item -ItemType Directory -Force -Path "$payload/game"
Copy-Item $node -Destination "$runtime/node.exe"
Copy-Item -Path 'server.cjs','launch-port.cjs','host.cjs','web','studio','voicebank' -Recurse -Destination $runtime
$lic = Join-Path (Split-Path $node -Parent) 'LICENSE'
if (Test-Path $lic) { Copy-Item $lic "$runtime/Node-LICENSE.txt" }
else {
  $nodeVersion = & $node -v
  Invoke-WebRequest "https://raw.githubusercontent.com/nodejs/node/$nodeVersion/LICENSE" -OutFile "$runtime/Node-LICENSE.txt"
}
$wv = Join-Path $HOME '.nuget/packages/microsoft.web.webview2/1.0.3537.50'
Get-ChildItem $wv -File | Where-Object { $_.Name -match 'LICENSE|NOTICE' } | Copy-Item -Destination $runtime
# Official standalone installer is included for offline machines without the shared runtime.
$standalone = Join-Path $PWD 'out/WebView2-x64.exe'
$urls = @('https://go.microsoft.com/fwlink/?linkid=2124701','https://go.microsoft.com/fwlink/?linkid=2124703')
$ok = $false
foreach ($url in $urls) {
  $source = & curl.exe -fsSL --retry 3 -o $standalone -w '%{url_effective}' $url
  if ($LASTEXITCODE -ne 0 -or $source -notmatch 'MicrosoftEdgeWebView2RuntimeInstallerX64\.exe') { continue }
  $signature = Get-AuthenticodeSignature $standalone
  if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'CN=Microsoft Corporation,') { throw 'Invalid Microsoft runtime signature.' }
  $ok = $true
  break
}
if (!$ok) { throw 'Microsoft did not return the WebView2 x64 offline installer.' }
Write-Host "Verified Microsoft WebView2 offline installer and x64 native client $version"
& $nsis /V2 /INPUTCHARSET UTF8 "/DVERSION=$version" build/installer.nsi
if ($LASTEXITCODE -ne 0) { throw 'NSIS failed to build the installer.' }
