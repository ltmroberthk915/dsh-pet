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
  # The worker is inert while it waits — one existence check every 700 ms — so an
  # impatient timeout buys nothing and fails silently: the first run used 300 s
  # and expired while the user was still busy, installing nothing. Default to
  # effectively unbounded; pass a positive value only when a deadline is wanted.
  [int]$QuitTimeoutSec = 0,
  [string]$Version = '1.6.1',
  [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($Tgz)) { $Tgz = Join-Path $root "output\dsh-pets-multiworkers-$Version.tgz" }
if ([string]::IsNullOrWhiteSpace($ExpectedSha256)) { $ExpectedSha256 = $env:DSH_PET_TGZ_SHA256 }

$dshRoot = if ($env:DSH_HOME) { $env:DSH_HOME } else { Join-Path $env:USERPROFILE '.dsh' }
$profileDir = [IO.Path]::GetFullPath((Join-Path $dshRoot "profiles\$Profile"))
$profileArg = '(?:^|\s)"?' + [regex]::Escape($profileDir) + '"?(?=\s|$)'
$appProcesses = @(Get-CimInstance Win32_Process | Where-Object {
  $_.ExecutablePath -eq $AppExe -and $_.SessionId -eq [Diagnostics.Process]::GetCurrentProcess().SessionId
})
$hosts = @($appProcesses | Where-Object {
  $_.CommandLine -match '[/\\]dsh-desktop-host[/\\]lib[/\\]index\.js' -and $_.CommandLine -match $profileArg
})
if ($hosts.Count -gt 1 -and $WaitForPids.Count) {
  $hosts = @($hosts | Where-Object { $_.ProcessId -in $WaitForPids -or $_.ParentProcessId -in $WaitForPids })
}
if ($hosts.Count -ne 1) { throw "无法唯一识别 profile '$profileDir' 的 desktop Host。" }
$launcher = $appProcesses | Where-Object ProcessId -eq $hosts[0].ParentProcessId
if (!$launcher) { throw '无法核对 Host 所属的桌面主进程。' }
$WaitForPids = @(($WaitForPids + @($launcher.ProcessId, $hosts[0].ProcessId)) | Sort-Object -Unique)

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

$pkgDir = Join-Path $profileDir 'node_modules\dsh-pets-multiworkers'
$backupDir = Join-Path $dshRoot "pet-backups\$(Get-Date -Format 'yyyyMMdd-HHmmss')"
Say "目标    : $pkgDir"
Say "等待退出: 桌面 PID=$($launcher.ProcessId)，Host PID=$($hosts[0].ProcessId)"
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

# QuitTimeoutSec <= 0 means wait indefinitely.
$deadline = if ($QuitTimeoutSec -gt 0) { (Get-Date).AddSeconds($QuitTimeoutSec) } else { $null }
$gone = $false
# A silent multi-minute wait is indistinguishable from a dead worker, so report
# liveness while polling.
$lastBeat = Get-Date
while ($true) {
  $alive = @($WaitForPids | Where-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue })
  if ($alive.Count -eq 0) { $gone = $true; break }
  if ($deadline -and (Get-Date) -ge $deadline) { break }
  if (((Get-Date) - $lastBeat).TotalSeconds -ge 300) {
    $left = if ($deadline) { "$([int]($deadline - (Get-Date)).TotalSeconds) 秒" } else { '不限' }
    Say "[worker] 仍在等待 PID $($alive -join ', ') 退出，剩余 $left"
    $lastBeat = Get-Date
  }
  Start-Sleep -Milliseconds 700
}
if (-not $gone) {
  Say '[worker] 超时：DSH 仍在运行，放弃安装（未做任何改动）。'
  exit 3
}
Say '[worker] DSH 已退出。'
Start-Sleep -Seconds 2

# --- pre-flight: refuse to start a half-install ------------------------------
# pnpm replaces the directory wholesale. If any file were held open, the result
# would be a partially populated package, which is worse than not installing.
# Nothing in this plugin is a native module, so a clean exclusive open of every
# file proves the swap is safe.
if (Test-Path -LiteralPath $PkgDir) {
  $lockedFiles = @()
  Get-ChildItem -LiteralPath $PkgDir -Recurse -File -Force -ErrorAction SilentlyContinue | ForEach-Object {
    try { $s = [IO.File]::Open($_.FullName, 'Open', 'Read', 'None'); $s.Close() }
    catch { $lockedFiles += $_.FullName }
  }
  if ($lockedFiles.Count -gt 0) {
    Say "[worker] 有 $($lockedFiles.Count) 个文件仍被占用，放弃安装以免留下半成品。"
    $lockedFiles | Select-Object -First 10 | ForEach-Object { Say "  $_" }
    exit 4
  }
  Say '[worker] 预检通过：目标包无文件占用。'
}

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
  $p = Join-Path (Split-Path -Parent (Split-Path -Parent $PkgDir)) $f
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

$relaunchExe = $launcher.ExecutablePath
$launchLine = [regex]::Match($launcher.CommandLine, '^\s*(?:"[^"]+"|\S+)(?:\s+(.*))?\s*$', 'Singleline')
if (!$launchLine.Success) { throw '无法读取桌面启动参数。' }
$relaunchArgs = $launchLine.Groups[1].Value
Say "重启方式: $relaunchExe（沿用桌面原参数）"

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

$skipEnv = @('ELECTRON_RUN_AS_NODE','NODE_CHANNEL_FD','NODE_CHANNEL_SERIALIZATION_MODE','DSH_PRIMARY_RUNTIME')
$workerEnv = [Environment]::GetEnvironmentVariables().GetEnumerator() | Where-Object { $_.Key -notin $skipEnv } | ForEach-Object { "$($_.Key)=$($_.Value)" }
$startup = New-CimInstance Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = [uint16]0; EnvironmentVariables = [string[]]$workerEnv }
$created = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $cmdLine; ProcessStartupInformation = $startup }
if ($created.ReturnValue -ne 0) { throw "无法创建独立安装进程（ReturnValue=$($created.ReturnValue)）" }
Write-Host ''
Say "已启动独立安装进程 PID=$($created.ProcessId)（不随 DSH 退出）"
Say '接下来它会在 DSH 退出后自动：备份 → 预检 → 安装 → 重开 DSH。'
Say ''
Say "【推荐】在会话内调用 session_telecom_restart，text 写下一步，并传 installerPid=$($created.ProcessId)。"
Say '  该工具会由插件关闭桌面，且因 installerPid 存在而**不自行重开**，把重开交给本安装进程；'
Say '  新桌面启动后插件会自动把 text 续接回原会话，安装与恢复一步到位，无需手动退出 DSH。'
Say ''
Say "【备选】从托盘完整退出 DSH。本进程会一直等，不设时限，你有多少时间都行。"
Say "进度看日志：$log"
