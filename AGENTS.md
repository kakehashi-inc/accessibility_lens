# Accessibility Lens Repository Map

## Purpose

Accessibility Lens is a desktop visual-accessibility simulator for Windows 11 and macOS.
It overlays one resizable region on existing desktop content for color-vision, low-vision,
and visual-field review without modifying the application being inspected.

## System of Record

- The `<project_details>` block below contains mandatory project rules and must remain unchanged.
- Detailed product, architecture, native-interface, simulation, build, and test specifications live in `Documents/`.
- Read the relevant `Documents/` files and inspect the implementation before changing behavior or architecture.
- Never report target-OS or hardware verification unless it was performed on that target.

## Current Technology

- Node.js 22, Yarn 4, Electron 43, and TypeScript 5.9.
- React 19, MUI 9, Zustand 5, i18next, and react-i18next.
- Vite 8 for renderer builds and TypeScript for main/preload builds.
- Go Modules for the native sidecar; HLSL on Windows and Metal Shading Language on macOS.
- electron-builder for packages; Vitest, Go tests, ESLint 9, and Prettier 3 for quality checks.

## Repository Layout

- `src/main/`: Electron lifecycle, trusted services, window management, and IPC.
- `src/preload/`: narrow context-isolated renderer API.
- `src/renderer/`: React/MUI views, Zustand state, theme, and renderer-only i18n.
- `src/shared/`: serializable types, normalization, geometry, protocol, presets, and reference data.
- `native/`: Go sidecar, OS adapters, shaders, and tracked binaries.
- `public/` and `build/`: source assets, packaging resources, and macOS entitlements.
- `scripts/`: native-build/release helpers and temporary investigations.
- `Documents/`: detailed specifications, testing records, and architecture decisions.

## Architecture Boundary

- Electron owns application lifecycle, control surfaces, window geometry, input routing, settings,
  persistence, i18n, reference data, user-facing errors, packaging, and native orchestration.
- The Go sidecar owns capture, display/region selection, self-exclusion, GPU processing,
  native presentation surfaces, frame pacing, metrics, and native resource lifecycle.
- Renderer code uses only the typed preload API and never loads or calls native code directly.
- Native errors cross the boundary as stable codes and structured details, never UI prose.
- Frames, OS handles, textures, callbacks, and framework objects never cross into renderer code.

## Platform and Performance Direction

- Windows implementation uses Windows Graphics Capture, WinRT, D3D11, and HLSL.
- macOS implementation uses ScreenCaptureKit, SCContentFilter, Metal, and IOSurface-backed frames.
- Windows and macOS share the public Go contract and simulation constants, not forced GPU internals.
- Linux capture is deferred; preserve the template's future Linux package and release configuration.
- Keep capture, processing, and presentation on the GPU; never stream full frames through Go `[]byte`,
  Electron buffers, image encoders, CSS filters, or renderer IPC.
- Keep HLSL and Metal math, constants, pass order, gamut policy, and severity behavior aligned.
- Stop capture and callbacks before releasing workers and GPU resources; shutdown must be idempotent.

## Commands

- Install/start: `yarn install`, `yarn dev`.
- Format/lint: `yarn format`, `yarn lint`, `yarn eslint src --max-warnings=0`.
- Tests: `yarn test`, `yarn native:test`.
- Native builds on any host: `yarn native:build`, `yarn native:build:mac`, `yarn native:build:win`.
- Electron build/package: `yarn build`, `yarn dist:mac`, `yarn dist:win`.
- Future Linux package command: `yarn dist:linux`; it is not a supported native release.
- Generated Electron cleanup: `yarn clean`.

## UI and State Rules

- Use MUI components, icons, theme tokens, and `sx`; do not introduce a second UI system.
- Maintain exactly one `SimulationWindow` and at most one modeless `SettingsWindow`.
- Only Move, Settings, and Resize accept input on the simulation surface; the rest is click-through.
- Settings snaps to the simulation window's right edge and must never cover the simulation area.
- Treat color vision, low vision, and visual field as peer, independently combinable simulation categories.
- Named presets in all three categories have deterministic shared parameters; editing one creates a custom setting.
- Put language-neutral IDs, presets, occurrence references, evidence metadata, and sources outside React components.
- Persist settings under `~/.accessibility_lens` and recover safely when displays are removed.
- Centralize logical-DIP to physical-pixel conversion, including mixed-scale display intersections.

## Native and Git Rules

- Shared and platform-specific Go code is under `native/internal/`; HLSL and Metal shader sources are under
  `native/shaders/`.
- Keep native source, shaders, root build scripts, and completed native binaries in Git together.
- Do not commit `node_modules`, `dist`, `release`, installers, archives, or Electron build products.
- Preserve unrelated worktree changes and existing template configuration.

<project_details>
<instruction>
CRITICAL: You MUST read [README.md](README.md) BEFORE taking any action.
</instruction>
<development_rules>
- All developer-facing documents, except `README.md` and `README-ja.md`, MUST be placed in the `Documents` directory.
- After every change, you MUST run the linter and fix all issues. If a linter error is intentionally suppressed, add a comment explaining the reason. **A full build is only required for releases; running the linter alone is sufficient during development.**
- Temporary or investigative scripts (e.g., research/debug scripts) MUST be placed in the `scripts` directory.
- When implementing data models, create one file per table.
- When system behavior changes, update `Documents/システム仕様.md`.
- **`src/main/` MUST NOT import from `src/renderer/`**. i18n is renderer-only.
- When adding or changing user-visible text, update all locale files under `src/renderer/i18n/locales/`.
- When making notable changes, update `CHANGELOG.md` following the [Keep a Changelog](https://keepachangelog.com/) format. Entries must be written in English. `CHANGELOG.md` is for end users: describe each change concisely from the user's perspective (what they can now do or what visibly changes), not the implementation. Do NOT include internal details such as file paths, IPC channel/function names, internal data structures, or code-level mechanics. Record those developer-facing details in `Documents/システム仕様.md` instead.
</development_rules>
</project_details>
