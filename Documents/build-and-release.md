# Build and Release

## Toolchain

- Node.js 22+, Yarn 4, Electron, Vite, TypeScript, electron-builder.
- Go Modules for the sidecar.
- Windows native builds require Go. They do not require Visual Studio Build Tools, the Windows SDK, `cl.exe`, or a project DLL.
  Windows 11 supplies WGC, D3D11, DXGI, and `D3DCompiler_47.dll` at runtime.
- macOS native builds require Go. The runtime supplies ScreenCaptureKit and Metal.

## Independence

Native builds are explicit and independent from normal Electron builds. Electron packaging consumes completed binaries already
present under native build output. A regular `yarn build` never recompiles native code. The shared `scripts/build-native.js`
runner uses Go cross-compilation and can build Windows x64 and both macOS architectures on any development host. It creates the
Universal 2 Mach-O directly, without PowerShell, shell-specific scripts, `cgo`, or `lipo`.

## Platform artifacts

- `dist:win` packages only the Windows x64 Go executable and HLSL source. A Windows `.exe` does not depend on the POSIX
  executable bit; its execution is governed by Windows and the destination filesystem ACLs.
- macOS x64 and arm64 native executables are built separately and merged into a Universal 2 executable. Packages
  include only that macOS native executable and Metal source. The native build sets mode `0755` before packaging, and
  electron-builder treats it as an additional signed binary.
- Electron artifacts use `accessibility_lens-${version}-${os}-${arch}...`; Windows executable is `accessibility_lens`.
- Native source and completed native binaries are committed. Electron `dist/`, `release/`, installers, DMGs, archives, and zips
  remain ignored.

Release artifacts are built on their target OS: `dist:win` on Windows and `dist:mac` on macOS. This prevents a Windows checkout
from being responsible for macOS/Linux executable mode or signing metadata. When Linux native support is implemented,
`dist:linux` must run on Linux, package only the Linux native binary and shaders, and verify mode `0755` in the packaged result.
The retained Linux configuration does not currently include a native executable.

## Release gates

Run format check, TypeScript/ESLint, automated tests, Electron build, Go tests, cross-compiled native builds, target-OS binary
protocol smoke tests, packaged application smoke tests, and the manual OS/GPU matrix in `testing.md`. macOS signing/notarization
and Windows signing status must be recorded truthfully. Never publish an unverified cross-target binary as supported.

The Linux packaging and release scripts inherited from the template remain intentionally available for future work. They do
not include a Linux native engine and must not be published as a supported Accessibility Lens release yet. Linux desktop
metadata classifies the future application as a utility, not a developer tool.
