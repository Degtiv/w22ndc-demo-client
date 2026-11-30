[CmdletBinding()]
param(
    [string]$SdkRoot = $env:ANDROID_HOME,
    [string]$JavaHome = $env:JAVA_HOME
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$output = Join-Path $repo 'target/android'
$build = Join-Path $output 'build'
$compiledClasses = Join-Path $build 'classes'
New-Item -ItemType Directory -Force -Path $compiledClasses | Out-Null

if (!$SdkRoot) { $SdkRoot = $env:ANDROID_SDK_ROOT }
if (!$SdkRoot) {
    $localSdk = Join-Path $env:LOCALAPPDATA 'Android/Sdk'
    $SdkRoot = if (Test-Path -LiteralPath $localSdk) { $localSdk } else { Join-Path $repo 'target/android-sdk' }
}
$platform = Join-Path $SdkRoot 'platforms/android-35/android.jar'
$buildTools = Join-Path $SdkRoot 'build-tools/35.0.0'
if (!(Test-Path -LiteralPath $platform)) {
    $platform = Join-Path $SdkRoot 'platform-package/android-35-ext15/android.jar'
}
if (!(Test-Path -LiteralPath (Join-Path $buildTools 'aapt2.exe'))) {
    $buildTools = Join-Path $SdkRoot 'build-tools-package/android-15'
}
if (!(Test-Path -LiteralPath $platform) -or !(Test-Path -LiteralPath (Join-Path $buildTools 'aapt2.exe'))) {
    throw 'Install Android SDK Platform 35 and Build-Tools 35.0.0, then pass -SdkRoot.'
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
$clientVersion = [regex]::Match($clientSource, 'VERSION = "(\d+)\.(\d+)\.(\d+)"')
if (!$clientVersion.Success) { throw 'Cannot read the client version.' }
$version = $clientVersion.Value.Split('"')[1]
$versionCode = 1000000 * [int]$clientVersion.Groups[1].Value + 1000 * [int]$clientVersion.Groups[2].Value +
    [int]$clientVersion.Groups[3].Value
$minSdk = 26
$targetSdk = 35
$resources = Join-Path $build 'resources.zip'
$unsigned = Join-Path $build 'unsigned.apk'
$aligned = Join-Path $build 'aligned.apk'
$jar = Join-Path $build 'client.jar'
$apk = Join-Path $output "w22ndc-android-$version.apk"
$key = Join-Path $output 'local-signing.p12'
$sources = @(Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'src') -Filter '*.java' -Recurse |
    ForEach-Object FullName)

$aapt = Join-Path $buildTools 'aapt2.exe'
Invoke-BuildTool $aapt @('compile', '--dir', (Join-Path $PSScriptRoot 'res'), '-o', $resources)
Invoke-BuildTool $aapt @('link', '-o', $unsigned, '-I', $platform, '--manifest',
    (Join-Path $PSScriptRoot 'AndroidManifest.xml'), '-A', (Join-Path $repo 'public'), '--min-sdk-version', $minSdk,
    '--target-sdk-version', $targetSdk, '--version-code', $versionCode, '--version-name', $version, $resources)
Invoke-BuildTool (Join-Path $jdkBin 'javac.exe') (@('--release', '17', '-encoding', 'UTF-8', '-classpath',
    $platform, '-d', $compiledClasses) + $sources)
Invoke-BuildTool (Join-Path $jdkBin 'jar.exe') @('--create', '--file', $jar, '-C', $compiledClasses, '.')
Invoke-BuildTool (Join-Path $buildTools 'd8.bat') @('--lib', $platform, '--min-api', $minSdk, '--output', $build, $jar)
Invoke-BuildTool (Join-Path $jdkBin 'jar.exe') @('--update', '--file', $unsigned, '-C', $build, 'classes.dex')
Invoke-BuildTool (Join-Path $buildTools 'zipalign.exe') @('-f', '4', $unsigned, $aligned)

if (!(Test-Path -LiteralPath $key)) {
    Invoke-BuildTool (Join-Path $jdkBin 'keytool.exe') @('-genkeypair', '-keystore', $key, '-storetype', 'PKCS12',
        '-storepass', 'android', '-keypass', 'android', '-alias', 'w22ndc-local', '-dname', 'CN=W22NDC Local',
        '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000', '-noprompt')
}
$signer = Join-Path $buildTools 'apksigner.bat'
Invoke-BuildTool $signer @('sign', '--ks', $key, '--ks-key-alias', 'w22ndc-local', '--ks-pass', 'pass:android',
    '--out', $apk, $aligned)
Invoke-BuildTool $signer @('verify', '--verbose', $apk)
Get-Item -LiteralPath $apk | Select-Object FullName, Length
