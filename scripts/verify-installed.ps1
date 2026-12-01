#!/usr/bin/env pwsh
<#
  安装后回读：确认 desktop profile 真的换成了 1.6.0，且 16 位姐妹都在。

  用途：装完并重开 DSH 之后跑一次（也可以在 worker 里调用）。
  只读，不修改任何东西。
#>
[CmdletBinding()]
param(
  [string]$Profile = 'desktop',
  [string]$ExpectedVersion = '1.6.1'
)
$ErrorActionPreference = 'Stop'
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
$ids = @('whale-fish','gemini','kimi','chatgpt','claude','claude-fish','claude-opus','grok',
         'qwen','qwq','glm','doubao','yuanbao','nvidia','copilot','minimax','ernie')
$missingDirs = @()
$missingFrames = @()
foreach ($id in $ids) {
  $petJson = Join-Path $pkgDir "assets\$id\pet.json"
  if (-not (Test-Path -LiteralPath $petJson)) { $missingDirs += $id; continue }
  $m = Get-Content -Raw $petJson | ConvertFrom-Json
  $tracks = $m.frames2d.tracks
  foreach ($t in $tracks.PSObject.Properties) {
    $first = Join-Path $pkgDir ("assets\{0}\frames\{1}\{2}" -f $id, $t.Name, $t.Value.frames[0])
    if (-not (Test-Path -LiteralPath $first)) { $missingFrames += "$id/$($t.Name)" }
  }
}
Check '16 位 manifest 全部就位' ($missingDirs.Count -eq 0) $(if ($missingDirs) { "缺: $($missingDirs -join ',')" } else { '' })
Check '每条轨道首帧存在' ($missingFrames.Count -eq 0) $(if ($missingFrames) { "缺: $($missingFrames[0..([Math]::Min(4,$missingFrames.Count-1))] -join ',')" } else { '' })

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
