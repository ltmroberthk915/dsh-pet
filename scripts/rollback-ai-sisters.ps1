#!/usr/bin/env pwsh
<#
.SYNOPSIS
  Revert the AI sisters port to any checkpoint.

.DESCRIPTION
  This workspace became a git repository at the pristine v1.5.1 state
  (tag: baseline-v1.5.1) right before the port started. Every port step is
  its own commit on branch feat/ai-sisters, so anything can be undone.

  Safe by default: with no -Mode the workspace is only INSPECTED.
  Nothing is deleted unless you pass -Mode rollback and confirm.

.PARAMETER Mode
  status    Show what changed since a checkpoint (default).
  soft      Move HEAD back; keep every file on disk (review, then re-commit).
  hard      Discard all changes since the checkpoint. DESTRUCTIVE.
  list      List every checkpoint commit on the port branch.

.PARAMETER Checkpoint
  A tag, branch, or commit to return to. Defaults to baseline-v1.5.1.

.EXAMPLE
  ./scripts/rollback-ai-sisters.ps1
  Show every commit since baseline and the current diff summary.

.EXAMPLE
  ./scripts/rollback-ai-sisters.ps1 -Mode hard -Checkpoint baseline-v1.5.1
  Return the workspace to the pristine v1.5.1 state, discarding the port.

.NOTES
  - Never touches artwork/ or output/ (both are git-ignored by design).
  - Never deletes node_modules (a junction to a shared store).
#>
[CmdletBinding()]
param(
  [ValidateSet('status', 'soft', 'hard', 'list')]
  [string]$Mode = 'status',
  [string]$Checkpoint = 'baseline-v1.5.1'
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo

function Assert-GitRepo {
  git rev-parse --is-inside-work-tree 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Not a git repository: $repo" }
}

function Resolve-Checkpoint([string]$name) {
  $sha = git rev-parse --verify --quiet "$name^{commit}" 2>$null
  if (-not $sha) { throw "Unknown checkpoint: $name" }
  return $sha.Trim()
}

Assert-GitRepo
$target = Resolve-Checkpoint $Checkpoint
$head = (git rev-parse HEAD).Trim()

switch ($Mode) {
  'list' {
    Write-Host "Checkpoints reachable from HEAD, newest first:" -ForegroundColor Cyan
    git log --oneline --decorate HEAD
    Write-Host ""
    Write-Host "Baseline tag: " -NoNewline
    git rev-parse --short $target
  }

  'status' {
    Write-Host "Repository: $repo" -ForegroundColor DarkGray
    Write-Host "Branch    : $((git branch --show-current).Trim())" -ForegroundColor DarkGray
    Write-Host "HEAD      : $($head.Substring(0,7))" -ForegroundColor DarkGray
    Write-Host "Checkpoint: $Checkpoint ($($target.Substring(0,7)))" -ForegroundColor DarkGray
    Write-Host ""

    $ahead = git rev-list --count "$target..HEAD"
    Write-Host "Commits since checkpoint: $ahead" -ForegroundColor Yellow
    if ($ahead -gt 0) { git log --oneline "$target..HEAD" }

    Write-Host ""
    $dirty = (git status --porcelain | Measure-Object).Count
    if ($dirty -eq 0) {
      Write-Host "Working tree is clean." -ForegroundColor Green
    } else {
      Write-Host "Uncommitted files: $dirty" -ForegroundColor Yellow
      git status --short
    }

    Write-Host ""
    Write-Host "To review every change since the checkpoint:" -ForegroundColor Cyan
    Write-Host "  git diff $Checkpoint --stat"
    Write-Host "To undo everything (keeps files, lets you re-commit):" -ForegroundColor Cyan
    Write-Host "  ./scripts/rollback-ai-sisters.ps1 -Mode soft -Checkpoint $Checkpoint"
    Write-Host "To discard everything (destructive):" -ForegroundColor Cyan
    Write-Host "  ./scripts/rollback-ai-sisters.ps1 -Mode hard -Checkpoint $Checkpoint"
  }

  'soft' {
    Write-Host "Soft reset to $Checkpoint ($($target.Substring(0,7)))" -ForegroundColor Yellow
    Write-Host "All files stay on disk; the port commits become uncommitted changes."
    git reset --mixed $target | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "reset failed" }
    Write-Host ""
    Write-Host "Done. HEAD is now $Checkpoint." -ForegroundColor Green
    Write-Host "Inspect with: git status --short" -ForegroundColor Cyan
    Write-Host "Restore a step with: git checkout <sha> -- ." -ForegroundColor Cyan
  }

  'hard' {
    if ($target -eq $head) {
      Write-Host "Already at $Checkpoint; only uncommitted changes are discarded." -ForegroundColor Yellow
    } else {
      Write-Host "This DISCARDS every commit and file change after $Checkpoint." -ForegroundColor Red
      Write-Host "  from: $(git log --oneline -1 $head)"
      Write-Host "  to  : $(git log --oneline -1 $target)"
    }
    $answer = Read-Host "Type the word CONFIRM to proceed"
    if ($answer -ne 'CONFIRM') {
      Write-Host "Cancelled. Nothing changed." -ForegroundColor Green
      return
    }
    git reset --hard $target | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "reset failed" }
    # Port-generated assets live outside git only if untracked; remove the ones
    # this port is known to create, and only those.
    $generated = @(
      'assets/gemini', 'assets/chatgpt', 'assets/claude', 'assets/kimi',
      'assets/glm', 'assets/qwen', 'assets/qwq', 'assets/grok',
      'assets/doubao', 'assets/yuanbao', 'assets/nvidia', 'assets/copilot',
      'assets/minimax', 'assets/ernie', 'assets/claude-fish', 'assets/claude-opus'
    )
    foreach ($dir in $generated) {
      $path = Join-Path $repo $dir
      if (Test-Path $path) {
        Write-Host "Removing untracked generated assets: $dir" -ForegroundColor DarkYellow
        Remove-Item -LiteralPath $path -Recurse -Force
      }
    }
    Write-Host ""
    Write-Host "Workspace is back at $Checkpoint." -ForegroundColor Green
    git status --short
  }
}
