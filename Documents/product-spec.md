# Product Specification

## Purpose and disclaimer

Accessibility Lens lets people review any visible desktop content under configurable visual conditions. It is an
accessibility design aid, not a diagnostic device, medical test, or claim to reproduce any individual's perception.

## Supported systems

- Windows 11 x64 is the current Windows target. Windows arm64 is deferred until the WinRT Go module publishes official arm64
  support.
- macOS x86_64 and arm64 are supported.
- Every Windows and macOS package includes only the native engine matching its Electron architecture.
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
- Color vision offers None and defined conditions, without Custom. Anomalous-trichromacy conditions start at the deterministic
  50% model midpoint and remain selected when severity is adjusted from 1% through 99%; 50% is not presented as population
  median severity. Dichromacy and monochromacy conditions are complete forms fixed at 100% and expose no ineffective
  severity control. The menu places None first, then the numbered protan/type 1, deutan/type 2, tritan/type 3, and
  monochromacy families in classification order. Within each chromatic family, anomalous trichromacy precedes complete
  dichromacy. The occurrence reference is not repeated below the dropdown.
- Low vision offers deterministic named presets plus Custom, including cataract-, glaucoma-, age-related-macular-degeneration-,
  and retinitis-pigmentosa-oriented choices. These choices set only low-vision parameters; they never alter color vision or
  visual field. Preset parameters remain visible below the selector; changing one automatically changes the selection to
  Custom. Choosing Custom directly preserves the source preset values. The dropdown never presents shader pixels or effect
  percentages as population statistics. None hides all parameters. Acuity presets use
  Gaussian sigma anchors of 2.4, 7.3, and 19.8 physical pixels for mild, moderate, and severe review. The measured mapping is a
  screen-review proxy and does not replace calibration for viewing distance, baseline acuity, and display conditions.
  Menu order is None, progressively stronger acuity-loss presets, isolated contrast/glare conditions, disease-oriented
  low-vision presets, then Custom.
- Visual field is not nested under low vision. It offers deterministic named presets plus Custom. Changing a parameter moves
  the selection to Custom while retaining the source mask mode and values. Related-disease rates are labeled as related and
  are never claimed as direct prevalence of a field-loss shape. Non-None choices expose size, opacity, feather, and center.
  Presets are middle-intensity, screen-fixed review masks rather than clinical degree-of-field claims; clinical mapping requires
  physical display dimensions, viewing distance, and gaze tracking. Menu order is None, peripheral loss, tunnel vision,
  central loss, scotoma, then Custom, grouping broad peripheral patterns before central and localized loss.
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

Persist simulation bounds, Settings visibility, maximized state, restore bounds, display identity, color condition/severity,
low-vision preset and parameters, visual-field preset/mask/parameters, language, and schema version. Schema version 5 removes
the color preset/model split. Older custom color endpoints migrate to None or the corresponding dichromacy, while intermediate
strengths migrate to the corresponding anomalous-trichromacy condition without changing strength. Older visual values migrate
to None, a matching named preset, or Custom. Corrupt/unknown data falls back safely.

## Error behavior

Handle native load/protocol mismatch, unsupported architecture, capture permission denial, capture/GPU initialization failure,
device loss, display removal, unexpected capture stop, and native process exit. Errors are stable codes localized in Electron.
Screen Recording denial is an expected permission state: show localized guidance and avoid repeated start attempts or stack traces.
