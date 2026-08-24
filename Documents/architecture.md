# Architecture

## Scope

Accessibility Lens targets Windows 11 x64 and macOS x86_64/arm64. Linux native support is intentionally deferred; the
template's Linux packaging entries remain available for future implementation but do not constitute current support.
The application owns one logical SimulationWindow and one optional modeless SettingsWindow.

## Runtime topology

```text
Electron main
  |-- Simulation BrowserWindow (transparent controls and input routing)
  |-- Settings BrowserWindow (localized controls)
  |-- settings store and reference data
  `-- NativeEngineController
          | JSON Lines control and status only
          v
      Go native sidecar
          |-- platform capture adapter
          |-- GPU simulation pipeline
          `-- platform presentation surface
```

The native presentation surface is kept directly below the transparent Electron SimulationWindow. Together they are the
single logical simulation window: the native surface displays pixels and the Electron surface displays only Move, Settings,
and Resize controls. No frame pixels cross the process boundary.

## Responsibility boundary

Electron owns lifecycle orchestration, logical geometry, display selection, input routing, settings persistence, language,
reference data, user-facing error localization, and packaging. Renderer code never loads or calls the sidecar directly.

Go owns capture, physical-pixel regions, self-window exclusion, GPU resources, shaders, bounded frame queues, presentation,
metrics, and native teardown. OS-specific objects remain private to the platform adapter.

## Why a sidecar instead of `c-shared`

Both approaches preserve a small common control API. A Go `c-shared` library would require a version-specific Node-API bridge,
would run Go callbacks inside Electron, and could terminate Electron on a native crash. The sidecar adds negligible overhead
because only control messages and metrics cross IPC. It also permits the native surface to own an OS render loop and gives
Electron a deterministic process-level shutdown fallback. See `decisions/0001-native-sidecar.md`.

## Security boundary

- All BrowserWindows use `contextIsolation: true`, `nodeIntegration: false`, and sandboxed renderers.
- Preload exposes a fixed, typed API. IPC handlers validate enum and numeric ranges.
- The sidecar accepts only versioned commands from stdin and returns structured events on stdout.
- Electron starts the sidecar by an absolute packaged path and never accepts a renderer-provided executable path.
- Native error codes are mapped to localized renderer text; stack traces remain in logs.

## State ownership

The main process owns the canonical `AppSettings`. Zustand mirrors it in the Settings renderer and sends explicit updates.
Atomic JSON persistence uses `~/.accessibility_lens/settings.json`. Window bounds are normalized against the current display
set before use. The native engine receives a complete snapshot after initialization and incremental changes thereafter.

## Platform structure

The shared Go packages define protocol types, state validation, simulation constants, lifecycle, and structured errors.
`native/internal/platform/adapter_windows.go` and `capture_windows.go` call WGC, D3D11, DXGI, and the HLSL compiler through
the generated `go-bindings-winrt` and `go-bindings-win32` modules. `adapter_darwin.go` and `capture_darwin.go` call
ScreenCaptureKit, SCContentFilter, CoreVideo, Metal, and AppKit through the `tmc/apple` module. There is no C++, Objective-C,
`cgo`, or dynamically loaded project bridge between Go and either OS implementation. The two adapters intentionally do not
share a synthetic GPU abstraction.

The selected modules expose the required OS APIs while preserving the Go Modules build and are MIT licensed. Their pinned
versions are recorded in `native/go.mod`; changing them requires a platform build and license/API review.

## Source references

- Electron click-through API: https://www.electronjs.org/docs/latest/api/browser-window#winsetignoremouseeventsignore-options
- Windows Graphics Capture: https://learn.microsoft.com/en-us/windows/apps/develop/media-authoring-processing/screen-capture
- `WDA_EXCLUDEFROMCAPTURE`: https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setwindowdisplayaffinity
- ScreenCaptureKit sample: https://developer.apple.com/documentation/screencapturekit/capturing-screen-content-in-macos
- ScreenCaptureKit overview: https://developer.apple.com/videos/play/wwdc2022/10156/
