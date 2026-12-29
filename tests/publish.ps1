# Test fast-forward ordering, a simulated interruption and a safe restart.
# Only the remote transport is stubbed. Revision traversal uses the real checkout.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
$gitExe = (Get-Command git -CommandType Application | Select-Object -First 1).Source
$dir = @()
if (Test-Path '.local/history/HEAD') { $dir=@('--git-dir=.local/history') }
$chain = @(& $gitExe @dir rev-list --reverse --first-parent HEAD)
if ($chain.Count -lt 4) { throw 'Test requires at least four commits' }
$transport=@{cursor=0}
$transport.interrupt=$true
$transport.attempts=0
function Invoke-QuantForgeTestGit {
    if ($args[0] -eq 'ls-remote') {
        $global:LASTEXITCODE=0
        return "$($chain[$transport.cursor]) refs/heads/main"
    }
    if ('push' -in $args) {
        $params = @($args | Where-Object { $_ -notlike '--git-dir=*' })
        $transport.attempts++
        $next=$chain[$transport.cursor+1]
        if ($params.Count -ne 3 -or $params[1] -ne 'https://github.com/nimraweb3/QuantForge.git' -or $params[2] -ne "${next}:refs/heads/main") {
            throw 'Push skipped a commit or has an unexpected destination'
        }
        if ($transport.interrupt -and $transport.cursor -eq 2) {
            $global:LASTEXITCODE=1
            return
        }
        $transport.cursor++
        $global:LASTEXITCODE=0
        return
    }
    $argsForTest=$args
    if (-not (@('rev-parse','rev-list','show','log') | Where-Object { $_ -in $argsForTest })) { throw 'Unexpected git invocation' }
    & $gitExe @args
}
Set-Alias -Scope Script -Name git -Value Invoke-QuantForgeTestGit
try {
    & ./publish.ps1 | Out-Null
    throw 'Expected the third push to fail'
} catch {
    if ($_.Exception.Message -notlike 'Stopped at *') { throw }
}
if ($transport.cursor -ne 2) {throw 'Failure did not stop publication'}
$transport.interrupt=$false
& ./publish.ps1 | Out-Null
& ./publish.ps1 | Out-Null
if ($transport.cursor -ne ($chain.Count-1) -or $transport.attempts -ne $chain.Count) {throw 'Unexpected push count'}
Write-Output "PASS simulated transport: $($transport.cursor) individual commits, failed third push retried once, no duplicate updates"
