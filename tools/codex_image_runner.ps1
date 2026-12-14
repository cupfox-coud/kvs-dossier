param([string]$Job)
[Console]::OutputEncoding = [Text.Encoding]::UTF8; $OutputEncoding = New-Object Text.UTF8Encoding $false
$ProgressPreference = 'SilentlyContinue'
$j = [IO.File]::ReadAllText($Job, [Text.Encoding]::UTF8) | ConvertFrom-Json
$work = Split-Path $Job
$log = [IO.Path]::ChangeExtension($Job, '.log')
$out = $j.outdir
$refs = @($j.refs | Where-Object { $_ })
foreach ($r in $refs) { if (-not (Test-Path -LiteralPath $r)) { "ERROR=reference image not found: $r"; 'DONE=2'; exit 2 } }

# Codex CLI only honours HTTPS_PROXY, not the Windows system proxy
if (-not $env:HTTPS_PROXY) {
  $is = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' -ErrorAction SilentlyContinue
  if ($is.ProxyEnable -eq 1 -and $is.ProxyServer) {
    $p = $is.ProxyServer
    if ($p -match '(?:^|;)https=([^;]+)') { $p = $Matches[1] } elseif ($p -match '(?:^|;)http=([^;]+)') { $p = $Matches[1] }
    if ($p -notmatch '://') { $p = "http://$p" }
    $env:HTTPS_PROXY = $p; $env:HTTP_PROXY = $p
  }
}
$codex = (Get-Command codex.cmd -ErrorAction SilentlyContinue).Source
if (-not $codex) { $codex = Join-Path $env:APPDATA 'npm\codex.cmd' }
if (-not (Test-Path -LiteralPath $codex)) { 'ERROR=codex CLI not found'; 'DONE=3'; exit 3 }

$imgArgs = ''; foreach ($r in $refs) { $imgArgs += ' -i "' + $r + '"' }
$t0 = Get-Date
Set-Location -LiteralPath $work
# cmd redirection keeps the UTF-8 prompt byte-exact (the PowerShell pipe turns Chinese into ??)
$pf = [IO.Path]::ChangeExtension($Job, '.txt')
[IO.File]::WriteAllText($pf, $j.prompt, (New-Object Text.UTF8Encoding $false))
$bat = [IO.Path]::ChangeExtension($Job, '.cmd')
$line = 'call "' + $codex + '" exec --skip-git-repo-check -s read-only -c model_reasoning_effort=low' + $imgArgs + ' - < "' + $pf + '" > "' + $log + '" 2>&1'
[IO.File]::WriteAllText($bat, "@echo off`r`nchcp 65001 >nul`r`n" + $line.Replace('%', '%%') + "`r`nexit /b %errorlevel%`r`n", (New-Object Text.UTF8Encoding $false))
& cmd.exe /d /c $bat
"EXIT=$LASTEXITCODE"
Get-Content -LiteralPath $log -Encoding UTF8 -Tail 4 | ForEach-Object { "LOG: $_" }
"LOGFILE=$log"
# Only this session's images: Codex stores them per session id, other sessions may be generating too
$m = Select-String -LiteralPath $log -Pattern 'session id: (\S+)' | Select-Object -First 1
$files = @()
if ($m) {
  $src = Join-Path $HOME ('.codex\generated_images\' + $m.Matches[0].Groups[1].Value)
  if (Test-Path -LiteralPath $src) { $files = @(Get-ChildItem -LiteralPath $src -Recurse -File | Where-Object { $_.LastWriteTime -gt $t0 } | Sort-Object LastWriteTime) }
}
if ($files.Count -eq 0) { 'ERROR=no image was generated'; 'DONE=1'; exit 1 }
New-Item -ItemType Directory -Force -Path $out | Out-Null
$i = 0
foreach ($f in $files) {
  $suffix = ''; if ($files.Count -gt 1) { $i++; $suffix = "-$i" }
  $dest = Join-Path $out ($j.name + $suffix + $f.Extension)
  if (Test-Path -LiteralPath $dest) { $dest = Join-Path $out ($j.name + $suffix + '-' + (Get-Date -Format 'HHmmssfff') + $f.Extension) }
  Copy-Item -LiteralPath $f.FullName -Destination $dest
  $tmp = Join-Path $work ([Guid]::NewGuid().ToString('N') + $f.Extension)
  Copy-Item -LiteralPath $f.FullName -Destination $tmp
  "SAVED=$dest"
  "FETCH=$($tmp -replace '\\','/')"
}
'DONE=0'
