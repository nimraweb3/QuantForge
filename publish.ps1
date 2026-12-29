# Publish one fast-forward at a time and verify each remote update.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$repository = @()
if (Test-Path -LiteralPath '.local/history/HEAD') {
    $repository = @('--git-dir=.local/history')
}
$remote = 'https://github.com/nimraweb3/QuantForge.git'
function Get-QuantForgeMain {
    $line = git ls-remote --exit-code $remote refs/heads/main
    if ($LASTEXITCODE -ne 0) { throw 'Cannot read origin/main. Stopping before further pushes.' }
    return ($line -split '\s+')[0]
}
$head = git @repository rev-parse HEAD
if ($LASTEXITCODE -ne 0) { throw 'Local HEAD missing.' }
$previous = Get-QuantForgeMain
$pending = @(git @repository rev-list --reverse --first-parent "$previous..$head")
if ($LASTEXITCODE -ne 0) { throw 'Remote has unknown commits. Reconcile first.' }
foreach ($commit in $pending) {
    $parent = git @repository show -s --format=%P $commit
    if ($parent -ne $previous) { throw 'Not a linear continuation of main.' }
    $previous = $commit
}
if ($previous -ne $head) { throw 'Remote diverged.' }
foreach ($commit in $pending) {
    git @repository push $remote "${commit}:refs/heads/main"
    if ($LASTEXITCODE -ne 0) { throw "Stopped at $commit" }
    if ((Get-QuantForgeMain) -ne $commit) { throw "Remote verification failed for $commit" }
    git @repository log -1 --oneline $commit
}
Write-Output "Verified main at $head"
