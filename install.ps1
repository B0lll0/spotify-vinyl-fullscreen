param(
    [switch]$Uninstall
)

$ErrorActionPreference = "Stop"

$ExtensionName = "vinyl-fullscreen.js"
$RawExtensionUrl = "https://raw.githubusercontent.com/B0lll0/spotify-vinyl-fullscreen/main/$ExtensionName"
$LocalSourceFile = if ($PSScriptRoot) { Join-Path $PSScriptRoot $ExtensionName } else { "" }
$SpicetifyDir = Join-Path $env:LOCALAPPDATA "spicetify"
$SpicetifyExe = Join-Path $SpicetifyDir "spicetify.exe"

function Resolve-Spicetify {
    $cmd = Get-Command spicetify -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    if (Test-Path $SpicetifyExe) { return $SpicetifyExe }
    return $null
}

$exe = Resolve-Spicetify

if (-not $exe) {
    if ($Uninstall) {
        Write-Host "Spicetify is not installed." -ForegroundColor Yellow
        exit 0
    }

    Write-Host "Installing official Spicetify CLI into $SpicetifyDir..." -ForegroundColor Cyan
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

    $arch = if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64") { "arm64" } else { "x64" }
    $release = Invoke-RestMethod -Uri "https://api.github.com/repos/spicetify/cli/releases/latest" -Headers @{ "User-Agent" = "spicetify-installer" }
    $asset = $release.assets | Where-Object { $_.name -match "windows-$arch\.zip$" } | Select-Object -First 1
    if (-not $asset) {
        $asset = $release.assets | Where-Object { $_.name -match "windows-x64\.zip$" } | Select-Object -First 1
    }
    if (-not $asset) {
        throw "Could not find Windows release asset in spicetify/cli latest release."
    }

    New-Item -ItemType Directory -Path $SpicetifyDir -Force | Out-Null
    $zipPath = Join-Path $env:TEMP $asset.name
    Write-Host "Downloading $($asset.name) ($($release.tag_name))..." -ForegroundColor Cyan
    Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $zipPath -UseBasicParsing

    Expand-Archive -Path $zipPath -DestinationPath $SpicetifyDir -Force
    Remove-Item $zipPath -Force -ErrorAction SilentlyContinue

    # Add to User PATH if not already present
    $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
    if (-not $userPath) { $userPath = "" }
    $pathParts = $userPath -split ";" | Where-Object { $_ -ne "" }
    if ($pathParts -notcontains $SpicetifyDir) {
        $newPath = ($pathParts + $SpicetifyDir) -join ";"
        [Environment]::SetEnvironmentVariable("Path", $newPath, "User")
    }
    if (($env:Path -split ";") -notcontains $SpicetifyDir) {
        $env:Path = "$SpicetifyDir;$env:Path"
    }

    $exe = $SpicetifyExe
    Write-Host "Installed Spicetify $(& $exe -v)" -ForegroundColor Green
} else {
    Write-Host "Found Spicetify at $exe ($(& $exe -v))" -ForegroundColor Green
}

# Ensure config exists
$configPath = (& $exe -c).Trim()
if (-not (Test-Path $configPath)) {
    Write-Host "Initializing Spicetify config..." -ForegroundColor Cyan
    & $exe | Out-Null
    $configPath = (& $exe -c).Trim()
}

$SpicetifyConfigDir = Split-Path -Parent $configPath
$ExtensionsDir = Join-Path $SpicetifyConfigDir "Extensions"
New-Item -ItemType Directory -Path $ExtensionsDir -Force | Out-Null

$DestFile = Join-Path $ExtensionsDir $ExtensionName

if ($Uninstall) {
    Write-Host "Removing Vinyl Fullscreen extension..." -ForegroundColor Cyan
    & $exe config extensions "$ExtensionName-"
    if (Test-Path $DestFile) {
        Remove-Item $DestFile -Force
    }
    & $exe apply
    Write-Host "Uninstalled Vinyl Fullscreen." -ForegroundColor Green
    exit 0
}

if ($LocalSourceFile -and (Test-Path $LocalSourceFile)) {
    Write-Host "Copying $ExtensionName to $ExtensionsDir..." -ForegroundColor Cyan
    Copy-Item $LocalSourceFile $DestFile -Force
} else {
    Write-Host "Downloading $ExtensionName from GitHub..." -ForegroundColor Cyan
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $RawExtensionUrl -OutFile $DestFile -UseBasicParsing
}

Write-Host "Enabling extension in Spicetify config..." -ForegroundColor Cyan
& $exe config extensions $ExtensionName

# Check if backup exists; if not, run backup apply, otherwise apply
$backupDir = Join-Path $SpicetifyConfigDir "Backup"
$hasBackup = (Test-Path $backupDir) -and ((Get-ChildItem $backupDir -ErrorAction SilentlyContinue | Measure-Object).Count -gt 0)

if (-not $hasBackup) {
    Write-Host "Backing up Spotify and applying Vinyl Fullscreen..." -ForegroundColor Cyan
    & $exe backup apply
} else {
    Write-Host "Applying Vinyl Fullscreen to Spotify..." -ForegroundColor Cyan
    & $exe apply
}

Write-Host ""
Write-Host "Done! Open Spotify -> Fullscreen / Cinema Mode -> click the Vinyl icon in the top-right toolbar (or press Alt+V)." -ForegroundColor Green
