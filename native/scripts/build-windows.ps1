$ErrorActionPreference = "Stop"

$NativeRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$OutputDirectory = Join-Path $NativeRoot "bin\win32-x64"
$SidecarOutput = Join-Path $OutputDirectory "accessibility_lens_native.exe"

New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null

Push-Location $NativeRoot
try {
    $env:GOOS = "windows"
    $env:GOARCH = "amd64"
    $env:CGO_ENABLED = "0"
    go build -trimpath -o $SidecarOutput ./cmd/accessibility_lens_native
    if ($LASTEXITCODE -ne 0) {
        throw "The Windows Go sidecar build failed."
    }
}
finally {
    Pop-Location
}

Write-Host "Built $SidecarOutput"
