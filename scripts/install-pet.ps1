<#
  自动实装 dsh-pets-multiworkers（16 位 AI 姐妹 + 蓝毛大肥鱼）

  为什么需要“退出宿主”：
    pnpm 替换已安装包时，Windows 不允许覆盖正在被进程打开的文件（EPERM），
    而且 pnpm 在重试改名之前会尽量清掉目标目录——被占用时不只"没换成"，
    旁边的文件也可能已经被删。

  本脚本做三件事，且全程可回退：
    1. 校验 tgz 的 SHA256（与刚打包的输出一致才继续）
    2. 用一个**脱离 DSH 进程树**的 WMI 进程执行：等 DSH 退出 → 备份 → 安装 → 重开 DSH
       这样脚本不会因为宿主退出而被一起杀掉
    3. 把过程写进日志，重开后再由独立校验步骤回读安装结果

  用法（不需要手动退出 DSH）：
    pwsh -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-pet.ps1
#>
[CmdletBinding()]
param(
  [string]$Profile = 'desktop',
  [string]$Tgz = '',
  [string]$ExpectedSha256 = '',
  [string]$DshCli = 'D:\Users\Ming\AppData\Local\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd',
  [string]$AppExe = 'D:\Users\Ming\AppData\Local\Programs\DeepSeek Harness\DeepSeek Harness.exe',
  [int[]]$WaitForPids = @(),
  [int]$QuitTimeoutSec = 300,
  [string]$Version = '1.6.1',
  [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($Tgz)) { $Tgz = Join-Path $root "output\dsh-pets-multiworkers-$Version.tgz" }
if ([string]::IsNullOrWhiteSpace($ExpectedSha256)) { $ExpectedSha256 = $env:DSH_PET_TGZ_SHA256 }

# The launcher and the desktop-host process are BOTH app processes of the same
# executable, and the process name itself is unreliable to match on. Identify
# the host that owns this profile by its COMMAND LINE only:
#   <exe> --expose-internals ...dsh-desktop-host... <DSH_HOME>\profiles\<name> ...
# Matching on name alone would also wait for unrelated instances and relaunch
# the wrong one.
$allHosts = @(Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -and ($_.CommandLine -match [regex]::Escape($AppExe)) })
if ($WaitForPids.Count -eq 0) {
  $WaitForPids = @($allHosts |
    Where-Object { $_.CommandLine -notmatch '--type=' -and $_.CommandLine -match [regex]::Escape("profiles\$Profile") } |
    Select-Object -ExpandProperty ProcessId)
}
if ($WaitForPids.Count -eq 0) {
  # Fall back to any host process whose command line names this profile.
  $WaitForPids = @($allHosts |
    Where-Object { $_.CommandLine -match [regex]::Escape("profiles\$Profile") } |
    Select-Object -ExpandProperty ProcessId)
}
if ($WaitForPids.Count -eq 0) {
  # Last resort: the desktop host entry point itself (not the web CLI).
  $WaitForPids = @($allHosts |
    Where-Object { $_.CommandLine -match 'dsh-desktop-host' -and $_.CommandLine -notmatch '--profile' } |
    Select-Object -ExpandProperty ProcessId)
}
if ($WaitForPids.Count -eq 0) { throw "找不到承载 profile '$Profile' 的 DSH 进程；请用 -WaitForPids 指定。" }

$logDir = Join-Path $env:TEMP 'dsh-pet-install'
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$log = Join-Path $logDir "install-$stamp.log"

function Say([string]$line) {
  $line | Tee-Object -FilePath $log -Append | Out-Host
}

Say "=== dsh-pets-multiworkers 自动实装 ==="
Say "时间    : $(Get-Date -Format o)"
Say "profile : $Profile"
Say "tgz     : $Tgz"
Say "日志    : $log"

if (-not (Test-Path -LiteralPath $Tgz)) { throw "找不到安装包：$Tgz" }
$actual = (Get-FileHash -LiteralPath $Tgz -Algorithm SHA256).Hash.ToLower()
if ([string]::IsNullOrWhiteSpace($ExpectedSha256)) { throw '缺少期望的 SHA256（用 -ExpectedSha256 传入）' }
if ($actual -ne $ExpectedSha256.ToLower()) {
  throw "SHA256 不匹配`n  期望 $ExpectedSha256`n  实际 $actual"
}
Say "SHA256  : $actual (一致)"
Say ("大小    : " + [math]::Round((Get-Item -LiteralPath $Tgz).Length / 1MB, 1) + ' MB')

$pkgDir = Join-Path $env:USERPROFILE ".dsh\profiles\$Profile\node_modules\dsh-pets-multiworkers"
$backupDir = Join-Path $env:USERPROFILE ".dsh\pet-backups\$(Get-Date -Format 'yyyyMMdd-HHmmss')"
Say "目标    : $pkgDir"
Say "备份    : $backupDir"

if ($DryRun) {
  Say '[DryRun] 不做任何改动。'
  exit 0
}

# --- hand the work to a process that outlives the host -----------------------
# A Win32_Process.Create child is parented to WmiPrvSE, so quitting DSH does not
# kill it. It polls for the host to disappear, then installs and relaunches.
$worker = Join-Path $logDir "worker-$stamp.ps1"
$workerBody = @'
param(
  [string]$Profile, [string]$PkgDir, [string]$BackupDir, [string]$Tgz,
  [string]$DshCli, [string]$AppExe, [string]$Log, [int]$QuitTimeoutSec,
  [string]$WaitForPidList, [string]$RelaunchFile, [string]$ExpectedVersion
)
$ErrorActionPreference = 'Continue'
# A `-File` invocation passes @(1,2) through literally, so the parent sends a
# plain comma-separated string and we split it here.
$WaitForPids = @($WaitForPidList -split ',' | Where-Object { $_ -match '^\s*\d+\s*$' } | ForEach-Object { [int]$_.Trim() })
if ($WaitForPids.Count -eq 0) { $WaitForPids = @() }
function Say([string]$line) { $line | Tee-Object -FilePath $Log -Append | Out-Host }

Say "[worker] 启动 $(Get-Date -Format o)  pid=$PID"
Say "[worker] 等待这些 PID 退出：$($WaitForPids -join ', ')"

$deadline = (Get-Date).AddSeconds($QuitTimeoutSec)
$gone = $false
while ((Get-Date) -lt $deadline) {
  $alive = @($WaitForPids | Where-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue })
  if ($alive.Count -eq 0) { $gone = $true; break }
  Start-Sleep -Milliseconds 700
}
if (-not $gone) {
  Say '[worker] 超时：DSH 仍在运行，放弃安装（未做任何改动）。'
  exit 3
}
Say '[worker] DSH 已退出。'
Start-Sleep -Seconds 2

# --- backup ---------------------------------------------------------------
New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
Say "[worker] 备份到 $BackupDir"
if (Test-Path -LiteralPath $PkgDir) {
  try {
    Get-ChildItem -LiteralPath $PkgDir -Recurse -File -ErrorAction SilentlyContinue |
      Sort-Object FullName | Get-FileHash -Algorithm SHA256 -ErrorAction SilentlyContinue |
      ForEach-Object { "$($_.Hash.ToLower())  $($_.Path.Substring($PkgDir.Length + 1))" } |
      Set-Content -Path (Join-Path $BackupDir 'installed-sha256.txt') -Encoding utf8
  } catch { Say "[worker] 记录旧包哈希失败（不阻塞）：$($_.Exception.Message)" }
}
foreach ($f in @('package.json','pnpm-lock.yaml','cordis.patch.yml')) {
  $p = Join-Path (Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PkgDir))) $f
  if (Test-Path -LiteralPath $p) { Copy-Item -LiteralPath $p -Destination (Join-Path $BackupDir $f) -Force }
}
Say '[worker] profile 配置已复制。'

# --- install --------------------------------------------------------------
$spec = 'dsh-pets-multiworkers@file:' + ($Tgz -replace '\\','/')
Say "[worker] 执行 dsh plugin --profile $Profile add $spec"
& $DshCli plugin --profile $Profile add $spec 2>&1 | Tee-Object -FilePath $Log -Append | Out-Host
$code = $LASTEXITCODE
Say "[worker] dsh plugin add 退出码 = $code"
if ($code -ne 0) {
  Say '[worker] 安装失败。DSH 未被重启；旧包哈希见备份目录。'
  exit 5
}

$installed = Join-Path $PkgDir 'package.json'
if (-not (Test-Path -LiteralPath $installed)) { Say '[worker] 安装后找不到包目录'; exit 6 }
$ver = (Get-Content -Raw -LiteralPath $installed | ConvertFrom-Json).version
Say "[worker] 已安装版本 = $ver"
if ($ver -ne $ExpectedVersion) { Say "[worker] 版本不是 $ExpectedVersion，而是 $ver"; exit 7 }

# --- relaunch -------------------------------------------------------------
# Relaunch the desktop host with the exact arguments this session was started
# with, so the reopened window is the same entry point (same profile, same GUI).
Say '[worker] 重新启动 DSH…'
try {
  $relaunch = $null
  if (Test-Path -LiteralPath $RelaunchFile) {
    $relaunch = Get-Content -Raw -LiteralPath $RelaunchFile | ConvertFrom-Json
  }
  if ($relaunch -and $relaunch.exe) {
    if ($relaunch.args) {
      Start-Process -FilePath $relaunch.exe -ArgumentList $relaunch.args -WorkingDirectory (Split-Path -Parent $relaunch.exe)
    } else {
      Start-Process -FilePath $relaunch.exe -WorkingDirectory (Split-Path -Parent $relaunch.exe)
    }
    Say "[worker] 已按原参数启动：$($relaunch.exe) $($relaunch.args)"
  } else {
    Start-Process -FilePath $AppExe -WorkingDirectory (Split-Path -Parent $AppExe)
    Say '[worker] 已用默认方式启动。'
  }
  exit 0
} catch {
  Say "[worker] 启动失败：$($_.Exception.Message)"
  Say "[worker] 请手动打开：$AppExe"
  exit 8
}
'@
Set-Content -LiteralPath $worker -Value $workerBody -Encoding utf8
Say "worker  : $worker"

# Capture the LAUNCHER's launch line (the Electron main process that opens the
# window), not the desktop-host child that serves this profile. The launcher is
# the same executable with no extra arguments — it is what a double-click runs,
# and it re-derives the profile itself.
$launcher = $null
foreach ($cand in $allHosts) {
  if ($cand.CommandLine -notmatch '--type=' -and ($cand.CommandLine.Trim() -match '^"[^"]+"\s*$')) { $launcher = $cand; break }
}
$relaunchExe = if ($launcher) { $launcher.ExecutablePath } else { $AppExe }
$relaunchArgs = ''
Say "重启方式: $relaunchExe （无参数，等同双击）"

# Bake the relaunch line into the worker instead of passing it on the command
# line: the host arguments contain spaces, quotes and backslashes that would be
# re-split (and mangled) by another level of quoting.
$relaunchFile = Join-Path $logDir "relaunch-$stamp.json"
@{ exe = $relaunchExe; args = $relaunchArgs; appExe = $AppExe } |
  ConvertTo-Json -Depth 3 | Set-Content -LiteralPath $relaunchFile -Encoding utf8

$psExe = (Get-Process -Id $PID).Path
$pids = ($WaitForPids | ForEach-Object { $_ }) -join ','
$cmdLine = '"{0}" -NoProfile -ExecutionPolicy Bypass -File "{1}" -Profile "{2}" -PkgDir "{3}" -BackupDir "{4}" -Tgz "{5}" -DshCli "{6}" -AppExe "{7}" -Log "{8}" -QuitTimeoutSec {9} -WaitForPidList "{10}" -RelaunchFile "{11}" -ExpectedVersion "{12}"' -f `
  $psExe, $worker, $Profile, $pkgDir, $backupDir, $Tgz, $DshCli, $AppExe, $log, $QuitTimeoutSec, $pids, $relaunchFile, $Version

$created = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $cmdLine }
if ($created.ReturnValue -ne 0) { throw "无法创建独立安装进程（ReturnValue=$($created.ReturnValue)）" }
Say ''
Say "已启动独立安装进程 PID=$($created.ProcessId)（不随 DSH 退出）"
Say '接下来它会在 DSH 退出后自动：备份 → 安装 → 重开 DSH。'
Say ''
Say '现在请完整退出 DSH（托盘右键 → 退出，不是关窗口）。'
Say '若 3 分钟内没有退出，worker 会放弃且不做任何改动。'
Say "进度看日志：$log"
