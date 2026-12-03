#!/usr/bin/env pwsh
<#
  安装后回读：确认 desktop profile 装的是期望版本，且全部形象都在。

  用途：装完并重开 DSH 之后跑一次（也可以在 worker 里调用）。
  只读，不修改任何东西。
#>
[CmdletBinding()]
param(
  [string]$Profile = 'desktop',
  # Defaults to the version in the package.json next to this script's repo, so a
  # release bump does not leave a stale expectation that reports a false failure.
  [string]$ExpectedVersion = ''
)
$ErrorActionPreference = 'Stop'
if ([string]::IsNullOrWhiteSpace($ExpectedVersion)) {
  $repoPkg = Join-Path (Split-Path -Parent $PSScriptRoot) 'package.json'
  if (-not (Test-Path -LiteralPath $repoPkg)) { throw "缺少 -ExpectedVersion，且找不到 $repoPkg" }
  $ExpectedVersion = (Get-Content -Raw -LiteralPath $repoPkg | ConvertFrom-Json).version
  Write-Host "(期望版本取自 package.json：$ExpectedVersion)"
}
$pkgDir = Join-Path $env:USERPROFILE ".dsh\profiles\$Profile\node_modules\dsh-pets-multiworkers"
$fail = 0
function Check([string]$name, [bool]$ok, [string]$detail = '') {
  $mark = if ($ok) { 'OK  ' } else { 'FAIL'; $script:fail++ }
  Write-Host "$mark $name $detail"
}

Write-Host "=== 回读 $pkgDir ==="
Check '包目录存在' (Test-Path -LiteralPath $pkgDir)
if (-not (Test-Path -LiteralPath $pkgDir)) { exit 1 }

$pkg = Get-Content -Raw (Join-Path $pkgDir 'package.json') | ConvertFrom-Json
Check '版本' ($pkg.version -eq $ExpectedVersion) "= $($pkg.version) (期望 $ExpectedVersion)"

$roster = Get-Content -Raw (Join-Path $pkgDir 'docs\ai-sisters-roster.json') -ErrorAction SilentlyContinue
# The roster is authoring scaffolding and is not part of the published file set;
# what actually has to ship is the sixteen manifests plus their frames, checked
# below.
# Every curated companion must be present, not just the sixteen sisters: the fat
# fish and the two sprite2d whales ship too, and a packaging regression once
# dropped seventeen of them without failing any check.
# MIKU is intentionally absent: its 512x512 frames pushed the archive past the
# npm size limit, so it no longer ships. See SINGLE_PET_IDS.
$ids = @('whale-refined','blue-whale-business','whale-fish',
         'gemini','kimi','chatgpt','claude','claude-fish','claude-opus','grok',
         'qwen','qwq','glm','doubao','yuanbao','nvidia','copilot','minimax','ernie')
$missingDirs = @()
$missingFrames = @()
$checkedFrames = 0
foreach ($id in $ids) {
  $petJson = Join-Path $pkgDir "assets\$id\pet.json"
  if (-not (Test-Path -LiteralPath $petJson)) { $missingDirs += $id; continue }
  $m = Get-Content -Raw $petJson | ConvertFrom-Json
  if (-not $m.frames2d) { continue }
  # frames2d.dir names the frame root; a manifest may put frames under any
  # directory, so assuming 'frames' would silently report every track missing.
  $frameRoot = if ($m.frames2d.dir) { $m.frames2d.dir } else { 'frames' }
  foreach ($t in $m.frames2d.tracks.PSObject.Properties) {
    foreach ($f in $t.Value.frames) {
      $checkedFrames++
      $p = Join-Path $pkgDir ("assets\{0}\{1}\{2}\{3}" -f $id, $frameRoot, $t.Name, $f)
      if (-not (Test-Path -LiteralPath $p)) { $missingFrames += "$id/$($t.Name)/$f" }
    }
  }
}
Check "$($ids.Count) 个形象全部就位" ($missingDirs.Count -eq 0) $(if ($missingDirs) { "缺: $($missingDirs -join ',')" } else { '' })
Check "全部 $checkedFrames 帧存在" ($missingFrames.Count -eq 0) $(if ($missingFrames) { "缺 $($missingFrames.Count) 帧，如: $($missingFrames[0..([Math]::Min(4,$missingFrames.Count-1))] -join ',')" } else { '' })

# The whale must still be installable/selectable: it is the fallback look.
Check '鲸鱼娘仍随包' (Test-Path -LiteralPath (Join-Path $pkgDir 'assets\whale-refined\pet.json'))

# Desktop bridge manifest must agree with the shipped files, or the isolated
# desktop window refuses to patch itself in.
$bridgePath = Join-Path $pkgDir 'desktop\bridge-manifest.json'
if (Test-Path -LiteralPath $bridgePath) {
  $bridge = Get-Content -Raw $bridgePath | ConvertFrom-Json
  Check '桌面桥版本' ($bridge.version -eq $ExpectedVersion) "= $($bridge.version)"
  $bad = @()
  foreach ($f in $bridge.files.PSObject.Properties) {
    $p = Join-Path $pkgDir "desktop\$($f.Name)"
    if (-not (Test-Path -LiteralPath $p)) { $bad += "$($f.Name)(缺失)"; continue }
    $h = (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower()
    if ($h -ne $f.Value) { $bad += "$($f.Name)(哈希不符)" }
  }
  Check '桌面桥文件哈希' ($bad.Count -eq 0) $(if ($bad) { $bad -join ',' } else { '' })
} else {
  Check '桌面桥清单存在' $false
}

# Client bundle must know about the sisters (frames2d renderer + envelopes).
$client = Join-Path $pkgDir 'lib\client.js'
if (Test-Path -LiteralPath $client) {
  $text = Get-Content -Raw $client
  Check 'client 含 frames2d 渲染器' ($text -match 'frames2d')
  Check 'client 含新姐妹命中框' ($text -match 'gemini:idle')
} else {
  Check 'client.js 存在' $false
}

Write-Host ''
if ($fail -eq 0) { Write-Host '全部通过。' -ForegroundColor Green; exit 0 }
Write-Host "$fail 项未通过。" -ForegroundColor Red
exit 1
