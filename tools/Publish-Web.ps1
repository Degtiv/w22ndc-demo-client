# Publish one committed revision. The HTML switch is atomic so open tabs keep their assets.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Revision,
    [Parameter(Mandatory)][string]$Destination
)
$ErrorActionPreference = 'Stop'
$repository = Split-Path -Parent $PSScriptRoot
$commit = git -C $repository rev-parse --verify --end-of-options "$Revision^{commit}"
if ($LASTEXITCODE -or $commit -notmatch '^[0-9a-f]{40}$') { throw 'Unknown client revision' }
$workspace = Join-Path ([IO.Path]::GetTempPath()) ('w22ndc-web-' + [guid]::NewGuid())
$null = New-Item -ItemType Directory -Path $workspace
try {
    $archive = Join-Path $workspace 'client.zip'
    git -C $repository archive --format=zip "--output=$archive" $commit public DemoClient.java
    if ($LASTEXITCODE) { throw 'Cannot export client' }
    Expand-Archive -LiteralPath $archive -DestinationPath $workspace
    $source = Join-Path $workspace 'public'
    $java = Get-Content -LiteralPath "$workspace/DemoClient.java" -Raw
    if ($java -notmatch 'public static final String VERSION = "([0-9.]+-[0-9]+)"') { throw 'Missing version' }
    $version = $Matches[1]
    $index = Join-Path $source 'index.html'
    $html = Get-Content -LiteralPath $index -Encoding UTF8 -Raw
    $html = $html.Replace('<head>', @"
<head>
    <meta name="robots" content="noindex,nofollow,noarchive">
    <meta name="w22ndc-web" content="$version">
    <meta name="referrer" content="same-origin">
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self' blob: wss://w22ndc.sknt.ru; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'">
"@)
    $html = $html -replace '(src|href)="/(?!/)', ('$1="./' + $commit + '/')
    $html = $html.Replace('id="server-draft"', 'id="server-draft" readonly')
    if (!$html.Contains("./$commit/client.js") -or !(Test-Path "$source/web-transport.js")) { throw 'Incomplete web client' }
    Remove-Item -LiteralPath $index
    $root = [IO.Directory]::CreateDirectory($Destination).FullName
    $assets = Join-Path $root $commit
    if (!(Test-Path -LiteralPath $assets)) {
        $stage = Join-Path $root ('.stage-' + [guid]::NewGuid())
        Copy-Item -LiteralPath $source -Destination $stage -Recurse
        [IO.Directory]::Move($stage, $assets)
    }
    $pending = Join-Path $root ('index-' + [guid]::NewGuid() + '.tmp')
    [IO.File]::WriteAllText($pending, $html, [Text.UTF8Encoding]::new($false))
    $target = Join-Path $root 'index.html'
    if (Test-Path -LiteralPath $target) { [IO.File]::Replace($pending, $target, [NullString]::Value) }
    else { [IO.File]::Move($pending, $target) }
    Write-Output "Published $version ($commit) to $root"
} finally {
    Remove-Item -LiteralPath $workspace -Recurse -Force
}
