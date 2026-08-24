# Accessibility Lens

[日本語](README-ja.md)

## System overview

Accessibility Lens is a desktop utility for reviewing a selected rectangular region under real-time color-vision and low-vision conditions. It can inspect websites, desktop applications, designs, documents, presentations, and other visible content without modifying the application under review. It is intended for designers, accessibility specialists, quality teams, and developers.

There is one simulation region. Only its Move control at the upper left, Settings control at the upper right, and Resize control at the lower right belong to Accessibility Lens; the rest lets you continue using the application underneath. Settings stays beside the simulation region and never covers it when opened or closed.

Color vision, low vision, and visual field are independent choices that can be combined. Selecting None applies no transformation for that category. Each category includes named settings that are easy to share; changing a value preserves the current values and turns it into a custom setting. Each choice includes a scoped prevalence, related-condition rate, or other sourced occurrence reference to help teams judge its potential impact.

This application is an accessibility review aid. It is not a medical diagnostic tool, a vision test, or an exact reproduction of any individual's perception.

## Features

- Protan, Deutan, and Tritan dichromacy and anomalous trichromacy simulations, plus achromatic and monochromatic conditions
- Named low-vision settings for reduced acuity, reduced contrast, glare, and cataract-oriented review
- Tunnel vision, peripheral loss, central loss, and scotoma visual-field settings
- Combinations of color-vision, low-vision, and visual-field conditions
- Shareable named color-vision, low-vision, and visual-field settings with custom adjustments
- Occurrence references inside each group’s choices
- Japanese, English, System Default, and persisted language preference
- Mouse passthrough for using applications underneath the simulation region
- Multi-display movement, resize, maximize/restore, and whole-app minimize

## Supported systems

- Windows 11 x64
- macOS 12.3 or later
  - Intel x86_64
  - Apple Silicon arm64
  - Universal 2 native engine output

Linux is planned for the future. The template's existing Linux packaging and release configuration is preserved, but there is no Linux native engine and Linux is not currently a supported system.

## Development

### Names and stored settings

- Display name: `Accessibility Lens`
- Configuration directory, executable, and native names: `accessibility_lens`
- Hyphenated package/repository form: `accessibility-lens`
- Stored settings: `~/.accessibility_lens/settings.json`
- Distribution artifacts: `accessibility_lens-<version>-<os>-<arch>.<ext>`

### Shared requirements

- Node.js 22 or later
- Yarn 4
- Go with Go Modules
- Git

```bash
git clone <repository-url>
cd accessibility_lens
yarn install
yarn dev
```

Development mode starts the main-process TypeScript watcher, Vite renderer, and Electron. DevTools retain the template's existing behavior.

### Quality checks

Run these checks after normal changes. Full packaging is reserved for releases.

```bash
yarn lint
yarn eslint src --max-warnings=0
yarn test
yarn native:test
```

`yarn format` formats `src/**/*.{ts,tsx,js,css,json}` with Prettier.

### Native builds

Native builds are independent from the Electron build. When native source changes, update the completed binary on the target OS as well.

macOS requires Go and Xcode Command Line Tools for `lipo` when creating the Universal binary. The build does not compile
C/C++ or Objective-C code and does not use `cgo`.

```bash
yarn native:build:mac
```

This produces the `darwin-arm64`, `darwin-amd64`, and `darwin-universal` variants of `accessibility_lens_native`.

Building the Windows native engine requires Go. It does not use Visual Studio Build Tools, the Windows SDK, or `cl.exe`.
Windows Graphics Capture, D3D11, and the HLSL compiler are called directly through Go Modules bindings.

```powershell
yarn native:build:win
```

This produces `accessibility_lens_native.exe`.

### Electron builds and distribution

```bash
yarn build
yarn dist:mac
yarn dist:win
```

macOS packages contain only the Universal native binary and Metal shader. Windows packages contain only the Windows x64 sidecar and HLSL shader. Electron outputs such as `dist/`, `release/`, installers, DMGs, and ZIP files are not tracked. Native source, shaders, build scripts, and completed native binaries are tracked.

Build release artifacts on their target OS. Run `dist:win` on Windows; it includes only the Windows `.exe`, whose execution
does not depend on a POSIX executable bit. Run `dist:mac` on macOS; it packages and signs only the macOS native binary after
the native build sets mode `755`. A future `dist:linux` must likewise run on Linux and package only a Linux native binary with
mode `755` after that implementation exists.

The future-facing `yarn dist:linux` and `yarn release:linux` commands are retained, but must not be used for an official release until the Linux native implementation is complete.

### macOS signing and notarization

Provide the Apple credentials used by electron-builder before producing a signed and notarized package.

```bash
export APPLE_ID="your-apple-id@example.com"
export APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"
export APPLE_TEAM_ID="XXXXXXXXXX"
yarn dist:mac
```

### GitHub draft releases

`release:win` and `release:mac` upload artifacts to the same-version GitHub draft release configured in `electron-builder.yml`. Set a suitably scoped `GH_TOKEN` and complete the target-OS release gates first.

## Repository layout

```text
AGENTS.md
Documents/                    # Detailed system of record and decisions
native/
  cmd/                        # Go sidecar entry point
  internal/                   # Shared engine, protocol, and Go OS adapters
  shaders/                    # HLSL and Metal shaders
  scripts/                    # Independent native builds
  bin/                        # Tracked completed native binaries
src/
  main/                       # Electron lifecycle, windows, IPC, and services
  preload/                    # Context-isolated API
  renderer/                   # React, MUI, Zustand, and i18n
  shared/                     # Types, settings, geometry, protocol, and reference data
build/                        # Packaging resources and macOS entitlements
public/                       # Icons and assets
scripts/                      # Release helpers and temporary investigations
```

Read [AGENTS.md](AGENTS.md) and the relevant `Documents/` files before editing. `Documents/` is authoritative for architecture, product behavior, the native interface, capture, simulation research, reference data, localization, builds, releases, and testing.

## Current verification status

This workspace has passed TypeScript and ESLint checks, 34 Vitest tests, all Go tests, the Electron source build, macOS x86_64/arm64/Universal native builds, and a Windows amd64 Go sidecar cross-build. The Windows artifact was regenerated as a PE32+ x64 executable with no C++ DLL. Native frame flow was also exercised for the direct-Go ScreenCaptureKit/Metal implementation after permission was granted. A 900x640 physical-pixel region measured approximately 56.2 capture FPS, 54.4 presentation FPS, and 2.0 ms mean native latency.

On macOS hardware, the complete Electron integration was exercised by selecting a color-vision condition from Settings. The native presentation surface appeared, followed SimulationWindow movement and resize, remained aligned while Settings snapped to the right, and passed a click in the simulation area through to the application underneath. Shader pixel correctness, the complete maximize/minimize/quit icon sequences, and multiple displays remain unverified.

`dist:mac` produced x64 and arm64 DMG/ZIP artifacts. Both apps retained mode `755` and both x86_64/arm64 slices for the Universal native binary, and both passed Developer ID signature verification. The packaged arm64 app launched its bundled native sidecar and quit without leaving processes. Notarization was not performed because notarization credentials were not configured.

The following still require verification on the target systems:

- Direct-Go WGC/D3D11/HLSL execution on Windows 11 hardware
- Maximize/restore, minimize/resume, and the complete quit-icon sequence
- Mixed DPI/Retina displays, monitor hot-plug, and mixed refresh rates
- HLSL/Metal reference-image comparison
- FPS, latency, drops, CPU/GPU, and memory at Full HD, QHD, 4K, and Retina resolutions
- macOS notarization and post-notarization Gatekeeper assessment; Windows installer execution

Unverified hardware behavior is not reported as verified. See [Documents/testing.md](Documents/testing.md) for reproducible procedures and the current classification.

## License

[MIT](LICENSE)
