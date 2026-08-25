# Accessibility Lens

[日本語](README-ja.md)

## System overview

Accessibility Lens is a desktop utility for reviewing a selected rectangular region under real-time color-vision and low-vision conditions. It can inspect websites, desktop applications, designs, documents, presentations, and other visible content without modifying the application under review. It is intended for designers, accessibility specialists, quality teams, and developers.

There is one simulation region. Only its Move control at the upper left, Settings control at the upper right, and Resize controls
at both lower corners belong to Accessibility Lens; the rest lets you continue using the application underneath. Settings stays
beside the simulation region and never covers it when opened or closed.

Color vision, low vision, and visual field are independent choices that can be combined. Selecting None applies no transformation for that category. Color vision uses defined conditions, with adjustable severity only for anomalous trichromacy. Low vision and visual field include shareable named settings; changing a value preserves the current values and turns it into a custom setting. Each choice includes a scoped prevalence, related-condition rate, or other sourced occurrence reference to help teams judge its potential impact.

This application is an accessibility review aid. It is not a medical diagnostic tool, a vision test, or an exact reproduction of any individual's perception.

## Features

- Protan, Deutan, and Tritan dichromacy and anomalous trichromacy simulations, plus achromatic and monochromatic conditions
- Named low-vision settings for reduced acuity, reduced contrast, glare, cataract, glaucoma, age-related macular degeneration,
  and retinitis pigmentosa
- Tunnel vision, peripheral loss, central loss, and scotoma visual-field settings
- Combinations of color-vision, low-vision, and visual-field conditions
- Defined color-vision conditions and shareable named/custom low-vision and visual-field settings
- Occurrence references inside each group’s choices
- Japanese, English, System Default, and persisted language preference
- Mouse passthrough for using applications underneath the simulation region
- Multi-display movement, resize, maximize/restore, and whole-app minimize

## Supported systems

- Windows 11 x64
- macOS 12.3 or later
  - Intel x86_64
  - Apple Silicon arm64
  - Architecture-matched native engine output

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

Development mode starts the main-process TypeScript watcher, Vite renderer, and Electron.

Development DevTools:

- DevTools open automatically in a detached window.
- Toggle them with `F12` or `Ctrl+Shift+I` (`Cmd+Option+I` on macOS).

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

Native builds are independent from the Electron build. They use only Go cross-compilation and a shared Node.js script, with no
C/C++, Objective-C, `cgo`, PowerShell, or `lipo`, so Windows and macOS binaries can be generated on any development OS.

```bash
yarn native:build
yarn native:build:mac
yarn native:build:win
```

`native:build` produces the `darwin-x64` and `darwin-arm64` variants of `accessibility_lens_native` together with the
`win32-x64` variant of `accessibility_lens_native.exe`. The platform-specific commands build only their requested OS binaries.
Windows arm64 will be added after the WinRT Go module publishes official arm64 support. The Linux capture/GPU adapter is not
implemented, so the build does not emit a nonfunctional placeholder Linux binary.

### Electron builds and distribution

```bash
yarn build
yarn dist:mac
yarn dist:win
```

Each macOS and Windows package contains only the native sidecar matching its Electron architecture together with the platform
shader. Electron outputs such as `dist/`, `release/`, installers, DMGs, and ZIP files are not tracked. Native source, shaders,
build scripts, and completed native binaries are tracked.

Build release artifacts on their target OS. Run `dist:win` on Windows; it includes only the Windows `.exe`, whose execution
does not depend on a POSIX executable bit. Run `dist:mac` on macOS; it packages and signs only the macOS native binary after
the native build sets mode `755`. A future `dist:linux` must likewise run on Linux and package only a Linux native binary with
mode `755` after that implementation exists.

The future-facing `yarn dist:linux` and `yarn release:linux` commands are retained, but must not be used for an official release until the Linux native implementation is complete.

### Direct GitHub releases (for automatic updates)

These commands upload the build artifacts and `latest*.yml` automatic-update metadata directly to the GitHub repository configured under `publish:` in `electron-builder.yml`. Because `releaseType` is set to `draft`, each command adds its artifacts to the **same-version draft release** on GitHub. After every platform artifact is present, select “Publish release” in the GitHub UI to distribute it to users.

- Windows: `yarn release:win`
- macOS: `yarn release:mac`
- Linux: `yarn release:linux`

Before running a release command, set a GitHub Personal Access Token with the `public_repo` scope in the `GH_TOKEN` environment variable.

```bash
export GH_TOKEN="ghp_xxxxxxxxxxxxxxxxxxxx"
```

When building platforms on separate machines, keep the `version` in `package.json` identical on every machine and run the applicable `release:*` command on each machine in turn.

### macOS prerequisites: signing and notarization environment variables

Before running `yarn dist:mac` for a signed and notarized macOS build, set the following environment variables.

```bash
export APPLE_ID="your-apple-id@example.com"
export APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"
export APPLE_TEAM_ID="XXXXXXXXXX"
```

### Windows prerequisites: Developer Mode

Enable Developer Mode in Windows when running or testing unsigned local builds and distribution artifacts.

1. Open Settings → Privacy & security → For developers.
2. Turn on Developer Mode.
3. Restart Windows.

### Creating the Windows icon

```bash
magick public/icon.png -define icon:auto-resize=256,128,96,64,48,32,24,16 public/icon.ico
```

## License

[MIT](LICENSE)
