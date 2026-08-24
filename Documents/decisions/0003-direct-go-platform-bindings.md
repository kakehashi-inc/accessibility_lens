# Decision 0003: Direct Go platform bindings

- Status: Accepted
- Date: 2026-08-24

## Decision

Implement both native platform engines inside the repository's Go module. Use `go-bindings-winrt` and `go-bindings-win32`
for Windows Graphics Capture, WinRT, D3D11, DXGI, window APIs, and the HLSL compiler. Use `tmc/apple` for ScreenCaptureKit,
SCContentFilter, CoreVideo, Metal, and AppKit on macOS. Build with `CGO_ENABLED=0` and do not maintain project-specific C++,
Objective-C, or bridge-DLL implementations.

## Rationale

All required platform interfaces are available through maintained generated bindings. Keeping capture, GPU processing,
presentation, lifecycle, and structured errors in Go satisfies the responsibility boundary without copying frames or adding a
second native implementation language. The selected modules are MIT licensed and support the required target architectures.

## Consequences

Windows builds no longer require `cl.exe`, Visual Studio Build Tools, the Windows SDK, or `AccessibilityLensBridge.dll`.
macOS builds no longer compile an Objective-C bridge. HLSL and Metal source remain platform-specific, and each target still
requires hardware validation because cross-compilation proves ABI/type correctness but not capture, GPU, or window behavior.
