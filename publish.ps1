# Publish only existing commits. Never stage user files or force an update.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$repository = @()
if (Test-Path -LiteralPath '.local/history/HEAD') {
    $repository = @('--git-dir=.local/history')
}
$remote = 'https://github.com/nimraweb3/QuantForge.git'
$head = git @repository rev-parse refs/heads/main
if ($LASTEXITCODE -ne 0) { throw 'No main branch. Clone the supplied bundle first.' }
git @repository push $remote refs/heads/main:refs/heads/main
if ($LASTEXITCODE -ne 0) { throw 'Push failed. Local history is intact.' }
$actual = git ls-remote $remote refs/heads/main
if ($LASTEXITCODE -ne 0 -or !$actual -or ($actual -split '\s+')[0] -ne $head) {
    throw 'Remote verification failed.'
}
Write-Output "Verified main at $head"
