# Native assisted NSIS smoke. Run only on a fresh disposable Windows CI user/session.
# No screenshot mock, no blind coordinate clicks, no /S or /currentuser on the visual install.
[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)][string]$Installer,
  [string]$OutDir = (Join-Path $PWD 'qa/native-installer'),
  [string]$ProductPattern = '(?i)Шлюз|Shlyuz',
  [string]$WelcomePattern = '(?i)добро пожаловать|welcome|мастер установки|вход в убежище',
  [string]$CurrentUserPattern = '(?i)только\s*(для\s*)?меня|текущ[а-я]*\s*пользовател|just me|only for me|current user',
  [int]$ExpectedDpi = 0,
  [int]$TimeoutSeconds = 600,
  [switch]$ExpectDirectoryPage,
  [switch]$ExpectScopePage,
  [switch]$AllowNoProgressFrame,
  [switch]$AllowNoWelcomePage
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if ($PSVersionTable.PSVersion.Major -ge 6 -and -not $IsWindows) { throw 'This gate requires actual Windows, not Wine or a mock.' }
$Installer = (Resolve-Path -LiteralPath $Installer).Path
if ([IO.Path]::GetExtension($Installer) -ne '.exe') { throw 'Expected actual NSIS setup EXE.' }
$OutDir = [IO.Path]::GetFullPath($OutDir); New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$script:report = [ordered]@{success=$false; captureKind='actual native Windows HWND'; setup=$Installer; sha256=(Get-FileHash -Algorithm SHA256 $Installer).Hash; screenshots=@(); phases=@(); dpi=@(); checks=@(); errors=@()}
Add-Type -AssemblyName System.Drawing
# Native Win32 handles/control IDs avoid a dependency on an accessibility provider.
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Text;
using System.Runtime.InteropServices;
public static class NativeWizard {
  public class Item { public IntPtr Handle; public int ProcessId; public int Id; public string Class; public string Text; public bool Visible; public bool Enabled; public int Style; }
  public delegate bool EnumProc(IntPtr w,IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left,Top,Right,Bottom; }
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f,IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr w,EnumProc f,IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr w,out uint p);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr w,StringBuilder s,int n);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr w,StringBuilder s,int n);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr w);
  [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr w);
  [DllImport("user32.dll")] static extern int GetDlgCtrlID(IntPtr w);
  [DllImport("user32.dll",EntryPoint="GetWindowLongW")] static extern int GetWindowLong(IntPtr w,int n);
  [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr SendMessageTimeout(IntPtr w,uint m,IntPtr a,StringBuilder b,uint flags,uint ms,out IntPtr res);
  [DllImport("user32.dll",EntryPoint="SendMessageTimeoutW",SetLastError=true)] static extern IntPtr SendNumber(IntPtr w,uint m,IntPtr a,IntPtr b,uint flags,uint ms,out IntPtr res);
  [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr w,int id);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr w,uint m,IntPtr a,IntPtr b);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr w);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr w,out Rect r);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr w,int a,out Rect r,int size);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr w);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr w);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr w,int cmd);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr w,IntPtr dc,uint flags);
  [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr w);
  [DllImport("user32.dll")] public static extern uint GetDpiForSystem();
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr w,uint flags);
  [DllImport("shcore.dll")] static extern int GetDpiForMonitor(IntPtr m,int type,out uint x,out uint y);
  [DllImport("user32.dll",SetLastError=true)] static extern IntPtr OpenInputDesktop(uint f,bool inherit,uint access);
  [DllImport("user32.dll")] static extern bool CloseDesktop(IntPtr d);
  [DllImport("user32.dll")] static extern IntPtr GetThreadDesktop(uint t);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] static extern IntPtr GetProcessWindowStation();
  [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool GetUserObjectInformation(IntPtr h,int i,StringBuilder b,uint len,out uint needed);
  static string Name(IntPtr h) { var s=new StringBuilder(128); uint n; return h!=IntPtr.Zero&&GetUserObjectInformation(h,2,s,256,out n)?s.ToString():""; }
  public static string DesktopState() { var d=OpenInputDesktop(0,false,0x0001); try { return Name(GetProcessWindowStation())+"|"+Name(GetThreadDesktop(GetCurrentThreadId()))+"|"+Name(d); } finally { if(d!=IntPtr.Zero)CloseDesktop(d); } }
  public static Rect Frame(IntPtr w) { Rect r; if(DwmGetWindowAttribute(w,9,out r,Marshal.SizeOf(typeof(Rect)))==0 && r.Right>r.Left && r.Bottom>r.Top)return r; if(!GetWindowRect(w,out r))throw new Exception("GetWindowRect failed");return r; }
  public static int MonitorDpi(IntPtr w) { uint x,y; return GetDpiForMonitor(MonitorFromWindow(w,2),0,out x,out y)==0?(int)x:0; }
  static string TextOf(IntPtr w,bool child) { var s=new StringBuilder(2048); IntPtr result; if(child) SendMessageTimeout(w,0x000D,(IntPtr)s.Capacity,s,2,350,out result); else GetWindowText(w,s,s.Capacity);return s.ToString(); }
  static Item Info(IntPtr w,bool child) { uint pid;GetWindowThreadProcessId(w,out pid);var s=new StringBuilder(128);GetClassName(w,s,s.Capacity);return new Item{Handle=w,ProcessId=(int)pid,Id=GetDlgCtrlID(w),Class=s.ToString(),Text=TextOf(w,child),Visible=IsWindowVisible(w),Enabled=IsWindowEnabled(w),Style=GetWindowLong(w,-16)}; }
  public static Item[] Windows() { var a=new List<Item>();EnumWindows((w,l)=>{if(IsWindowVisible(w))a.Add(Info(w,false));return true;},IntPtr.Zero);return a.ToArray(); }
  public static Item[] Children(IntPtr w) { var a=new List<Item>();EnumChildWindows(w,(c,l)=>{if(IsWindowVisible(c))a.Add(Info(c,true));return true;},IntPtr.Zero);return a.ToArray(); }
  public static int Check(IntPtr w) { IntPtr r;return SendNumber(w,0x00F0,IntPtr.Zero,IntPtr.Zero,2,500,out r)!=IntPtr.Zero?(int)r:-1; }
  public static int Progress(IntPtr w) { IntPtr r;return SendNumber(w,0x0408,IntPtr.Zero,IntPtr.Zero,2,200,out r)!=IntPtr.Zero?(int)r:-1; }
}
'@
# Set actual thread coordinate context, NOT registry/logoff/pretend DPI.
$null=[NativeWizard]::SetThreadDpiAwarenessContext([IntPtr](-4))
$desktop = [NativeWizard]::DesktopState(); $session = (Get-Process -Id $PID).SessionId
$script:report.desktop=$desktop; $script:report.sessionId=$session
function SaveReport { $script:report | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath (Join-Path $OutDir 'native-installer-report.json') -Encoding UTF8 }
function Get-Entries([string]$Hive) {
  @(Get-ItemProperty -Path "$Hive`:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*" -ErrorAction SilentlyContinue | Where-Object { $_.PSObject.Properties.Name -contains 'DisplayName' -and $_.DisplayName -match $ProductPattern })
}
function Get-Tree([int]$RootPid,[System.Collections.Generic.HashSet[int]]$Tracked) {
  $null=$Tracked.Add($RootPid)
  $procs=@(Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,SessionId -ErrorAction Stop | Where-Object SessionId -eq $session)
  # Keep descendants even if NSIS parent exits after extraction (uninstaller temp helper).
  do { $before=$Tracked.Count; foreach($p in $procs){if($Tracked.Contains([int]$p.ParentProcessId)){$null=$Tracked.Add([int]$p.ProcessId)}} } while($Tracked.Count -gt $before)
}
function Get-ControlDump([IntPtr]$H) {
  @([NativeWizard]::Children($H) | ForEach-Object { [ordered]@{h=$_.Handle.ToInt64();id=$_.Id;class=$_.Class;text=$_.Text;enabled=$_.Enabled;style=$_.Style;checked=if($_.Class -eq 'Button'){[NativeWizard]::Check($_.Handle)}else{$null}} })
}
function Get-Window([int]$RootPid,[System.Collections.Generic.HashSet[int]]$Tracked,[long[]]$Before) {
  # Only new owned installer native dialogs. Do not select any unrelated matching desktop app.
  $matches=@([NativeWizard]::Windows() | Where-Object { $_.Class -eq '#32770' -and $_.Text -match $ProductPattern -and $Tracked.Contains($_.ProcessId) -and $_.Handle.ToInt64() -notin $Before })
  if($matches.Count -eq 0){Get-Tree $RootPid $Tracked;$matches=@([NativeWizard]::Windows() | Where-Object { $_.Class -eq '#32770' -and $_.Text -match $ProductPattern -and $Tracked.Contains($_.ProcessId) -and $_.Handle.ToInt64() -notin $Before })}
  if($matches.Count -gt 1){throw "Ambiguous owned installer dialogs: $($matches.Text -join '; ')"}
  if($matches.Count -eq 1){return $matches[0]}; return $null
}
function Save-Shot([IntPtr]$H,[string]$Tag,[switch]$Quick) {
  if(-not [NativeWizard]::IsWindow($H)){throw "Window destroyed before capture: $Tag"}
  $null=[NativeWizard]::ShowWindow($H,5);$null=[NativeWizard]::BringWindowToTop($H);$null=[NativeWizard]::SetForegroundWindow($H)
  if(-not $Quick){Start-Sleep -Milliseconds 180}
  $frame=[NativeWizard]::Frame($H);$width=$frame.Right-$frame.Left;$height=$frame.Bottom-$frame.Top
  if($width -lt 200 -or $height -lt 160 -or $width -gt 3000 -or $height -gt 2000){throw "Abnormal native bounds $width x $height"}
  $dpi=[NativeWizard]::GetDpiForWindow($H);$monitorDpi=[NativeWizard]::MonitorDpi($H);$systemDpi=[NativeWizard]::GetDpiForSystem()
  if($ExpectedDpi -gt 0 -and $monitorDpi -ne $ExpectedDpi){throw "Real monitor DPI $monitorDpi differs from requested $ExpectedDpi. Do not claim this is a scaled run."}
  $foreground=[NativeWizard]::GetForegroundWindow() -eq $H
  $bitmap=[Drawing.Bitmap]::new($width,$height,[Drawing.Imaging.PixelFormat]::Format24bppRgb);$graphics=[Drawing.Graphics]::FromImage($bitmap);$capture='foreground screen pixels'
  try {
    if($foreground){$graphics.CopyFromScreen($frame.Left,$frame.Top,0,0,([Drawing.Size]::new($width,$height)),[Drawing.CopyPixelOperation]::SourceCopy)}
    else {
      # This is native HWND output rather than a synthetic bitmap; record the method explicitly.
      # GetWindowRect can include invisible borders, unlike DWM frame; use matching full window dimensions.
      $graphics.Dispose();$bitmap.Dispose();$rect=New-Object 'NativeWizard+Rect';if(-not [NativeWizard]::GetWindowRect($H,[ref]$rect)){throw 'GetWindowRect failed'}
      $width=$rect.Right-$rect.Left;$height=$rect.Bottom-$rect.Top;$bitmap=[Drawing.Bitmap]::new($width,$height,[Drawing.Imaging.PixelFormat]::Format24bppRgb);$graphics=[Drawing.Graphics]::FromImage($bitmap)
      $dc=$graphics.GetHdc();try{$ok=[NativeWizard]::PrintWindow($H,$dc,2)}finally{$graphics.ReleaseHdc($dc)}
      if(-not $ok){throw 'Native PrintWindow failed; no screenshot proof'};$capture='native PrintWindow (not foreground)'
    }
    # Reject black/white/uniform or missing window screenshots (common locked desktop false positives).
    $colours=[System.Collections.Generic.HashSet[int]]::new()
    for($y=4;$y -lt $height-4;$y+=8){for($x=4;$x -lt $width-4;$x+=8){$null=$colours.Add($bitmap.GetPixel($x,$y).ToArgb())}}
    if($colours.Count -lt 20){throw "Blank/uniform native screenshot $Tag ($($colours.Count) sample colours)"}
    $file=Join-Path $OutDir "$Tag.png";$bitmap.Save($file,[Drawing.Imaging.ImageFormat]::Png)
    $script:report.screenshots+= [ordered]@{tag=$Tag;file=(Split-Path -Leaf $file);sha256=(Get-FileHash $file -Algorithm SHA256).Hash;capture=$capture;foreground=$foreground;w=$width;h=$height;windowDpi=$dpi;monitorDpi=$monitorDpi;systemDpi=$systemDpi;colors=$colours.Count}
    $script:report.dpi+= $monitorDpi
  } finally { $graphics.Dispose();$bitmap.Dispose() }
}
function Invoke-Next([IntPtr]$H,[object[]]$Controls) {
  $button=[NativeWizard]::GetDlgItem($H,1)
  $item=@($Controls | Where-Object { $_.Handle -eq $button -and $_.Class -eq 'Button' -and $_.Enabled })
  if($button -eq [IntPtr]::Zero -or $item.Count -ne 1){throw 'Native enabled Next/Install/Finish control missing'}
  $null=[NativeWizard]::BringWindowToTop($H);$null=[NativeWizard]::SetForegroundWindow($H)
  # Prefer native control message (actual button, no screen coordinates), non-blocking for install extraction.
  if(-not [NativeWizard]::PostMessage($button,0x00F5,[IntPtr]::Zero,[IntPtr]::Zero)){throw 'BM_CLICK failed'}
}
function Classify([object[]]$C,[string]$Mode) {
  $texts=(@($C | ForEach-Object Text) -join "`n").Replace('&','')
  $next=@($C|Where-Object {$_.Id -eq 1 -and $_.Class -eq 'Button'}) | Select-Object -First 1
  if($null -eq $next){return 'unknown'}
  $button=$next.Text.Replace('&','')
  $prog=@($C|Where-Object Class -match '^msctls_progress32$')
  if($prog.Count -gt 0){return 'progress'}
  if($button -match '(?i)готово|завершить|finish|close|закрыть'){return 'finished'}
  $radio=@($C|Where-Object {$_.Class -eq 'Button' -and (($_.Style -band 15) -in @(4,9))})
  if($radio.Count -ge 2 -and @($radio|Where-Object Text -match $CurrentUserPattern).Count -eq 1){return 'scope'}
  if($texts -match '(?i)лицензион|license agreement|условия лицензии'){return 'license'}
  if(@($C|Where-Object Class -eq 'Edit').Count -gt 0 -and $texts -match '(?i)обзор|browse|папк|directory|folder'){return 'directory'}
  if($Mode -eq 'install' -and $texts -match $WelcomePattern -and $button -match '(?i)далее|next|установить|install'){return 'welcome'}
  if($Mode -eq 'uninstall' -and $texts -match '(?i)удален|удалени|uninstall|remove' -and $button -match '(?i)удалить|uninstall|далее|next'){return 'uninstall-welcome'}
  return 'unknown'
}
function Run-Wizard([string]$Exe,[string]$Mode) {
  $before=@([NativeWizard]::Windows() | ForEach-Object {$_.Handle.ToInt64()})
  $tracked=[System.Collections.Generic.HashSet[int]]::new();$launch=Start-Process -FilePath $Exe -PassThru;$null=$tracked.Add($launch.Id)
  $seen=[System.Collections.Generic.HashSet[string]]::new();$clicked=[System.Collections.Generic.HashSet[string]]::new();$deadline=[DateTime]::UtcNow.AddSeconds($TimeoutSeconds);$lastWindow=$null;$lastTree=@();$finished=$false
  try {
    while([DateTime]::UtcNow -lt $deadline){
      $w=Get-Window $launch.Id $tracked $before
      if($null -eq $w){if($finished){break};$liveDesktop=[NativeWizard]::DesktopState();if($liveDesktop -notmatch '(?i)^WinSta0\|Default\|Default$'){throw "Native desktop changed/unavailable (possible elevation prompt): $liveDesktop"};Start-Sleep -Milliseconds 100;continue}
      $lastWindow=$w.Handle;$c=@([NativeWizard]::Children($w.Handle));$kind=Classify $c $Mode
      if($kind -eq 'unknown'){
        # Do not press a blind button. Some NSIS changes produce a transient incomplete tree.
        Start-Sleep -Milliseconds 150;$c=@([NativeWizard]::Children($w.Handle));$kind=Classify $c $Mode
        if($kind -eq 'unknown'){ $lastTree=Get-ControlDump $w.Handle;$script:report.controls=$lastTree;Save-Shot $w.Handle "$Mode-unknown";throw "Unrecognized $Mode native page; inspect control dump" }
      }
      if($seen.Add($kind)){
        $tag="$Mode-$kind";Save-Shot $w.Handle $tag -Quick:($kind -eq 'progress')
        $lastTree=Get-ControlDump $w.Handle;$script:report.phases+= [ordered]@{mode=$Mode;kind=$kind;pid=$w.ProcessId;title=$w.Text;controls=$lastTree;capturedAt=[DateTime]::UtcNow.ToString('o')}
      }
      if($kind -eq 'scope'){
        if($Mode -eq 'install' -and -not $ExpectScopePage){throw 'Unexpected scope page: forced current-user welcome should go directly to installation.'}
        $me=@($c|Where-Object {$_.Class -eq 'Button' -and (($_.Style -band 15) -in @(4,9)) -and $_.Text -match $CurrentUserPattern})
        if($me.Count -ne 1 -or [NativeWizard]::Check($me[0].Handle) -ne 1){throw 'Current-user scope is not selected by default; refuse elevation.'}
        $script:report.checks+= "$Mode current-user selected without interaction"
      }
      if($kind -eq 'progress'){
        foreach($bar in @($c|Where-Object Class -match '^msctls_progress32$')){
          $value=[NativeWizard]::Progress($bar.Handle)
          if($value -ge 0){
            if(-not $script:report.Contains('progressValues')){$script:report.progressValues=@()}
            $script:report.progressValues+= [ordered]@{mode=$Mode;value=$value}
            # This real NSIS bar ranges to 30000. Capture a later frame too:
            # the earliest visible removal page can precede customUnInstall.
            if($value -ge 7500 -and $seen.Add('progress-mid')){
              try {Save-Shot $w.Handle "$Mode-progress-mid" -Quick; if(-not $script:report.Contains('midProgressValues')){$script:report.midProgressValues=@()};$script:report.midProgressValues+= [ordered]@{mode=$Mode;value=$value}}
              catch {Write-Warning "Optional mid-progress screenshot unavailable: $($_.Exception.Message)"}
            }
          }
        }
        Start-Sleep -Milliseconds 100;continue
      }
      if($kind -eq 'license'){throw 'Unexpected license page. Do not silently accept new terms in the native smoke.'}
      if($kind -eq 'finished'){
        # If run-after-finish is present, uncheck using UIAutomation TogglePattern or native button.
        $run=@($c|Where-Object {$_.Class -eq 'Button' -and (($_.Style -band 15) -in @(2,3,5,6)) -and $_.Text -match '(?i)запустить|launch|run|открыть'})
        foreach($box in $run){if([NativeWizard]::Check($box.Handle) -eq 1){$null=[NativeWizard]::PostMessage($box.Handle,0x00F5,[IntPtr]::Zero,[IntPtr]::Zero);Start-Sleep -Milliseconds 150;if([NativeWizard]::Check($box.Handle) -ne 0){throw 'Run after finish checkbox did not clear'}}}
        $finished=$true
      }
      if($clicked.Add($kind)){Invoke-Next $w.Handle $c;Start-Sleep -Milliseconds 70}else{Start-Sleep -Milliseconds 100}
    }
    if(-not $finished){throw "$Mode finished page not observed before deadline"}
    if($Mode -eq 'install' -and -not $AllowNoWelcomePage -and -not $seen.Contains('welcome')){throw 'Actual branded install welcome missing'}
    if($Mode -eq 'install' -and $ExpectScopePage -and -not $seen.Contains('scope')){throw 'Expected actual user-scope page missing'}
    if($Mode -eq 'install' -and -not $ExpectScopePage -and $seen.Contains('scope')){throw 'Forced current-user install unexpectedly presented scope page'}
    if($Mode -eq 'install' -and $ExpectDirectoryPage -and -not $seen.Contains('directory')){throw 'Expected directory page missing'}
    if($Mode -eq 'uninstall' -and -not $seen.Contains('uninstall-welcome')){throw 'Actual uninstall welcome missing'}
    if(-not $AllowNoProgressFrame -and -not $seen.Contains('progress')){throw "Actual $Mode progress frame missing; cannot claim full native proof"}
    if(-not $launch.WaitForExit(30000)){throw "$Mode launcher still running after Finish"}
    if($launch.ExitCode -ne 0){throw "$Mode launcher exit code $($launch.ExitCode)"}
    $script:report.checks+= "$Mode exited cleanly"
    if($Mode -eq 'install' -and -not $ExpectScopePage){$script:report.checks+='Direct welcome-to-install path; no scope prompt'}
  } catch {
    if($null -ne $lastWindow -and [NativeWizard]::IsWindow($lastWindow)){try{Save-Shot $lastWindow "$Mode-failure"; $script:report.controls=$lastTree}catch{}}
    throw
  } finally {
    # Only processes that belong to this fresh CI smoke. Never kill user apps by name.
    foreach($p in $tracked){$x=Get-Process -Id $p -ErrorAction SilentlyContinue;if($null -ne $x){try{$x.Kill()}catch{}}}
    SaveReport
  }
}
try {
  if($session -eq 0 -or $desktop -notmatch '(?i)^WinSta0\|Default\|Default$'){throw "Native UI gate BLOCKED: runner desktop is '$desktop', session $session. Require unlocked interactive Windows desktop."}
  if(@(Get-Entries HKCU).Count -or @(Get-Entries HKLM).Count){throw 'Fresh isolated account required: existing matching installation detected.'}
  Run-Wizard -Exe $Installer -Mode install
  $reg=@(Get-Entries HKCU);if($reg.Count -ne 1 -or @(Get-Entries HKLM).Count){throw 'User-only registration not exactly one HKCU and zero HKLM'}
  $entry=$reg[0]
  # Electron-builder NSIS can omit InstallLocation. Resolve only the executable
  # explicitly registered in HKCU, then derive its containing directory if needed.
  $uninstallReg=$entry.PSObject.Properties['UninstallString'];if($null -eq $uninstallReg -or [string]::IsNullOrWhiteSpace([string]$uninstallReg.Value)){throw 'Missing registered UninstallString'}
  $raw=[Environment]::ExpandEnvironmentVariables([string]$uninstallReg.Value)
  $m=[regex]::Match($raw,'^\s*"([^"\r\n]+\.exe)"|^\s*(.+?\.exe)(?:\s|$)',[Text.RegularExpressions.RegexOptions]::IgnoreCase)
  if(-not $m.Success){throw 'Cannot safely resolve registered uninstaller'}
  $uninstallerRaw=if($m.Groups[1].Success){$m.Groups[1].Value}else{$m.Groups[2].Value};if(-not [IO.Path]::IsPathRooted($uninstallerRaw)){throw 'Registered uninstaller is not absolute'}
  $uninstaller=[IO.Path]::GetFullPath($uninstallerRaw);if(-not(Test-Path -LiteralPath $uninstaller -PathType Leaf)){throw 'Registered uninstaller executable missing'}
  $locReg=$entry.PSObject.Properties['InstallLocation'];$locationSource='InstallLocation'
  if($null -eq $locReg -or [string]::IsNullOrWhiteSpace([string]$locReg.Value)){$location=[IO.Path]::GetDirectoryName($uninstaller);$locationSource='UninstallString directory'}
  else{$rawLoc=[Environment]::ExpandEnvironmentVariables(([string]$locReg.Value).Trim('"'));if(-not [IO.Path]::IsPathRooted($rawLoc)){throw 'InstallLocation must be absolute'};$location=[IO.Path]::GetFullPath($rawLoc)}
  $location=$location.TrimEnd([char[]]@([char]92,[char]47));$allowed=[IO.Path]::GetFullPath((Join-Path $env:LOCALAPPDATA 'Programs')).TrimEnd([char[]]@([char]92,[char]47))+'\'
  if(-not $location.StartsWith($allowed,[StringComparison]::OrdinalIgnoreCase) -or -not(Test-Path -LiteralPath $location -PathType Container)){throw "Registered install location outside current user's Programs: $location"}
  if(-not $uninstaller.StartsWith($location+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Registered uninstaller is not inside the installed application directory'}
  $iconReg=$entry.PSObject.Properties['DisplayIcon'];$displayIcon=if($null -ne $iconReg){[string]$iconReg.Value}else{$null}
  if(-not [string]::IsNullOrWhiteSpace($displayIcon)){
    $iconRaw=[Environment]::ExpandEnvironmentVariables($displayIcon);$iconPath=($iconRaw -replace ',\s*-?\d+\s*$','').Trim().Trim('"')
    if(-not [IO.Path]::IsPathRooted($iconPath)){throw 'Registered DisplayIcon is not an absolute file path'}
    $iconPath=[IO.Path]::GetFullPath($iconPath);if(-not $iconPath.StartsWith($location+'\',[StringComparison]::OrdinalIgnoreCase) -or -not(Test-Path -LiteralPath $iconPath -PathType Leaf)){throw 'Registered DisplayIcon is not a real installed application file'}
  }
  $apps=@(Get-ChildItem -LiteralPath $location -Filter '*.exe' -File|Where-Object FullName -ne $uninstaller);if($apps.Count -lt 1){throw 'Installed application executable missing'}
  $verReg=$entry.PSObject.Properties['DisplayVersion'];$version=if($null -ne $verReg){[string]$verReg.Value}else{$null}
  $script:report.registration=[ordered]@{displayName=$entry.DisplayName;location=$location;locationSource=$locationSource;uninstaller=$uninstaller;displayIcon=$displayIcon;version=$version;hive='HKCU';installedExecutableCount=$apps.Count}
  Run-Wizard -Exe $uninstaller -Mode uninstall
  $removeDeadline=[DateTime]::UtcNow.AddSeconds(15)
  while([DateTime]::UtcNow -lt $removeDeadline -and (@(Get-Entries HKCU).Count -or @(Get-Entries HKLM).Count -or (Test-Path -LiteralPath $uninstaller))){Start-Sleep -Milliseconds 200}
  if(@(Get-Entries HKCU).Count -or @(Get-Entries HKLM).Count){throw 'Uninstaller did not remove matching registration'}
  if(Test-Path -LiteralPath $uninstaller){throw 'Uninstaller remains after finished wizard'}
  $script:report.checks+='Uninstaller removed current-user registration and executable'
  $script:report.success=$true
} catch { $script:report.errors+= $_.Exception.Message; throw } finally { SaveReport }
