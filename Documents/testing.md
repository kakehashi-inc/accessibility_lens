# Testing

## Automated tests

The test suite covers:

- settings schema migration, including removal of color Custom, corruption fallback, and atomic persistence;
- deterministic low-vision and visual-field presets, custom-state normalization, defensive copies, and
  active-simulation detection;
- combined Simulation/Settings bounds, right-side layout, and display selection;
- logical DIP to display-local and absolute physical-pixel intersections across mixed scale factors;
- main-process hit testing for Move, Settings, Resize, and passthrough regions;
- native command/response envelope validation and Go lifecycle/parameter validation;
- simulation parameter ranges and stable IDs;
- Machado published matrices/adjacent severity interpolation, fixed-condition strength enforcement, and HLSL/Metal
  constant/pass-order parity;
- researched Gaussian-sigma acuity anchors, isolated single-symptom low-vision presets, and deterministic middle-intensity
  screen-review masks for every visual-field choice;
- prevalence/occurrence record validation, complete low-vision-choice coverage, and locale-key parity.

Automated tests do not replace actual shader-output, window-input, capture, permission, signing, or performance verification.

## Simulation-model manual test

Use the same high-resolution reference image containing small black text, low-contrast text, saturated color patches, bright
points on dark backgrounds, and fine grid lines on both platforms.

1. Confirm every color-vision choice changes the intended color axis and that all fixed forms show no strength slider.
2. Confirm each anomalous-trichromacy slider changes continuously from 1% through 99% and starts at 50%.
3. Confirm mild, moderate, and severe acuity presets progressively remove detail at sigma 2.4, 7.3, and 19.8 without also
   changing contrast or brightness.
4. Place black text on a broad white area and a bright point on a dark area. Confirm glare produces a visible neutral veil and
   contrast loss around bright content, changes monotonically from 1-100%, and does not appear only as an eight-direction ring.
5. Confirm cataract, glaucoma, age-related macular degeneration, and retinitis pigmentosa appear in the existing low-vision
   selector and apply their documented low-vision values.
6. Confirm none of those low-vision choices changes color vision or visual field, and editing any low-vision parameter changes
   the low-vision choice to Custom.
7. Confirm tunnel, peripheral loss, central loss, and off-center scotoma use neutral information-removal masks, have distinct
   geometry, and become Custom after size, opacity, feather, or center changes.
8. Capture reference output from HLSL and Metal for pixel comparison. Record that result separately; source parity alone is
   not shader-output verification.

## Manual Electron input test

1. Place the simulation over a browser, design tool, Office document, and another desktop app.
2. Verify click, double-click, right-click, press/release, wheel, scroll, and drag reach the app below.
3. Verify only Move, Settings, and Resize capture input and that dragging the simulation surface never moves it.
4. Move/resize rapidly, cross displays, open/close Settings, maximize/restore, minimize/restore, then quit.

## Windows 11 native test

Verify WGC initialization, D3D11 device/shader/swap-chain creation, self-exclusion for all owned windows, resize/device-loss
recovery, Full HD/QHD/4K, 100/125/150/200% scale combinations, monitor hot-plug, and 30/60/120 Hz mixes. Record hardware,
driver, capture/presentation FPS, p50/p95 latency, drops, CPU, GPU, and memory.

## macOS native test

Verify first-run Screen Recording denial/approval/relaunch, ScreenCaptureKit filter exclusion, IOSurface to Metal without CPU
readback, Retina/non-Retina mixtures, display hot-plug, Intel native, Apple Silicon native, Universal binary slices, and signed
package behavior. Record the same performance metrics.

## Verification language

- “Implemented” means source exists.
- “Compiled” means a build command succeeded.
- “Automated test passed” means deterministic tests succeeded.
- “Verified on Windows/macOS hardware” requires the applicable manual procedure and recorded environment.

## Current verification record (2026-08-25)

### Verified or compiled in this workspace

- TypeScript type-check and ESLint complete with zero warnings.
- 41 Vitest tests and all Go tests pass.
- Electron source build completes. The retained template Vite deprecation and chunk-size warnings are not source failures.
- On a macOS arm64 development host, the shared Node.js native builder and both platform-specific commands completed without
  PowerShell or shell-specific native scripts. Go cross-compiled the Windows x64 and macOS x86_64/arm64 sidecars, and `lipo`
  recognized both macOS slices in the builder's Universal 2 output. Running the build runner on Windows and Linux hosts remains
  unverified.
- The macOS sidecar initializes ScreenCaptureKit and Metal and exits cleanly when Screen Recording permission is denied.
- The updated Metal shader, including Gaussian-sigma blur, two-ring glare veil, and neutral visual-field masks, compiled
  successfully during native initialization on macOS arm64. The initialized sidecar also accepted a complete visual-parameter
  update with glare set to 50%. This verifies compilation and parameter delivery, not reference-image correctness.
- After Screen Recording permission was granted, the direct-Go ScreenCaptureKit/Metal sidecar accepted live geometry and
  simulation updates for a 900x640 physical-pixel region. It reached approximately 56.2 capture FPS, 54.4 presentation FPS,
  and 2.0 ms mean native frame latency. This verifies frame flow, not shader pixel correctness.
- On macOS hardware, selecting a color-vision condition through the Electron Settings UI created an on-screen native
  presentation surface. WindowServer reported the same bounds for the native surface and Electron SimulationWindow after an
  active-condition resize. The Settings control opened the modeless window, Move dragged the SimulationWindow, Settings
  remained snapped to its right edge, Resize changed both Simulation and native bounds, and a click in the active simulation
  area reached the Wave application underneath. These checks cover click passthrough, not every mouse event listed above.
- Two development sessions, including move/resize and active-condition updates, stopped without the previous
  `Object has been destroyed` rejection or residual Accessibility Lens processes. The settings-window quit icon itself was
  not used for this shutdown check.
- The Windows direct-Go WGC/D3D11/HLSL sidecar cross-compiles for amd64 with `CGO_ENABLED=0`; the tracked result is a PE32+ x64
  executable and does not load a project bridge DLL.
- Electron development startup created the main process, GPU process, both application renderers, detached DevTools, and the
  native sidecar.
- `yarn dist:mac` generated x64 and arm64 DMG/ZIP artifacts. Both packaged apps contain only the Universal
  `darwin-universal/accessibility_lens_native` and Metal shader under their native resource directory. The executable retained
  mode `0755`, `lipo` reported x86_64 and arm64 slices, and strict deep code-signature verification passed for both apps.
- The packaged arm64 app launched its packaged native sidecar and quit without residual main, helper, or native processes.
  Notarization was skipped because notarization credentials were not configured.

### Unverified

- Windows direct-Go WGC/D3D11/HLSL execution, z-order, exclusion, and cleanup on Windows 11.
- Double-click, right-click, wheel, scroll, and drag passthrough; maximize/restore; minimize/restore; and quit-icon shutdown.
- Mixed-monitor DPI/Retina behavior, hot-plug recovery, refresh mismatch, and cross-display interactions.
- Reference-image equality across HLSL and Metal.
- macOS notarization and post-notarization Gatekeeper assessment; Windows installer execution.
- Full HD/QHD/4K/Retina capture FPS, presentation FPS, latency, drops, CPU, GPU, and memory measurements.
