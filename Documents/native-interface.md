# Native Interface

## Transport

Electron starts one long-running native sidecar and exchanges UTF-8 JSON Lines through stdin/stdout. stderr is diagnostic
logging only. Each command carries `protocolVersion`, a monotonic numeric `requestId`, `method`, and validated `params`.
Each response echoes `requestId`; unsolicited status/metrics messages use an `event` field.

Protocol version `1` exposes:

- `initialize`: Electron/native versions, Electron `process.platform` and `process.arch` identifiers, Electron PID,
  SimulationWindow native identifier, settings snapshot. The native engine normalizes Electron's `win32`/`x64` names to
  Go's equivalent `windows`/`amd64` runtime names before checking compatibility.
- `shutdown`: idempotent ordered teardown.
- `start`, `stop`, `suspend`, `resume`.
- `setDisplay`: stable display ID, logical/physical bounds, scale factor, refresh rate when known.
- `setRegion`: logical output bounds and one or more display intersections. Each intersection includes display-local physical
  capture bounds and absolute physical screen bounds; Electron derives the latter with its Windows DIP-to-screen conversion.
- `setSimulation`: language-neutral color model ID or `none`; no separate enabled flag.
- `setSimulationStrength`: finite number from 0 through 1.
- `setVisualParameters`: complete validated low-vision and visual-field parameter object. Renderer-only preset IDs are not
  sent; a custom visual-field setting sends its retained native mask mode and numeric values.
- `getVersion`, `getCapabilities`, `getStatus`.

## Response and errors

Success is `{ "protocolVersion": 1, "requestId": 7, "ok": true, "result": ... }`. Failure is the same envelope with
`ok: false` and `{ "code", "operation", "retryable", "detail" }`. `detail` is diagnostic and must not be displayed directly.

Stable codes include `NATIVE_NOT_FOUND`, `PROTOCOL_MISMATCH`, `UNSUPPORTED_ARCHITECTURE`, `PERMISSION_DENIED`,
`CAPTURE_INITIALIZATION_FAILED`, `GPU_INITIALIZATION_FAILED`, `DEVICE_LOST`, `DISPLAY_DISCONNECTED`,
`CAPTURE_STOPPED`, `INVALID_ARGUMENT`, `INVALID_STATE`, and `INTERNAL_ERROR`.

## Lifecycle

```text
created -> initialized -> running <-> suspended -> stopped -> shutdown
```

`initialize` and `shutdown` are idempotent. Setters are valid after initialization and update the next frame atomically.
Electron sends `shutdown`, closes stdin, waits a bounded interval, and terminates only an unresponsive owned child.

## Capabilities

Capabilities report protocol/native version, OS/architecture, capture API, GPU API, self-exclusion, cross-display composition,
supported color models, supported low-vision operations, maximum frame rate, and whether permission is granted/required.

## Performance contract

No frame payload or OS object enters JSON. Geometry updates are coalesced to one pending update. Status metrics are emitted at
most once per second and currently include capture FPS, presentation FPS, mean GPU-completion/presentation latency, and dropped
frames. CPU, GPU, and memory usage remain target-OS measurement items rather than protocol fields.
