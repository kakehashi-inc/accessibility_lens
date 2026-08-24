# Decision 0001: Versioned native sidecar

- Status: Accepted
- Date: 2026-08-24

## Decision

Use one Go sidecar per Electron application instance. Send only versioned JSON Lines control/status messages. The sidecar owns
capture, GPU simulation, and a native presentation surface placed below the transparent Electron control surface.

## Rationale

This keeps frames on the GPU, isolates native crashes and callbacks from Electron, avoids Node-API ABI coupling, supports an
independent native build, and gives lifecycle supervision a process boundary. Control IPC volume is tiny compared with frames.

## Consequences

Window z-order and geometry must be synchronized across processes and tested on both OSes. Packaging must include the correct
sidecar and shader assets. Startup/version handshake and bounded graceful shutdown are mandatory.

