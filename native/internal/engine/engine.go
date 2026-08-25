package engine

import (
	"encoding/json"
	"math"
	"runtime"
	"sync"

	"github.com/kakehashi-inc/accessibility_lens/native/internal/api"
	"github.com/kakehashi-inc/accessibility_lens/native/internal/platform"
	"github.com/kakehashi-inc/accessibility_lens/native/internal/simulation"
)

type Engine struct {
	mu           sync.Mutex
	adapter      platform.Adapter
	initialized  bool
	running      bool
	simulationID string
	severity     float64
	visual       api.VisualParameters
	capabilities api.Capabilities
}

func New(adapter platform.Adapter) *Engine {
	return &Engine{
		adapter:      adapter,
		simulationID: "none",
		severity:     0,
		visual: api.VisualParameters{
			VisualField: api.VisualField{Mode: "none", Size: 0.48, Opacity: 0.9, Feather: 0.12, CenterX: 0.5, CenterY: 0.5},
		},
	}
}

func (e *Engine) Status() api.Status {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.adapter.Status()
}

func (e *Engine) Handle(command api.Command) api.Response {
	e.mu.Lock()
	defer e.mu.Unlock()

	if command.ProtocolVersion != api.ProtocolVersion {
		return failure(command, "PROTOCOL_MISMATCH", command.Method, false, "unsupported protocol version")
	}

	switch command.Method {
	case "initialize":
		return e.initialize(command)
	case "shutdown":
		return e.shutdown(command)
	case "getVersion":
		return success(command, map[string]any{"version": api.NativeVersion})
	case "getCapabilities":
		return success(command, e.capabilities)
	case "getStatus":
		return success(command, e.adapter.Status())
	}

	if !e.initialized {
		return failure(command, "INVALID_STATE", command.Method, false, "initialize must be called first")
	}

	switch command.Method {
	case "start":
		if err := e.adapter.Start(); err != nil {
			return platformFailure(command, err)
		}
		e.running = true
		return success(command, e.adapter.Status())
	case "stop":
		if err := e.adapter.Stop(); err != nil {
			return platformFailure(command, err)
		}
		e.running = false
		return success(command, e.adapter.Status())
	case "suspend":
		if err := e.adapter.Suspend(); err != nil {
			return platformFailure(command, err)
		}
		return success(command, e.adapter.Status())
	case "resume":
		if err := e.adapter.Resume(); err != nil {
			return platformFailure(command, err)
		}
		return success(command, e.adapter.Status())
	case "setDisplay":
		var display api.Display
		if !decode(command.Params, &display) || display.ID == "" || display.ScaleFactor <= 0 {
			return failure(command, "INVALID_ARGUMENT", command.Method, false, "invalid display")
		}
		if err := e.adapter.SetDisplay(display); err != nil {
			return platformFailure(command, err)
		}
		return success(command, nil)
	case "setRegion":
		var region api.Region
		if !decode(command.Params, &region) || !validBounds(region.LogicalBounds) || len(region.Regions) == 0 {
			return failure(command, "INVALID_ARGUMENT", command.Method, false, "invalid region")
		}
		if err := e.adapter.SetRegion(region); err != nil {
			return platformFailure(command, err)
		}
		return success(command, nil)
	case "setSimulation":
		var params struct {
			ID string `json:"id"`
		}
		if !decode(command.Params, &params) || !validSimulationID(params.ID) {
			return failure(command, "INVALID_ARGUMENT", command.Method, false, "unknown simulation ID")
		}
		e.simulationID = params.ID
		return e.applyUniforms(command)
	case "setSimulationStrength":
		var params struct {
			Strength float64 `json:"strength"`
		}
		if !decode(command.Params, &params) || math.IsNaN(params.Strength) || params.Strength < 0 || params.Strength > 1 {
			return failure(command, "INVALID_ARGUMENT", command.Method, false, "strength must be within 0 and 1")
		}
		e.severity = params.Strength
		return e.applyUniforms(command)
	case "setVisualParameters":
		var visual api.VisualParameters
		if !decode(command.Params, &visual) || !validVisual(visual) {
			return failure(command, "INVALID_ARGUMENT", command.Method, false, "invalid visual parameters")
		}
		e.visual = visual
		return e.applyUniforms(command)
	default:
		return failure(command, "INVALID_ARGUMENT", command.Method, false, "unknown method")
	}
}

func (e *Engine) initialize(command api.Command) api.Response {
	if e.initialized {
		return success(command, map[string]any{
			"version":           api.NativeVersion,
			"captureApi":        e.capabilities.CaptureAPI,
			"gpuApi":            e.capabilities.GPUAPI,
			"permissionGranted": e.adapter.Status().PermissionGranted,
		})
	}
	var params api.InitializeParams
	if !decode(command.Params, &params) || params.ElectronPID <= 0 {
		return failure(command, "INVALID_ARGUMENT", command.Method, false, "invalid initialization parameters")
	}
	if !matchesRuntime(params.Platform, params.Architecture) {
		return failure(command, "UNSUPPORTED_ARCHITECTURE", command.Method, false, "platform or architecture mismatch")
	}
	capabilities, permission, err := e.adapter.Initialize(params)
	if err != nil {
		return platformFailure(command, err)
	}
	e.capabilities = capabilities
	e.initialized = true
	if err := e.applyUniformsToAdapter(); err != nil {
		return platformFailure(command, err)
	}
	return success(command, map[string]any{
		"version":           api.NativeVersion,
		"captureApi":        capabilities.CaptureAPI,
		"gpuApi":            capabilities.GPUAPI,
		"permissionGranted": permission,
	})
}

func matchesRuntime(platformName string, architecture string) bool {
	return normalizePlatform(platformName) == runtime.GOOS && normalizeArchitecture(architecture) == runtime.GOARCH
}

func normalizePlatform(platformName string) string {
	if platformName == "win32" {
		return "windows"
	}
	return platformName
}

func normalizeArchitecture(architecture string) string {
	switch architecture {
	case "x64":
		return "amd64"
	case "ia32":
		return "386"
	default:
		return architecture
	}
}

func (e *Engine) shutdown(command api.Command) api.Response {
	if e.initialized {
		if err := e.adapter.Shutdown(); err != nil {
			return platformFailure(command, err)
		}
	}
	e.initialized = false
	e.running = false
	return success(command, nil)
}

func (e *Engine) applyUniforms(command api.Command) api.Response {
	if err := e.applyUniformsToAdapter(); err != nil {
		return platformFailure(command, err)
	}
	return success(command, nil)
}

func (e *Engine) applyUniformsToAdapter() *platform.Error {
	matrix, colorMode := simulation.Uniforms(e.simulationID, e.severity)
	rows := [12]float32{
		matrix[0], matrix[1], matrix[2], 0,
		matrix[3], matrix[4], matrix[5], 0,
		matrix[6], matrix[7], matrix[8], 0,
	}
	strength := simulation.EffectiveStrength(e.simulationID, e.severity)
	return e.adapter.SetUniforms(api.SimulationUniforms{
		MatrixRows:          rows,
		ColorMode:           colorMode,
		FieldMode:           simulation.FieldMode(e.visual.VisualField.Mode),
		Strength:            strength,
		BlurRadius:          e.visual.BlurRadius,
		ContrastReduction:   e.visual.ContrastReduction,
		BrightnessReduction: e.visual.BrightnessReduction,
		SaturationReduction: e.visual.SaturationReduction,
		Glare:               e.visual.Glare,
		Cataract:            e.visual.Cataract,
		FieldSize:           e.visual.VisualField.Size,
		FieldOpacity:        e.visual.VisualField.Opacity,
		FieldFeather:        e.visual.VisualField.Feather,
		FieldCenterX:        e.visual.VisualField.CenterX,
		FieldCenterY:        e.visual.VisualField.CenterY,
	})
}

func decode(data json.RawMessage, target any) bool {
	return len(data) > 0 && json.Unmarshal(data, target) == nil
}

func validBounds(bounds api.Bounds) bool {
	return isFinite(bounds.X) && isFinite(bounds.Y) && isFinite(bounds.Width) && isFinite(bounds.Height) &&
		bounds.Width > 0 && bounds.Height > 0
}

func isFinite(value float64) bool {
	return !math.IsNaN(value) && !math.IsInf(value, 0)
}

func validVisual(visual api.VisualParameters) bool {
	values := []float32{
		visual.BlurRadius,
		visual.ContrastReduction,
		visual.BrightnessReduction,
		visual.SaturationReduction,
		visual.Glare,
		visual.Cataract,
		visual.VisualField.Size,
		visual.VisualField.Opacity,
		visual.VisualField.Feather,
		visual.VisualField.CenterX,
		visual.VisualField.CenterY,
	}
	for _, value := range values {
		if math.IsNaN(float64(value)) || math.IsInf(float64(value), 0) {
			return false
		}
	}
	return visual.BlurRadius >= 0 && visual.BlurRadius <= 24 &&
		visual.ContrastReduction >= 0 && visual.ContrastReduction <= 1 &&
		visual.BrightnessReduction >= 0 && visual.BrightnessReduction <= 1 &&
		visual.SaturationReduction >= 0 && visual.SaturationReduction <= 1 &&
		visual.Glare >= 0 && visual.Glare <= 1 && visual.Cataract >= 0 && visual.Cataract <= 1 &&
		visual.VisualField.Size >= 0.05 && visual.VisualField.Size <= 1 &&
		visual.VisualField.Opacity >= 0 && visual.VisualField.Opacity <= 1 &&
		visual.VisualField.Feather >= 0.01 && visual.VisualField.Feather <= 0.5 &&
		visual.VisualField.CenterX >= 0 && visual.VisualField.CenterX <= 1 &&
		visual.VisualField.CenterY >= 0 && visual.VisualField.CenterY <= 1
}

func validSimulationID(id string) bool {
	switch id {
	case "none", "protanomaly", "protanopia", "deuteranomaly", "deuteranopia", "tritanomaly", "tritanopia",
		"achromatopsia", "rod-monochromacy", "cone-monochromacy", "blue-cone-monochromacy":
		return true
	default:
		return false
	}
}

func success(command api.Command, result any) api.Response {
	return api.Response{ProtocolVersion: api.ProtocolVersion, RequestID: command.RequestID, OK: true, Result: result}
}

func failure(command api.Command, code string, operation string, retryable bool, detail string) api.Response {
	return api.Response{
		ProtocolVersion: api.ProtocolVersion,
		RequestID:       command.RequestID,
		OK:              false,
		Error:           &api.Failure{Code: code, Operation: operation, Retryable: retryable, Detail: detail},
	}
}

func platformFailure(command api.Command, err *platform.Error) api.Response {
	return failure(command, err.Code, err.Operation, err.Retryable, err.Detail)
}
