# Build and Release

## Toolchain

- Node.js 22+, Yarn 4, Electron, Vite, TypeScript, electron-builder.
- Go Modules for the sidecar.
- Windows native builds require Go. They do not require Visual Studio Build Tools, the Windows SDK, `cl.exe`, or a project DLL.
  Windows 11 supplies WGC, D3D11, DXGI, and `D3DCompiler_47.dll` at runtime.
- macOS Universal builds require Go and `lipo` from Xcode command-line tools. The runtime supplies ScreenCaptureKit and Metal.

## Independence

Native builds are explicit and independent from normal Electron builds. Electron packaging consumes completed binaries already
present under native build output. A regular `yarn build` never recompiles native code.

## Platform artifacts

- Windows packages include only the Windows x64 Go executable and HLSL source.
- macOS x64 and arm64 native executables are built separately and merged with `lipo` into a Universal 2 executable. Packages
  include only that macOS native executable and Metal library/assets.
- Electron artifacts use `accessibility_lens-${version}-${os}-${arch}...`; Windows executable is `accessibility_lens`.
- Native source and completed native binaries are committed. Electron `dist/`, `release/`, installers, DMGs, archives, and zips
  remain ignored.

## Release gates

Run format check, TypeScript/ESLint, automated tests, Electron build, Go tests, native builds on their target OS, binary protocol
smoke tests, packaged application smoke tests, and the manual OS/GPU matrix in `testing.md`. macOS signing/notarization and
Windows signing status must be recorded truthfully. Never publish an unverified cross-target binary as supported.

The Linux packaging and release scripts inherited from the template remain intentionally available for future work. They do
not include a Linux native engine and must not be published as a supported Accessibility Lens release yet. Linux desktop
metadata classifies the future application as a utility, not a developer tool.
