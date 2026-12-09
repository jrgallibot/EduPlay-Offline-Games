# Local signed Android APK build + Frontpage publish script
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$jdk = (Get-ChildItem "C:\Program Files\Microsoft\jdk-17*" -Directory -ErrorAction SilentlyContinue | Select-Object -First 1).FullName
if (-not $jdk -and $env:JAVA_HOME) { $jdk = $env:JAVA_HOME }
if (-not $jdk) {
    Write-Error "JDK 17 not found. Install Microsoft.OpenJDK.17 or set JAVA_HOME."
    exit 1
}

$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }
if (-not (Test-Path $sdk)) {
    Write-Error "Android SDK not found at $sdk. Set ANDROID_HOME."
    exit 1
}

$env:JAVA_HOME = $jdk
$env:ANDROID_HOME = $sdk
$env:PATH = "$jdk\bin;$sdk\platform-tools;$env:PATH"

Push-Location (Join-Path $root "android")
try {
    .\gradlew.bat assembleRelease --no-daemon
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
    Pop-Location
}

$apkPath = Join-Path $root "android\app\build\outputs\apk\release\app-release.apk"
if (-not (Test-Path $apkPath)) {
    Write-Error "Release APK not found at $apkPath"
    exit 1
}

node (Join-Path $root "scripts\publish-apk.js") $apkPath
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Local APK built and published to Frontpage successfully!" -ForegroundColor Green
