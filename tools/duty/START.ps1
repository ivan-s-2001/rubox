param(
    [switch]$Cpu,
    [switch]$Fp32,
    [ValidateRange(1,64)][int]$Threads = 6,
    [ValidateRange(0,4294967295)][long]$Seed = 2027,
    [switch]$PreflightOnly
)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:PYTHONUTF8 = '1'
$env:PYTHONIOENCODING = 'utf-8'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$logDir = Join-Path $PSScriptRoot 'start-logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir ('start-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.log')
Start-Transcript -Path $log | Out-Null
$runLock=$null
function Add-ProcessPath([string]$Directory) {
    if ($Directory -and (Test-Path -LiteralPath $Directory -PathType Container)) {
        $env:Path = $Directory + ';' + $env:Path
    }
}
function Refresh-ProcessPath {
    $machine = [Environment]::GetEnvironmentVariable('Path','Machine')
    $user = [Environment]::GetEnvironmentVariable('Path','User')
    $env:Path = "$env:Path;$machine;$user"
    Add-ProcessPath (Join-Path $env:ProgramFiles 'Git\cmd')
    Add-ProcessPath (Join-Path $env:LOCALAPPDATA 'Programs\Git\cmd')
}
function Run-Checked([string]$Exe,[string[]]$Arguments,[string]$Label) {
    Write-Host "[$Label]"
    $old = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try { & $Exe @Arguments | Out-Host; $code = $LASTEXITCODE }
    finally { $ErrorActionPreference = $old }
    if ($code -ne 0) { throw "$Label завершился с кодом $code. Лог: $log" }
}
function Probe-Node([string]$Candidate) {
    if (-not $Candidate -or -not (Test-Path -LiteralPath $Candidate -PathType Leaf)) { return $null }
    try {
        $p = & $Candidate -p 'parseInt(process.versions.node)>=24 ? process.execPath : String()' 2>$null
        if ($LASTEXITCODE -eq 0 -and $p -and (Test-Path -LiteralPath ([string]$p) -PathType Leaf)) { return [string]$p }
    } catch {}
    return $null
}
function Locate-Node {
    $cmd = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($cmd) { $p=Probe-Node $cmd.Source; if ($p) {return $p} }
    return (Probe-Node (Join-Path $env:ProgramFiles 'nodejs\node.exe'))
}
function Try-Fnm {
    $fnm = Get-Command fnm.exe -ErrorAction SilentlyContinue
    if (-not $fnm) { return $null }
    # Windows PowerShell 5.1 may turn native stderr into a terminating error
    # under Stop, so a failed lookup must not skip the install branch.
    $old = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $p = & $fnm.Source exec --using 24 node -p process.execPath 2>$null
        $code = $LASTEXITCODE
        if ($code -ne 0 -or -not $p) {
            Run-Checked $fnm.Source @('install','24') 'Установка Node.js 24 через существующий fnm'
            $p = & $fnm.Source exec --using 24 node -p process.execPath 2>$null
            $code = $LASTEXITCODE
        }
        if ($code -eq 0 -and $p) { return (Probe-Node ([string]($p | Select-Object -Last 1))) }
    } catch { Write-Warning "fnm не предоставил Node 24: $($_.Exception.Message)" }
    finally { $ErrorActionPreference = $old }
    return $null
}
function Install-Package([string]$Id,[string[]]$Extra=@()) {
    $w = Get-Command winget.exe -ErrorAction SilentlyContinue
    if (-not $w) { throw "Нужен $Id, но winget не найден. Установите App Installer из Microsoft Store и повторите START.cmd." }
    Run-Checked $w.Source (@('install','--id',$Id,'--exact','--source','winget','--accept-package-agreements','--accept-source-agreements','--disable-interactivity') + $Extra) "Установка $Id"
    Refresh-ProcessPath
}
function Locate-Python {
    $py=Get-Command py.exe -ErrorAction SilentlyContinue
    if($py){
      try{ $p=& $py.Source -3.12 -c 'import sys;assert sys.version_info[:2]==(3,12) and sys.maxsize>2**32;print(sys.executable)' 2>$null
      if($LASTEXITCODE -eq 0 -and $p -and (Test-Path -LiteralPath ([string]$p) -PathType Leaf)){return [string]$p} }catch{}
    }
    $candidates=@()
    $cmd=Get-Command python.exe -ErrorAction SilentlyContinue
    if($cmd -and $cmd.Source -notlike '*WindowsApps*'){$candidates+= $cmd.Source}
    $candidates+= (Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe')
    $candidates+= (Join-Path $env:ProgramFiles 'Python312\python.exe')
    foreach($p in $candidates){
      if(Test-Path -LiteralPath $p -PathType Leaf){try{
        $ok=& $p -c 'import sys;assert sys.version_info[:2]==(3,12) and sys.maxsize>2**32;print(sys.executable)' 2>$null
        if($LASTEXITCODE -eq 0 -and $ok){return [string]$ok}
      }catch{}}
    }
    return $null
}
try {
    try { $runLock=[System.IO.File]::Open((Join-Path $PSScriptRoot '.duty-run.lock'),[System.IO.FileMode]::OpenOrCreate,[System.IO.FileAccess]::ReadWrite,[System.IO.FileShare]::None) } catch { throw 'Похоже, START уже запущен или папка недоступна для записи. Второй процесс не запускаю.' }
    $drive=(Get-Item -LiteralPath $PSScriptRoot).PSDrive
    if($drive.Free -lt 15GB){Write-Warning 'Свободно менее 15 ГБ. Модель, WAV и Git могут заполнить диск.'}
    Write-Host 'ШЛЮЗ — один запуск, полный локальный RU-Stress. Никаких изменений существующей установки.'
    Write-Host "Лог: $log"
    Refresh-ProcessPath
    $node=Locate-Node
    if(-not $node){$node=Try-Fnm}
    if(-not $node){Install-Package 'OpenJS.NodeJS.LTS';$node=Locate-Node}
    if(-not $node){throw 'Node.js 24+ не найден после установки. Перезапустите START.cmd.'}
    Add-ProcessPath (Split-Path -Parent $node)
    $python=Locate-Python
    if(-not $python){Install-Package 'Python.Python.3.12' @('--architecture','x64');$python=Locate-Python}
    if(-not $python){throw 'Python 3.12 x64 не найден после установки. Перезапустите START.cmd.'}
    Add-ProcessPath (Split-Path -Parent $python)
    $env:SHLYUZ_PYTHON_EXE=$python
    $git=Get-Command git.exe -ErrorAction SilentlyContinue
    if(-not $git){Install-Package 'Git.Git';$git=Get-Command git.exe -ErrorAction SilentlyContinue}
    if(-not $git){throw 'Git не найден после установки. Перезапустите START.cmd.'}
    Run-Checked $node @('-v') 'Node.js'
    Run-Checked $python @('--version') 'Python'
    Run-Checked $git.Source @('--version') 'Git'
    $gh=Get-Command gh.exe -ErrorAction SilentlyContinue
    if($gh){
      try {
        $uJson=& $gh.Source api user --jq '{login:.login,id:.id}' 2>$null
        if($LASTEXITCODE -eq 0 -and $uJson){
          $u=$uJson | ConvertFrom-Json
          $permission=& $gh.Source api repos/ivan-s-2001/rubox --jq '.permissions.push' 2>$null
          if($LASTEXITCODE -eq 0 -and $permission -eq 'true'){
            $env:DUTY_AUTHOR_NAME=[string]$u.login
            $env:DUTY_AUTHOR_EMAIL=('{0}+{1}@users.noreply.github.com' -f $u.id,$u.login)
            # Process-local credential helper fallback. No global config and
            # no direct token access; Git speaks the gh credential protocol.
            $count=0
            if($env:GIT_CONFIG_COUNT){$count=[int]$env:GIT_CONFIG_COUNT}
            [Environment]::SetEnvironmentVariable("GIT_CONFIG_KEY_$count",'credential.https://github.com.helper','Process')
            [Environment]::SetEnvironmentVariable("GIT_CONFIG_VALUE_$count",'!gh auth git-credential','Process')
            $env:GIT_CONFIG_COUNT=[string]($count+1)

          } elseif($LASTEXITCODE -eq 0 -and $permission -eq 'false'){
            Write-Warning 'Текущая сессия gh не имеет права записи. Git может запросить другой аккаунт.'
          }
        }
      } catch { Write-Warning 'Не удалось проверить gh; продолжаю обычную проверку Git.' }
    }
    Write-Host 'До начала записи проверяю доступ к приватной ветке. Если Git попросит вход — войдите в браузере один раз.'
    Run-Checked $node @('oneclick-preflight.mjs') 'Git: клон, актуальность сценария, dry-run push'
    if($PreflightOnly){Write-Host 'Проверка завершена. Генерация не запускалась.';exit 0}
    $opts=@('--threads',[string]$Threads,'--seed',[string]$Seed)
    if($Cpu){$opts+='--cpu'};if($Fp32){$opts+='--fp32'}
    Write-Warning 'На CPU 3346 WAV могут занять десятки часов, возможна нехватка памяти. Повторный запуск продолжит.'
    Run-Checked $node (@('stress-run.mjs','test')+$opts) 'RU-Stress: проверенные пробы'
    Run-Checked $node (@('stress-run.mjs','full')+$opts) 'RU-Stress: весь банк, проверка и push'
    Write-Host 'Готово: полный банк и результат push проверены.'
    exit 0
} catch {
    Write-Host "Остановлено: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Повторите START.cmd после исправления указанной ошибки; WAV сохраняются. Лог: $log"
    exit 1
} finally {
    if($runLock){$runLock.Dispose()}
    try {Stop-Transcript | Out-Null} catch {}
}
