//go:build windows

package platform

import (
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"runtime"
	"sync"
	"time"

	"github.com/deploymenttheory/go-bindings-win32/bindings/win32/foundation"
	graphicsdirect3d "github.com/deploymenttheory/go-bindings-win32/bindings/win32/graphics/direct3d"
	graphicsdirect3d11 "github.com/deploymenttheory/go-bindings-win32/bindings/win32/graphics/direct3d11"
	uihidpi "github.com/deploymenttheory/go-bindings-win32/bindings/win32/ui/hidpi"
	uiwindows "github.com/deploymenttheory/go-bindings-win32/bindings/win32/ui/windowsandmessaging"
	runtimewinrt "github.com/deploymenttheory/go-bindings-winrt/bindings/runtime/winrt"

	"github.com/kakehashi-inc/accessibility_lens/native/internal/api"
)

type windowsAdapter struct {
	mu            sync.RWMutex
	contextMu     sync.Mutex
	status        api.Status
	controlWindow foundation.HWND
	display       api.Display
	region        api.Region
	uniforms      api.SimulationUniforms
	hasRegion     bool
	running       bool

	device  *graphicsdirect3d11.ID3D11Device
	context *graphicsdirect3d11.ID3D11DeviceContext
	units   map[string]*windowsCaptureUnit
}

type windowsThreadCall struct {
	operation func()
	done      chan struct{}
}

var windowsThreadCalls = make(chan windowsThreadCall)

func runOnWindowsThread(operation func()) {
	call := windowsThreadCall{operation: operation, done: make(chan struct{})}
	windowsThreadCalls <- call
	<-call.done
}

func NewAdapter() Adapter {
	return &windowsAdapter{
		status: api.Status{State: "stopped", Version: api.NativeVersion},
		units:  make(map[string]*windowsCaptureUnit),
	}
}

func (a *windowsAdapter) Initialize(params api.InitializeParams) (api.Capabilities, bool, *Error) {
	windowHandle, err := decodeWindowHandle(params.SimulationWindowHandle)
	if err != nil {
		return api.Capabilities{}, false, &Error{Code: "INVALID_ARGUMENT", Operation: "initialize", Detail: err.Error()}
	}
	var initializeError error
	runOnWindowsThread(func() {
		if !uiwindows.IsWindow(foundation.HWND(windowHandle)) {
			initializeError = fmt.Errorf("SimulationWindow handle is not a live window")
			return
		}
		_ = uihidpi.SetProcessDpiAwarenessContext(uihidpi.DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2)
		if err := runtimewinrt.Initialize(); err != nil {
			initializeError = fmt.Errorf("initialize WinRT: %w", err)
			return
		}
		levels := []graphicsdirect3d.D3D_FEATURE_LEVEL{
			graphicsdirect3d.D3D_FEATURE_LEVEL_11_1,
			graphicsdirect3d.D3D_FEATURE_LEVEL_11_0,
		}
		var device *graphicsdirect3d11.ID3D11Device
		var context *graphicsdirect3d11.ID3D11DeviceContext
		var selected graphicsdirect3d.D3D_FEATURE_LEVEL
		initializeError = graphicsdirect3d11.D3D11CreateDevice(
			nil,
			graphicsdirect3d.D3D_DRIVER_TYPE_HARDWARE,
			0,
			graphicsdirect3d11.D3D11_CREATE_DEVICE_BGRA_SUPPORT,
			levels,
			graphicsdirect3d11.D3D11_SDK_VERSION,
			&device,
			&selected,
			&context,
		)
		if initializeError != nil {
			initializeError = fmt.Errorf("create Direct3D 11 device: %w", initializeError)
			return
		}
		a.controlWindow = foundation.HWND(windowHandle)
		a.device = device
		a.context = context
	})
	if initializeError != nil {
		return api.Capabilities{}, false, &Error{
			Code: "GPU_INITIALIZATION_FAILED", Operation: "initialize", Retryable: true, Detail: initializeError.Error(),
		}
	}

	permission := true
	a.mu.Lock()
	a.status = api.Status{
		State: "ready", Version: api.NativeVersion, CaptureAPI: "Windows Graphics Capture", GPUAPI: "Direct3D 11",
		PermissionGranted: &permission,
	}
	a.mu.Unlock()
	return windowsCapabilities(), permission, nil
}

func decodeWindowHandle(value string) (uintptr, error) {
	bytes, err := hex.DecodeString(value)
	if err != nil || len(bytes) != 8 {
		return 0, fmt.Errorf("invalid x64 SimulationWindow handle")
	}
	return uintptr(binary.LittleEndian.Uint64(bytes)), nil
}

func (a *windowsAdapter) Start() *Error {
	var startError error
	runOnWindowsThread(func() {
		a.mu.Lock()
		defer a.mu.Unlock()
		if a.running {
			return
		}
		if !a.hasRegion {
			startError = fmt.Errorf("capture region is not configured")
			return
		}
		if err := a.rebuildUnitsLocked(); err != nil {
			startError = err
			return
		}
		for _, unit := range a.units {
			if err := unit.start(); err != nil {
				startError = err
				return
			}
		}
		a.running = true
		a.status.State = "running"
	})
	if startError != nil {
		return &Error{Code: "CAPTURE_INITIALIZATION_FAILED", Operation: "start", Retryable: true, Detail: startError.Error()}
	}
	return nil
}

func (a *windowsAdapter) Stop() *Error {
	var stopError error
	runOnWindowsThread(func() {
		a.mu.Lock()
		defer a.mu.Unlock()
		for _, unit := range a.units {
			if err := unit.stop(); err != nil && stopError == nil {
				stopError = err
			}
		}
		a.running = false
		a.status.State = "stopped"
	})
	if stopError != nil {
		return &Error{Code: "CAPTURE_STOPPED", Operation: "stop", Retryable: true, Detail: stopError.Error()}
	}
	return nil
}

func (a *windowsAdapter) Suspend() *Error {
	if err := a.Stop(); err != nil {
		return err
	}
	a.mu.Lock()
	a.status.State = "suspended"
	a.mu.Unlock()
	return nil
}

func (a *windowsAdapter) Resume() *Error {
	return a.Start()
}

func (a *windowsAdapter) SetDisplay(display api.Display) *Error {
	a.mu.Lock()
	a.display = display
	a.mu.Unlock()
	return nil
}

func (a *windowsAdapter) SetRegion(region api.Region) *Error {
	if region.LogicalBounds.Width <= 0 || region.LogicalBounds.Height <= 0 || len(region.Regions) == 0 {
		return &Error{Code: "INVALID_ARGUMENT", Operation: "setRegion", Detail: "capture region is empty"}
	}
	var rebuildError error
	runOnWindowsThread(func() {
		a.mu.Lock()
		defer a.mu.Unlock()
		a.region = region
		a.hasRegion = true
		if a.device != nil {
			rebuildError = a.rebuildUnitsLocked()
		}
	})
	if rebuildError != nil {
		return &Error{Code: "CAPTURE_INITIALIZATION_FAILED", Operation: "setRegion", Retryable: true, Detail: rebuildError.Error()}
	}
	return nil
}

func (a *windowsAdapter) SetUniforms(uniforms api.SimulationUniforms) *Error {
	a.mu.Lock()
	a.uniforms = uniforms
	units := copyWindowsUnits(a.units)
	a.mu.Unlock()
	for _, unit := range units {
		unit.setBaseUniforms(uniforms)
	}
	return nil
}

func (a *windowsAdapter) Status() api.Status {
	a.mu.RLock()
	status := a.status
	units := copyWindowsUnits(a.units)
	a.mu.RUnlock()
	status.CaptureFPS = 0
	status.PresentationFPS = 0
	status.LatencyMS = 0
	status.DroppedFrames = 0
	for _, unit := range units {
		metrics := unit.metricsSnapshot()
		status.CaptureFPS += metrics.captureFPS
		status.PresentationFPS += metrics.presentationFPS
		if metrics.latencyMS > status.LatencyMS {
			status.LatencyMS = metrics.latencyMS
		}
		status.DroppedFrames += metrics.droppedFrames
	}
	return status
}

func (a *windowsAdapter) Shutdown() *Error {
	var shutdownError error
	runOnWindowsThread(func() {
		a.mu.Lock()
		defer a.mu.Unlock()
		for id, unit := range a.units {
			if err := unit.close(); err != nil && shutdownError == nil {
				shutdownError = err
			}
			delete(a.units, id)
		}
		if a.context != nil {
			a.context.Release()
			a.context = nil
		}
		if a.device != nil {
			a.device.Release()
			a.device = nil
		}
		a.running = false
		a.status.State = "stopped"
	})
	if shutdownError != nil {
		return &Error{Code: "INTERNAL_ERROR", Operation: "shutdown", Detail: shutdownError.Error()}
	}
	return nil
}

func (a *windowsAdapter) rebuildUnitsLocked() error {
	wanted := make(map[string]struct{}, len(a.region.Regions))
	for _, region := range a.region.Regions {
		wanted[region.DisplayID] = struct{}{}
		unit := a.units[region.DisplayID]
		if unit == nil {
			monitor := windowsMonitorForRegion(region.PhysicalScreenBounds)
			if monitor == 0 {
				return fmt.Errorf("resolve monitor for display %s", region.DisplayID)
			}
			unit = newWindowsCaptureUnit(
				a.device,
				a.context,
				&a.contextMu,
				monitor,
				a.controlWindow,
			)
			a.units[region.DisplayID] = unit
		}
		if err := unit.configure(region, a.region.LogicalBounds, a.uniforms); err != nil {
			return err
		}
		if a.running {
			if err := unit.start(); err != nil {
				return err
			}
		}
	}
	for displayID, unit := range a.units {
		if _, ok := wanted[displayID]; ok {
			continue
		}
		if err := unit.close(); err != nil {
			return err
		}
		delete(a.units, displayID)
	}
	return nil
}

func windowsCapabilities() api.Capabilities {
	return api.Capabilities{
		ProtocolVersion: api.ProtocolVersion,
		NativeVersion:   api.NativeVersion,
		OS:              runtime.GOOS,
		Architecture:    runtime.GOARCH,
		CaptureAPI:      "Windows Graphics Capture",
		GPUAPI:          "Direct3D 11",
		SelfExclusion:   true,
		CrossDisplay:    true,
		ColorModels: []string{
			"protanomaly", "protanopia", "deuteranomaly", "deuteranopia", "tritanomaly", "tritanopia",
			"achromatopsia", "rod-monochromacy", "cone-monochromacy", "blue-cone-monochromacy",
		},
		VisualEffects: []string{"blur", "contrast", "brightness", "saturation", "glare", "cataract", "visual-field"},
		MaximumFPS:    60,
	}
}

func copyWindowsUnits(source map[string]*windowsCaptureUnit) []*windowsCaptureUnit {
	units := make([]*windowsCaptureUnit, 0, len(source))
	for _, unit := range source {
		units = append(units, unit)
	}
	return units
}

func RunMainLoop(done <-chan struct{}) {
	pump := func() {
		var message uiwindows.MSG
		for uiwindows.PeekMessage(&message, 0, 0, 0, uiwindows.PM_REMOVE) {
			uiwindows.TranslateMessage(&message)
			uiwindows.DispatchMessage(&message)
		}
	}

	ticker := time.NewTicker(time.Second / 120)
	defer ticker.Stop()
	for {
		select {
		case call := <-windowsThreadCalls:
			call.operation()
			close(call.done)
			pump()
		case <-ticker.C:
			pump()
		case <-done:
			pump()
			return
		}
	}
}
