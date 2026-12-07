# Garden Weather widget - Windows build script
# Easiest: double-click build.cmd (it runs this script and keeps the window open).
# Everything is also logged to build-log.txt in this folder.

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$log = Join-Path $PSScriptRoot "build-log.txt"
try { Start-Transcript -Path $log -Force | Out-Null } catch {}

function Have($cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }
function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" +
              [Environment]::GetEnvironmentVariable("Path","User") + ";" +
              "$env:USERPROFILE\.cargo\bin"
}
function Step($msg) { Write-Host ""; Write-Host "== $msg ==" -ForegroundColor Cyan }
function Run($exe, [string[]]$argList) {
  & $exe @argList
  if ($LASTEXITCODE -ne 0) { throw "'$exe $($argList -join ' ')' failed with exit code $LASTEXITCODE" }
}

$ok = $false
try {
  # 0. Make sure the zip was actually extracted
  if (-not (Test-Path (Join-Path $PSScriptRoot "package.json")) -or
      -not (Test-Path (Join-Path $PSScriptRoot "src-tauri\Cargo.toml"))) {
    throw "Project files not found next to this script. Unzip the whole garden-weather-widget.zip first (right-click > Extract All), then run build.cmd from the extracted folder - not from inside the zip."
  }

  Step "Checking prerequisites"
  Refresh-Path

  if (-not (Have winget)) {
    throw "winget (App Installer) isn't available. Install 'App Installer' from the Microsoft Store, or install these manually and re-run: Visual Studio 2022 Build Tools (C++ workload), Rust (rustup.rs), Node.js LTS (nodejs.org)."
  }

  # 1. MSVC C++ build tools (Rust needs the MSVC linker on Windows)
  $vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
  $hasMsvc = $false
  if (Test-Path $vswhere) {
    $p = & $vswhere -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
    $hasMsvc = [bool]$p
  }
  if ($hasMsvc) { Write-Host "C++ build tools: found" }
  else {
    Write-Host "Installing Visual Studio C++ Build Tools (several GB; approve the admin prompt)..." -ForegroundColor Yellow
    Run winget @("install","--id","Microsoft.VisualStudio.2022.BuildTools","-e","--accept-source-agreements","--accept-package-agreements",
                 "--override","--quiet --wait --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended")
  }

  # 2. Rust
  if (Have cargo) { Write-Host "Rust: $(cargo --version)" }
  else {
    Write-Host "Installing Rust..." -ForegroundColor Yellow
    Run winget @("install","--id","Rustlang.Rustup","-e","--accept-source-agreements","--accept-package-agreements")
    Refresh-Path
    if (-not (Have rustup)) { throw "Rust installed but not on PATH yet. Close this window and run build.cmd again." }
    Run rustup @("default","stable-msvc")
  }

  # 3. Node.js - use system Node if present, else a portable copy in .\tools\node (no admin needed)
  $portableNode = Join-Path $PSScriptRoot "tools\node"
  if (Test-Path (Join-Path $portableNode "npm.cmd")) { $env:Path = "$portableNode;$env:Path" }
  if (Have npm) { Write-Host "Node: $(node --version)" }
  else {
    Write-Host "Downloading portable Node.js LTS (no admin prompt needed)..." -ForegroundColor Yellow
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $rel = (Invoke-RestMethod "https://nodejs.org/dist/index.json") | Where-Object { $_.lts } | Select-Object -First 1
    $name = "node-$($rel.version)-win-x64"
    $zip = Join-Path $env:TEMP "$name.zip"
    $ProgressPreference = "SilentlyContinue"
    Invoke-WebRequest "https://nodejs.org/dist/$($rel.version)/$name.zip" -OutFile $zip
    $tmp = Join-Path $PSScriptRoot "tools\_extract"
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    Expand-Archive $zip -DestinationPath $tmp -Force
    if (Test-Path $portableNode) { Remove-Item $portableNode -Recurse -Force }
    Move-Item (Join-Path $tmp $name) $portableNode
    Remove-Item $tmp -Recurse -Force; Remove-Item $zip -Force
    $env:Path = "$portableNode;$env:Path"
    if (-not (Have npm)) { throw "Portable Node download didn't work - check build-log.txt." }
    Write-Host "Node: $(node --version) (portable, in tools\node)"
  }

  Step "Installing JS tooling"
  Run npm.cmd @("install")

  Step "Building (first build compiles ~400 crates, about 5-10 min)"
  Run npx.cmd @("tauri","build")

  $installer = Get-ChildItem "src-tauri\target\release\bundle\nsis\*-setup.exe" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  Write-Host ""
  Write-Host "Build finished." -ForegroundColor Green
  if ($installer) { Write-Host "  Installer:    $($installer.FullName)" }
  Write-Host "  Portable exe: $PSScriptRoot\src-tauri\target\release\garden-weather-widget.exe"
  $ok = $true
  if ($installer) {
    $ans = Read-Host "Run the installer now? (y/n)"
    if ($ans -eq "y") { Start-Process $installer.FullName }
  }
}
catch {
  Write-Host ""
  Write-Host "BUILD FAILED:" -ForegroundColor Red
  Write-Host $_.Exception.Message -ForegroundColor Red
  Write-Host ""
  Write-Host "Full log: $log"
}
finally {
  try { Stop-Transcript | Out-Null } catch {}
  if (-not $ok) { Read-Host "Press Enter to close" | Out-Null }
}
