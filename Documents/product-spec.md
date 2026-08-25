# Product Specification

## Purpose and disclaimer

Accessibility Lens lets people review any visible desktop content under configurable visual conditions. It is an
accessibility design aid, not a diagnostic device, medical test, or claim to reproduce any individual's perception.

## Supported systems

- Windows 11 x64 is the Windows target.
- macOS x86_64 and arm64 are supported; native distribution is Universal 2.
- Linux is the only deferred platform.

## SimulationWindow

- Exactly one logical SimulationWindow exists.
- It is frameless, resizable, movable between displays, and kept above ordinary content.
- Only the compact Move handle, Settings control, and Resize handle accept pointer input.
- The remaining surface passes click, double-click, right-click, down/up, wheel, scroll, and drag to the app below.
- Main-process cursor hit testing enables input before a handle click; renderer mouse events are not used to escape passthrough.
- Minimum size is 320 by 240 logical pixels.
- Moving or resizing updates native capture/presentation continuously with coalesced geometry events.

## SettingsWindow

- Settings is a separate, modeless BrowserWindow snapped to the right of SimulationWindow.
- Opening Settings preserves the prior combined outer region and shrinks SimulationWindow by the Settings width.
- Closing Settings expands SimulationWindow into the released region.
- Settings never overlays SimulationWindow and is clamped to the active display work area.
- Close-settings is the leftmost icon-only control immediately before the application name. Language, minimize,
  maximize/restore, and quit remain icon-only controls on the right. Tooltips and accessible names describe them without
  consuming permanent label space.
- The Simulation group heading uses text only and has no decorative leading icon.
- Color vision, low vision, and visual field are peer, independently combinable selections in one Simulation group.
- Every non-None menu item places its name on the first line and an occurrence reference on the second. Direct prevalence is
  shown as a percentage with its population scope. When the symptom has no defensible direct prevalence, the second line uses
  a sourced qualitative magnitude or an explicitly labeled related-condition rate. `-` is the last resort after those paths,
  not the default for incomplete research. None has no second line.
- Color vision has deterministic named presets plus Custom. Named anomalous-trichromacy presets use their defined partial
  severity and dichromacy/monochromacy presets use full severity. Adjusting severity changes the selection to Custom while
  retaining an editable model from the same color family. The occurrence reference is not repeated below the dropdown.
- Low vision offers deterministic named presets plus Custom. Preset parameters remain visible below the selector; changing one
  automatically changes the selection to Custom. Choosing Custom directly preserves the source preset values. The dropdown
  never presents shader pixels or effect percentages as population statistics. None hides all parameters.
- Visual field is not nested under low vision. It offers deterministic named presets plus Custom. Changing a parameter moves
  the selection to Custom while retaining the source mask mode and values. Related-disease rates are labeled as related and
  are never claimed as direct prevalence of a field-loss shape. Non-None choices expose size, opacity, feather, and center.
- There is no redundant overall simulation switch. When all three categories are None/effect-free, native presentation stops.
- SimulationWindow contains no permanent status caption; only Move, Settings, and Resize occupy its surface.

## Window actions

- Maximize fills the current display work area, reserving Settings width while Settings is open.
- Restore returns to the exact pre-maximized combined bounds after validating current displays.
- Minimize hides both Electron windows, suspends native capture, and restores prior visibility/state on activation.
- Quit stops capture and callbacks, shuts down native workers/GPU/context, closes windows, then exits Electron.

## Displays and coordinates

- The active display is selected by maximum intersection area with SimulationWindow; center-point display breaks ties.
- Electron stores logical DIP bounds. Each native region message also includes display origin and `scaleFactor` so physical
  pixels are calculated once at the main/native boundary.
- A region crossing displays is decomposed into per-display intersections. The native adapter captures each physical region
  and composites into the logical output. If an adapter reports no cross-display capability, UI shows a limitation status
  instead of leaving behavior undefined.
- Hot-plug removal clamps combined bounds to the nearest remaining work area and restarts affected capture resources.

## Persistence

Persist simulation bounds, Settings visibility, maximized state, restore bounds, display identity, color preset/model/severity,
low-vision preset and parameters, visual-field preset/mask/parameters, language, and schema version. Schema version 4 preserves
custom color and visual-field state; older adjustable color selections migrate to Custom without changing their saved strength.
Older visual values migrate to None, a matching named preset, or Custom. Corrupt/unknown data falls back safely.

## Error behavior

Handle native load/protocol mismatch, unsupported architecture, capture permission denial, capture/GPU initialization failure,
device loss, display removal, unexpected capture stop, and native process exit. Errors are stable codes localized in Electron.
Screen Recording denial is an expected permission state: show localized guidance and avoid repeated start attempts or stack traces.
