[CmdletBinding()]
param(
    [string]$SdkRoot = $env:ANDROID_HOME,
    [string]$JavaHome = $env:JAVA_HOME,
    [switch]$Bundle,
    [string]$SigningStore,
    [string]$SigningAlias,
    [securestring]$SigningPassword
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$output = Join-Path $repo 'target/android'
$build = Join-Path $output 'build'
$build = Join-Path $build ([guid]::NewGuid().ToString('N'))
$compiledClasses = Join-Path $build 'classes'
New-Item -ItemType Directory -Force -Path $compiledClasses | Out-Null

if (!$SdkRoot) { $SdkRoot = $env:ANDROID_SDK_ROOT }
if (!$SdkRoot) {
    $localSdk = Join-Path $env:LOCALAPPDATA 'Android/Sdk'
    $SdkRoot = if (Test-Path -LiteralPath $localSdk) { $localSdk } else { Join-Path $repo 'target/android-sdk' }
}
$platform = Join-Path $SdkRoot 'platforms/android-36/android.jar'
$buildTools = Join-Path $SdkRoot 'build-tools/35.0.0'
if (!(Test-Path -LiteralPath $platform)) {
    $platform = Join-Path $SdkRoot 'platform-36-package/android-36/android.jar'
}
if (!(Test-Path -LiteralPath (Join-Path $buildTools 'aapt2.exe'))) {
    $buildTools = Join-Path $SdkRoot 'build-tools-package/android-15'
}
if (!(Test-Path -LiteralPath $platform) -or !(Test-Path -LiteralPath (Join-Path $buildTools 'aapt2.exe'))) {
    throw 'Install Android SDK Platform 36 and Build-Tools 35.0.0, then pass -SdkRoot.'
}

if (!$JavaHome) {
    $javacOnPath = Get-Command javac.exe -ErrorAction SilentlyContinue
    if ($javacOnPath) { $JavaHome = Split-Path -Parent (Split-Path -Parent $javacOnPath.Source) }
}
if (!$JavaHome) {
    $cachedJdk = Join-Path $env:LOCALAPPDATA 'w22ndc-tools/jdk21'
    $JavaHome = (Get-ChildItem -LiteralPath $cachedJdk -Directory -ErrorAction SilentlyContinue |
        Select-Object -First 1).FullName
}
if (!$JavaHome -or !(Test-Path -LiteralPath (Join-Path $JavaHome 'bin/javac.exe'))) {
    throw 'Provide JDK 21 with -JavaHome or JAVA_HOME.'
}
$env:JAVA_HOME = $JavaHome
$jdkBin = Join-Path $JavaHome 'bin'

function Invoke-BuildTool {
    param([string]$Tool, [string[]]$Arguments)
    & $Tool @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$(Split-Path -Leaf $Tool) failed with exit code $LASTEXITCODE." }
}

$clientSource = Get-Content -LiteralPath (Join-Path $repo 'DemoClient.java') -Raw
$clientVersion = [regex]::Match($clientSource, 'VERSION = "((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)-(?:\d{2}|[1-9]\d{2,}))"')
if (!$clientVersion.Success) { throw 'Cannot read the client version.' }
$version = $clientVersion.Groups[1].Value
$versionCode = 0
$codeFile = Join-Path $PSScriptRoot 'version-code'
if (![int]::TryParse((Get-Content -LiteralPath $codeFile -Raw).Trim(), [ref]$versionCode) -or
    $versionCode -lt 1 -or $versionCode -gt 2100000000) {
    throw 'Invalid Android version-code.'
}
$minSdk = 26
$targetSdk = 36
$resources = Join-Path $build 'resources.zip'
$unsigned = Join-Path $build 'unsigned.apk'
$aligned = Join-Path $build 'aligned.apk'
$jar = Join-Path $build 'client.jar'
$apk = Join-Path $output "w22ndc-android-$version.apk"
$key = if ($SigningStore) { (Resolve-Path -LiteralPath $SigningStore).Path } else { Join-Path $output 'local-signing.p12' }
if ($SigningStore -and !$SigningAlias) { throw 'Provide -SigningAlias with -SigningStore.' }
if (!$SigningStore) { $SigningAlias = 'w22ndc-local' }
if ($Bundle -and !$SigningStore) { throw 'Provide a release signing store and alias when building the AAB.' }
$sources = @(Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'src') -Filter '*.java' -Recurse |
    ForEach-Object FullName)

function Build-Dependency([string]$Name, [string]$Url, [string]$SHA256) {
    $file = Join-Path $output $Name
    if (!(Test-Path -LiteralPath $file)) {
        Invoke-BuildTool 'curl.exe' @('--fail', '--location', '--retry', '2', '--output', $file, $Url)
    }
    if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $SHA256) {
        throw "$Name failed its SHA-256 check. Remove the cached file and retry."
    }
    return $file
}

$zxing = Build-Dependency 'zxing-core-3.5.4.jar' `
    'https://repo.maven.apache.org/maven2/com/google/zxing/core/3.5.4/core-3.5.4.jar' `
    '71DE5D89341B5FCF5DD89DA7F44E84D825D0E084CDF3EC77C9ABE26B0F0CEB13'
$assets = Join-Path $build 'assets'
Copy-Item -LiteralPath (Join-Path $repo 'public') -Destination $assets -Recurse
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'LICENSE-zxing.txt') -Destination $assets
Copy-Item -LiteralPath (Join-Path $repo 'docs/GolosText-OFL.txt'), (Join-Path $repo 'docs/IBMPlexMono-OFL.txt'), (Join-Path $repo 'docs/three-license.txt') -Destination $assets
$aapt = Join-Path $buildTools 'aapt2.exe'
Invoke-BuildTool $aapt @('compile', '--dir', (Join-Path $PSScriptRoot 'res'), '-o', $resources)
$linkArguments = @('-I', $platform, '--manifest', (Join-Path $PSScriptRoot 'AndroidManifest.xml'),
    '--min-sdk-version', $minSdk, '--target-sdk-version', $targetSdk,
    '--version-code', $versionCode, '--version-name', $version, $resources)
Invoke-BuildTool $aapt (@('link', '-o', $unsigned) + $linkArguments)
Invoke-BuildTool (Join-Path $jdkBin 'javac.exe') (@('--release', '17', '-encoding', 'UTF-8', '-classpath',
    ($platform + [IO.Path]::PathSeparator + $zxing), '-d', $compiledClasses) + $sources)
Invoke-BuildTool (Join-Path $jdkBin 'jar.exe') @('--create', '--file', $jar, '-C', $compiledClasses, '.')
Invoke-BuildTool (Join-Path $buildTools 'd8.bat') @('--lib', $platform, '--min-api', $minSdk, '--output', $build, $jar, $zxing)
Invoke-BuildTool (Join-Path $jdkBin 'jar.exe') @('--update', '--file', $unsigned, '-C', $build, 'classes.dex', '-C', $build, 'assets')
Invoke-BuildTool (Join-Path $buildTools 'zipalign.exe') @('-f', '4', $unsigned, $aligned)

if (!(Test-Path -LiteralPath $key)) {
    Invoke-BuildTool (Join-Path $jdkBin 'keytool.exe') @('-genkeypair', '-keystore', $key, '-storetype', 'PKCS12',
        '-storepass', 'android', '-keypass', 'android', '-alias', 'w22ndc-local', '-dname', 'CN=W22NDC Local',
        '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000', '-noprompt')
}
$signer = Join-Path $buildTools 'apksigner.bat'
if ($SigningStore -and !$SigningPassword) { $SigningPassword = Read-Host 'Signing store password' -AsSecureString }
$priorPass = $env:W22NDC_SIGNING_PASS
try {
    $env:W22NDC_SIGNING_PASS = if ($SigningStore) { [System.Net.NetworkCredential]::new('', $SigningPassword).Password } else { 'android' }
    Invoke-BuildTool $signer @('sign', '--ks', $key, '--ks-key-alias', $SigningAlias, '--ks-pass', 'env:W22NDC_SIGNING_PASS',
        '--out', $apk, $aligned)
    Invoke-BuildTool $signer @('verify', '--verbose', '--print-certs', $apk)
    Get-Item -LiteralPath $apk | Select-Object FullName, Length

    if ($Bundle) {
        $bundletool = Build-Dependency 'bundletool-all-1.18.3.jar' `
            'https://github.com/google/bundletool/releases/download/1.18.3/bundletool-all-1.18.3.jar' `
            'A099CFA1543F55593BC2ED16A70A7C67FE54B1747BB7301F37FDFD6D91028E29'
        $proto = Join-Path $build 'proto.apk'
        $base = Join-Path $build 'base'
        $module = Join-Path $build 'base.zip'
        $bundleFile = Join-Path $output "w22ndc-android-$version.aab"
        Invoke-BuildTool $aapt (@('link', '--proto-format', '-o', $proto) + $linkArguments)
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        [IO.Compression.ZipFile]::ExtractToDirectory($proto, $base)
        Copy-Item -LiteralPath $assets -Destination (Join-Path $base 'assets') -Recurse
        New-Item -ItemType Directory -Path (Join-Path $base 'manifest'), (Join-Path $base 'dex') | Out-Null
        Move-Item -LiteralPath (Join-Path $base 'AndroidManifest.xml') -Destination (Join-Path $base 'manifest')
        Copy-Item -LiteralPath (Join-Path $build 'classes.dex') -Destination (Join-Path $base 'dex')
        Invoke-BuildTool (Join-Path $jdkBin 'jar.exe') @('--create', '--file', $module, '--no-manifest', '-C', $base, '.')
        Invoke-BuildTool (Join-Path $jdkBin 'java.exe') @('-jar', $bundletool, 'build-bundle', "--modules=$module",
            "--output=$bundleFile", '--overwrite')
        Invoke-BuildTool (Join-Path $jdkBin 'jarsigner.exe') @('-keystore', $key, '-storepass:env', 'W22NDC_SIGNING_PASS',
            $bundleFile, $SigningAlias)
        Invoke-BuildTool (Join-Path $jdkBin 'jarsigner.exe') @('-verify', $bundleFile)
        Invoke-BuildTool (Join-Path $jdkBin 'java.exe') @('-jar', $bundletool, 'validate', "--bundle=$bundleFile")
        Get-Item -LiteralPath $bundleFile | Select-Object FullName, Length
    }
} finally {
    $env:W22NDC_SIGNING_PASS = $priorPass
}
