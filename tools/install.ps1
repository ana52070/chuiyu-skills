<#
.SYNOPSIS
  Install skills from chuiyu-skills into an agent's skills directory (Windows copy mode).

.EXAMPLE
  .\tools\install.ps1 -Target claude -DryRun
  .\tools\install.ps1 -Target codex -Profile core
  .\tools\install.ps1 -Target openclaw
  .\tools\install.ps1 -Target C:\path\to\skills -Profile work
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Target,

    [ValidateSet("all", "core", "work", "infra", "personal")]
    [string]$Profile = "all",

    [switch]$DryRun
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
$SkillsDir = Join-Path $RepoRoot "skills"

switch ($Target) {
    "claude" {
        $TargetDir = Join-Path $HOME ".claude\skills"
    }
    "codex" {
        $TargetDir = Join-Path $HOME ".codex\skills"
    }
    "openclaw" {
        if ($env:OPENCLAW_SKILLS) {
            $TargetDir = $env:OPENCLAW_SKILLS
        } else {
            $TargetDir = Join-Path $HOME ".openclaw\workspace\skills"
        }
    }
    default {
        $TargetDir = $Target
    }
}

function Get-SkillProfile {
    param([string]$SkillMdPath)

    $lines = Get-Content -Path $SkillMdPath -Encoding UTF8
    $inFrontmatter = $false
    $inMetadata = $false

    foreach ($line in $lines) {
        if (-not $inFrontmatter) {
            if ($line.Trim() -eq "---") {
                $inFrontmatter = $true
                continue
            }
            return ""
        }

        if ($line.Trim() -eq "---") {
            break
        }

        if ($line -match "^metadata:\s*$") {
            $inMetadata = $true
            continue
        }

        if ($inMetadata) {
            if ($line -match "^[^\s#]") {
                $inMetadata = $false
                continue
            }
            if ($line -match "^\s+profile:\s*(.+?)\s*$") {
                $val = $Matches[1] -replace "\s+#.*$", ""
                $val = $val.Trim().Trim('"').Trim("'")
                return $val
            }
        }
    }

    return ""
}

if (-not (Test-Path -LiteralPath $SkillsDir -PathType Container)) {
    Write-Output "No skills directory found at $SkillsDir."
    exit 0
}

$totalFound = 0
$installed = 0
$skipped = 0

Write-Output "Target: $TargetDir (mode: copy, profile: $Profile, dry-run: $([bool]$DryRun))"

$entries = Get-ChildItem -LiteralPath $SkillsDir -Directory | Sort-Object Name
foreach ($entry in $entries) {
    if ($entry.Name.StartsWith(".")) {
        continue
    }

    $skillMd = Join-Path $entry.FullName "SKILL.md"
    if (-not (Test-Path -LiteralPath $skillMd -PathType Leaf)) {
        continue
    }

    $skillProfile = Get-SkillProfile -SkillMdPath $skillMd
    if ($Profile -ne "all" -and $skillProfile -ne $Profile) {
        continue
    }

    $totalFound++
    $dest = Join-Path $TargetDir $entry.Name

    if (Test-Path -LiteralPath $dest) {
        Write-Output "SKIP: $dest (already exists)"
        $skipped++
        continue
    }

    if ($DryRun) {
        Write-Output "DRY-RUN [copy]: $($entry.FullName) -> $dest"
        $installed++
        continue
    }

    if (-not (Test-Path -LiteralPath $TargetDir)) {
        New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
    }
    Copy-Item -LiteralPath $entry.FullName -Destination $dest -Recurse
    Write-Output "COPIED: $($entry.FullName) -> $dest"
    $installed++
}

if ($totalFound -eq 0) {
    Write-Output "No matching skills found (profile: $Profile)."
} else {
    Write-Output "Done: $installed processed, $skipped skipped."
}
