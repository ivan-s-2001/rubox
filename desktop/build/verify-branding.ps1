param([Parameter(Mandatory=$true)][string]$Installer,[Parameter(Mandatory=$true)][string]$ExpectedVersion)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;
[ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("000214F9-0000-0000-C000-000000000046")]
internal interface IShlyuzShellLinkW {
 [PreserveSig] int GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder path, int length, IntPtr findData, uint flags);
}
public static class ShlyuzShortcut {
 public static string ReadTarget(string shortcut) {
  var clsid = new Guid("00021401-0000-0000-C000-000000000046");
  object link = Activator.CreateInstance(Type.GetTypeFromCLSID(clsid));
  try {
   ((IPersistFile)link).Load(shortcut,0);
   var result = new StringBuilder(32768);
   int hr = ((IShlyuzShellLinkW)link).GetPath(result,result.Capacity,IntPtr.Zero,0);
   if(hr<0)Marshal.ThrowExceptionForHR(hr);
   if(result.Length==0) throw new InvalidOperationException("Windows IShellLink returned an empty target: "+shortcut+" HRESULT="+hr);
   return result.ToString();
  } finally { Marshal.FinalReleaseComObject(link); }
 }
}
public static class ShlyuzNativeIcon {
[DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
[DllImport("user32.dll", EntryPoint="GetClassLongPtrW")] public static extern IntPtr GetClassLongPtr(IntPtr h,int idx);
}
'@
function Check-Icon([Drawing.Icon]$actual,[Drawing.Icon]$expected,[string]$label) {
  if($null -eq $actual){throw "$label has no icon"}
  $a=[Drawing.Bitmap]::new($actual.ToBitmap(),32,32)
  $b=[Drawing.Bitmap]::new($expected.ToBitmap(),32,32)
  $sum=0; $count=0
  for($y=0;$y -lt 32;$y++){for($x=0;$x -lt 32;$x++){
    $p=$a.GetPixel($x,$y);$q=$b.GetPixel($x,$y)
    if($q.A -gt 100){$sum += [Math]::Abs($p.R-$q.R)+[Math]::Abs($p.G-$q.G)+[Math]::Abs($p.B-$q.B);$count+=3}
  }}
  $a.Dispose(); $b.Dispose()
  if($count -eq 0 -or $sum/$count -gt 48){throw "$label is not the Shlyuz icon (mean error $($sum/$count))"}
  Write-Host "$label matches Shlyuz icon"
}
$expected=[Drawing.Icon]::new((Join-Path $PSScriptRoot 'icon.ico'),32,32)
$setup=(Resolve-Path $Installer).Path
Check-Icon ([Drawing.Icon]::ExtractAssociatedIcon($setup)) $expected 'Setup EXE'
$process=Start-Process -FilePath $setup -ArgumentList '/S' -Wait -PassThru
if($process.ExitCode -ne 0){
  foreach($dir in @('Programs/Shlyuz','Programs/shlyuz-desktop')){
    $folder=Join-Path $env:LOCALAPPDATA $dir
    if(Test-Path $folder) {Write-Host "Files in $dir : $((Get-ChildItem $folder -Force).Name -join ', ')"}
  }
  throw "Installer exit $($process.ExitCode) (21: WebView2, 31: previous package)"
}
$desktop=Join-Path ([Environment]::GetFolderPath('Desktop')) 'Шлюз.lnk'
$start=Join-Path ([Environment]::GetFolderPath('Programs')) 'Шлюз.lnk'
foreach($shortcut in @($desktop,$start)){
  if(-not(Test-Path -LiteralPath $shortcut)){throw "Missing shortcut: $shortcut"}
  $target=[ShlyuzShortcut]::ReadTarget($shortcut)
  if([IO.Path]::GetFileName($target) -ne 'Шлюз.exe' -or -not(Test-Path -LiteralPath $target)){throw "Incorrect shortcut target $shortcut -> $target"}
  Write-Host "Shortcut target $shortcut -> $target"
}
$exe=[ShlyuzShortcut]::ReadTarget($desktop)
$info=(Get-Item -LiteralPath $exe).VersionInfo
if($info.ProductName -ne 'Шлюз' -or $info.FileDescription -notmatch 'Шлюз' -or $info.ProductVersion -notlike "$ExpectedVersion*"){throw "Incorrect EXE version resource: $($info.ProductName), $($info.FileDescription), $($info.ProductVersion)"}
Check-Icon ([Drawing.Icon]::ExtractAssociatedIcon($exe)) $expected 'Installed EXE'
# Windows Settings reads the installation entry, independently of EXE metadata.
$roots=@('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
         'HKCU:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*')
$installed=@(Get-ItemProperty -Path $roots -ErrorAction SilentlyContinue | Where-Object {
  $_.DisplayName -match '^Шлюз(?:\s|$)' -and $_.DisplayVersion -like "$ExpectedVersion*" -and $_.UninstallString
})
if(-not $installed.Count){throw "Missing installed Shlyuz entry for $ExpectedVersion"}
Write-Host "Windows Installed apps: $($installed[0].DisplayName) / $($installed[0].DisplayVersion)"
$homeDir=Split-Path -Parent $exe
foreach ($name in @("game/node.exe","game/host.cjs","game/voicebank/runtime-profile.json","game/studio/editor.html","Microsoft.Web.WebView2.WinForms.dll","WebView2Loader.dll")) {
  if(!(Test-Path (Join-Path $homeDir $name))) {throw "Missing $name"}
}
$unwanted=Get-ChildItem $homeDir -Recurse -File | Where-Object { $_.Name -match '^(electron(\..*)?|app\.asar|chrome_elf\.dll|chrome_100_percent\.pak|icudtl\.dat)$' }
if($unwanted) { throw "Unexpected browser payload: $($unwanted.Name)" }
$proc=Start-Process -FilePath $exe -PassThru
try {
 $wnd=[IntPtr]::Zero
 for($i=0;$i -lt 90;$i++){
  Start-Sleep -Seconds 1
  $proc.Refresh()
  if($proc.HasExited){throw "Installed game exited: $($proc.ExitCode)"}
  $wnd=$proc.MainWindowHandle
  if($wnd -ne [IntPtr]::Zero -and $proc.MainWindowTitle -eq 'Шлюз'){break}
  if($i % 10 -eq 6){ Write-Host "Waiting for rendered lobby: $($proc.MainWindowTitle)" }
 }
 if($wnd -eq [IntPtr]::Zero){throw 'Installed game did not show a window'}
 if($proc.MainWindowTitle -ne 'Шлюз'){throw "Incorrect window title: $($proc.MainWindowTitle)"}
 $children=Get-CimInstance Win32_Process -Filter "ParentProcessId = $($proc.Id)"
 $server=@($children | Where-Object Name -eq 'node.exe')
 if($server.Count -ne 1 -or !($children | Where-Object Name -eq 'msedgewebview2.exe')) {throw "Incorrect native child processes: $($children.Name)"}
 $serverId=$server[0].ProcessId
 $listen=Get-NetTCPConnection -OwningProcess $serverId -State Listen | Where-Object LocalAddress -eq '0.0.0.0' | Select-Object -First 1
 if(!$listen){throw 'Game server is not listening.'}
 $addr="http://127.0.0.1:$($listen.LocalPort)"
 $status=Invoke-RestMethod "$addr/api" -Headers @{'X-Screen'='tv'}
 if(!$status.tv -or $status.phase -ne 'lobby' -or $status.narration.source -ne 'built-in'){throw 'Installed TV or voice bank unavailable.'}
 $second=Start-Process -FilePath $exe -PassThru
 if(!$second.WaitForExit(6000)){throw 'Second launch should focus the first window.'}
 Write-Host 'Native WinForms and WebView2 rendered TV, Node server, offline voice and single instance verified.'
 $hIcon=[ShlyuzNativeIcon]::SendMessage($wnd,0x7f,[IntPtr]1,[IntPtr]0)
 if($hIcon -eq [IntPtr]::Zero){$hIcon=[ShlyuzNativeIcon]::SendMessage($wnd,0x7f,[IntPtr]0,[IntPtr]0)}
 if($hIcon -eq [IntPtr]::Zero){$hIcon=[ShlyuzNativeIcon]::GetClassLongPtr($wnd,-14)}
 if($hIcon -eq [IntPtr]::Zero){throw 'Installed game window has no native icon'}
 Check-Icon ([Drawing.Icon]::FromHandle($hIcon)) $expected 'Native window/taskbar icon'
}finally{
 if(-not $proc.HasExited){$null=$proc.CloseMainWindow();if(-not $proc.WaitForExit(10000)){$proc.Kill(); throw 'Window did not close normally.'}}
 $expected.Dispose()
}
if(Get-Process -Id $serverId -ErrorAction SilentlyContinue) {throw 'Orphan game server.'}
if(Get-NetTCPConnection -State Listen -LocalPort $listen.LocalPort -ErrorAction SilentlyContinue) {throw 'LAN port still listening.'}
Write-Host 'Server stopped and LAN port released.'
Write-Host 'Windows branding verified: actual installed executable, shortcuts, window and native icons'
