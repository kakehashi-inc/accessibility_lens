# Capture and Presentation Pipeline

## Shared policy

The sidecar keeps a queue depth of two or three platform frames, consumes only the most recent available frame, and drops stale
frames. The capture timestamp is carried to presentation metrics. Geometry/configuration changes are swapped at frame boundaries.
No steady-state path converts a frame to Go `[]byte`, Electron `Buffer`, PNG, JPEG, or a Chromium upload.

## Windows 11

```text
Windows.Graphics.Capture display item
  -> Direct3D11CaptureFramePool (BGRA8 SDR)
  -> ID3D11Texture2D shader sampling of the selected region
  -> HLSL visual-simulation pass
  -> D3D11 swap chain presentation surface
```

The adapter uses WinRT interop to select a monitor without a picker after application startup. It creates a free-threaded frame
pool and samples the selected monitor subregion in the shader without CPU readback. Electron calls `setContentProtection(true)`
for its two BrowserWindows, and the native sidecar applies `WDA_EXCLUDEFROMCAPTURE` to its own top-level presentation surface.
The Electron SimulationWindow handle is passed to the Go adapter so each native surface can be placed immediately below the
control surface in z-order. The native HWND is a layered `WS_EX_TRANSPARENT` window so mouse input passes through to windows in
other processes; `HTTRANSPARENT` alone is not used because it only continues hit testing within the current thread. The complete
WGC/D3D11/HLSL path is implemented in Go; there is no C++ bridge or frame readback.
The HLSL pass draws a clockwise full-screen triangle so it is front-facing under the default D3D11 back-face culling state.
Frame-pool recreation and device-loss recovery still require Windows hardware verification.

## macOS

```text
SCStream + SCContentFilter
  -> IOSurface-backed CVPixelBuffer from CMSampleBuffer
  -> CVMetalTextureCache texture
  -> Metal visual-simulation passes
  -> CAMetalLayer presentation surface
```

The adapter enumerates `SCShareableContent`, selects the display, excludes Electron and sidecar applications/windows using
`SCContentFilter`, sets `sourceRect`, output dimensions, queue depth, and a 1/60 minimum frame interval. It checks Screen
Recording permission once, reports denial without retry loops, and lets Electron guide the user to System Settings. The
ScreenCaptureKit/CoreVideo/Metal path is implemented directly in Go through `tmc/apple`; no Objective-C bridge or CPU frame
copy is used.

## Cross-display composition

Electron intersects logical SimulationWindow bounds with every display and converts each intersection using that display's
scale factor. On Windows it also uses Electron's `screen.dipToScreenPoint` conversion to send absolute physical screen bounds,
so the Go adapter resolves `HMONITOR` and positions each native surface without treating DIP coordinates as Win32 pixels. The
native adapter keeps one capture stream and adjacent native presentation surface per intersected display.
Together those surfaces form the logical output without copying frame pixels across processes. Refresh-rate mismatch behavior
must be measured on mixed-refresh hardware.

## HDR and color management

The implemented path is SDR BGRA8 interpreted as sRGB. HDR/extended-dynamic-range detection, float intermediates, explicit
tone mapping, and ICC/display-profile validation are not implemented and remain a known color-management risk.

## Sources

- Microsoft frame-pool guidance: https://learn.microsoft.com/en-us/windows/apps/develop/media-authoring-processing/screen-capture
- Apple `sourceRect`: https://developer.apple.com/documentation/screencapturekit/scstreamconfiguration/sourcerect
- Apple frame interval: https://developer.apple.com/documentation/screencapturekit/scstreamconfiguration/minimumframeinterval
- Apple IOSurface-backed sample buffers: https://developer.apple.com/videos/play/wwdc2022/10156/
