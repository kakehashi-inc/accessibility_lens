package engine

import (
	"encoding/json"
	"runtime"
	"testing"

	"github.com/kakehashi-inc/accessibility_lens/native/internal/api"
	"github.com/kakehashi-inc/accessibility_lens/native/internal/platform"
)

type fakeAdapter struct {
	status   api.Status
	uniforms api.SimulationUniforms
}

func (f *fakeAdapter) Initialize(api.InitializeParams) (api.Capabilities, bool, *platform.Error) {
	permission := true
	f.status = api.Status{State: "ready", PermissionGranted: &permission}
	return api.Capabilities{ProtocolVersion: 1, NativeVersion: api.NativeVersion}, true, nil
}
func (f *fakeAdapter) Start() *platform.Error                 { f.status.State = "running"; return nil }
func (f *fakeAdapter) Stop() *platform.Error                  { f.status.State = "stopped"; return nil }
func (f *fakeAdapter) Suspend() *platform.Error               { f.status.State = "suspended"; return nil }
func (f *fakeAdapter) Resume() *platform.Error                { f.status.State = "running"; return nil }
func (f *fakeAdapter) SetDisplay(api.Display) *platform.Error { return nil }
func (f *fakeAdapter) SetRegion(api.Region) *platform.Error   { return nil }
func (f *fakeAdapter) SetUniforms(value api.SimulationUniforms) *platform.Error {
	f.uniforms = value
	return nil
}
func (f *fakeAdapter) Status() api.Status        { return f.status }
func (f *fakeAdapter) Shutdown() *platform.Error { return nil }

func command(method string, params any) api.Command {
	encoded, _ := json.Marshal(params)
	return api.Command{ProtocolVersion: api.ProtocolVersion, RequestID: 1, Method: method, Params: encoded}
}

func initialize(engine *Engine) api.Response {
	return engine.Handle(command("initialize", api.InitializeParams{
		Platform: runtime.GOOS, Architecture: runtime.GOARCH, ElectronPID: 42,
	}))
}

func TestProtocolAndLifecycle(t *testing.T) {
	adapter := &fakeAdapter{}
	instance := New(adapter)
	if response := initialize(instance); !response.OK {
		t.Fatalf("initialize failed: %+v", response.Error)
	}
	if response := instance.Handle(command("start", nil)); !response.OK || adapter.status.State != "running" {
		t.Fatalf("start failed: %+v", response.Error)
	}
	if response := instance.Handle(command("suspend", nil)); !response.OK || adapter.status.State != "suspended" {
		t.Fatalf("suspend failed: %+v", response.Error)
	}
}

func TestInitialSimulationUsesNoColorTransformation(t *testing.T) {
	adapter := &fakeAdapter{}
	instance := New(adapter)
	if response := initialize(instance); !response.OK {
		t.Fatalf("initialize failed: %+v", response.Error)
	}
	if adapter.uniforms.Strength != 0 || adapter.uniforms.ColorMode != 0 {
		t.Fatalf("unexpected initial color uniforms: %+v", adapter.uniforms)
	}
	if adapter.uniforms.MatrixRows[0] != 1 || adapter.uniforms.MatrixRows[5] != 1 || adapter.uniforms.MatrixRows[10] != 1 {
		t.Fatalf("initial color matrix is not identity: %v", adapter.uniforms.MatrixRows)
	}
}

func TestCompleteSimulationUsesPublishedFullMatrix(t *testing.T) {
	adapter := &fakeAdapter{}
	instance := New(adapter)
	initialize(instance)
	response := instance.Handle(command("setSimulation", map[string]any{"id": "deuteranopia"}))
	if !response.OK {
		t.Fatalf("setSimulation failed: %+v", response.Error)
	}
	if adapter.uniforms.MatrixRows[0] != 0.367322 {
		t.Fatalf("unexpected matrix: %v", adapter.uniforms.MatrixRows)
	}
}

func TestFixedMonochromacyIgnoresPartialStrength(t *testing.T) {
	adapter := &fakeAdapter{}
	instance := New(adapter)
	initialize(instance)
	instance.Handle(command("setSimulation", map[string]any{"id": "achromatopsia"}))
	response := instance.Handle(command("setSimulationStrength", map[string]any{"strength": 0.2}))
	if !response.OK {
		t.Fatalf("setSimulationStrength failed: %+v", response.Error)
	}
	if adapter.uniforms.ColorMode != 1 || adapter.uniforms.Strength != 1 {
		t.Fatalf("fixed monochromacy must stay complete: %+v", adapter.uniforms)
	}
}

func TestRejectsUnknownSimulation(t *testing.T) {
	instance := New(&fakeAdapter{})
	initialize(instance)
	response := instance.Handle(command("setSimulation", map[string]any{"id": "unsupported"}))
	if response.OK || response.Error == nil || response.Error.Code != "INVALID_ARGUMENT" {
		t.Fatalf("expected INVALID_ARGUMENT, got %+v", response)
	}
}
