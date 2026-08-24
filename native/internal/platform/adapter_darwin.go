//go:build darwin

package platform

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"sync"
	"time"

	"github.com/kakehashi-inc/accessibility_lens/native/internal/api"
	"github.com/tmc/apple/appkit"
	"github.com/tmc/apple/corefoundation"
	"github.com/tmc/apple/coregraphics"
	"github.com/tmc/apple/dispatch"
	"github.com/tmc/apple/metal"
	"github.com/tmc/apple/objectivec"
	"github.com/tmc/apple/screencapturekit"
)

const darwinOperationTimeout = 5 * time.Second

type darwinAdapter struct {
	mu          sync.RWMutex
	status      api.Status
	electronPID int32
	display     api.Display
	region      api.Region
	uniforms    api.SimulationUniforms
	hasRegion   bool
	running     bool

	device    metal.MTLDeviceObject
	pipeline  metal.MTLRenderPipelineState
	sampler   metal.MTLSamplerState
	content   *screencapturekit.SCShareableContent
	units     map[string]*darwinCaptureUnit
	mainReady <-chan struct{}
}

var darwinApplicationReady = make(chan struct{})

func NewAdapter() Adapter {
	return &darwinAdapter{
		status:    api.Status{State: "stopped", Version: api.NativeVersion},
		units:     make(map[string]*darwinCaptureUnit),
		mainReady: darwinApplicationReady,
	}
}

func (a *darwinAdapter) Initialize(params api.InitializeParams) (api.Capabilities, bool, *Error) {
	if err := a.waitForMainLoop(); err != nil {
		return api.Capabilities{}, false, err
	}

	a.mu.Lock()
	a.electronPID = int32(params.ElectronPID)
	a.mu.Unlock()

	var initializeError error
	dispatch.MainQueue().AsyncAndWait(func() {
		initializeError = a.initializeMetal()
	})
	if initializeError != nil {
		return api.Capabilities{}, false, &Error{
			Code: "GPU_INITIALIZATION_FAILED", Operation: "initialize", Retryable: true, Detail: initializeError.Error(),
		}
	}

	permission := coregraphics.CGPreflightScreenCaptureAccess()
	a.mu.Lock()
	a.status = api.Status{
		State: "ready", Version: api.NativeVersion, CaptureAPI: "ScreenCaptureKit", GPUAPI: "Metal",
		PermissionGranted: &permission,
	}
	a.mu.Unlock()

	return darwinCapabilities(), permission, nil
}

func (a *darwinAdapter) initializeMetal() error {
	if a.device.GetID() != 0 {
		return nil
	}

	device := metal.MTLCreateSystemDefaultDevice()
	if device.GetID() == 0 {
		return fmt.Errorf("MTLCreateSystemDefaultDevice returned nil")
	}
	device.BaseObject().Retain()

	shaderSource, err := loadDarwinShaderSource()
	if err != nil {
		device.BaseObject().Release()
		return err
	}
	library, err := device.NewLibraryWithSourceOptionsError(shaderSource, nil)
	if err != nil {
		device.BaseObject().Release()
		return fmt.Errorf("compile Metal shader: %w", err)
	}
	defer releaseDarwinObject(library)

	vertexFunction := library.NewFunctionWithName("vertexMain")
	fragmentFunction := library.NewFunctionWithName("fragmentMain")
	if vertexFunction.GetID() == 0 || fragmentFunction.GetID() == 0 {
		device.BaseObject().Release()
		return fmt.Errorf("Metal shader entry points were not found")
	}
	defer releaseDarwinObject(vertexFunction)
	defer releaseDarwinObject(fragmentFunction)

	descriptor := metal.NewMTLRenderPipelineDescriptor()
	defer descriptor.Release()
	descriptor.SetVertexFunction(vertexFunction)
	descriptor.SetFragmentFunction(fragmentFunction)
	descriptor.ColorAttachments().ObjectAtIndexedSubscript(0).SetPixelFormat(metal.MTLPixelFormatBGRA8Unorm)
	pipeline, err := device.NewRenderPipelineStateWithDescriptorError(descriptor)
	if err != nil {
		device.BaseObject().Release()
		return fmt.Errorf("create Metal render pipeline: %w", err)
	}

	samplerDescriptor := metal.NewMTLSamplerDescriptor()
	defer samplerDescriptor.Release()
	samplerDescriptor.SetMinFilter(metal.MTLSamplerMinMagFilterLinear)
	samplerDescriptor.SetMagFilter(metal.MTLSamplerMinMagFilterLinear)
	samplerDescriptor.SetSAddressMode(metal.MTLSamplerAddressModeClampToEdge)
	samplerDescriptor.SetTAddressMode(metal.MTLSamplerAddressModeClampToEdge)
	sampler := device.NewSamplerStateWithDescriptor(samplerDescriptor)
	if sampler.GetID() == 0 {
		releaseDarwinObject(pipeline)
		device.BaseObject().Release()
		return fmt.Errorf("create Metal sampler state")
	}

	a.device = device
	a.pipeline = pipeline
	a.sampler = sampler
	return nil
}

func (a *darwinAdapter) Start() *Error {
	a.mu.RLock()
	if a.running {
		a.mu.RUnlock()
		return nil
	}
	hasRegion := a.hasRegion
	a.mu.RUnlock()
	if !hasRegion {
		return &Error{Code: "INVALID_ARGUMENT", Operation: "start", Detail: "capture region is not configured"}
	}
	if !coregraphics.CGPreflightScreenCaptureAccess() && !coregraphics.CGRequestScreenCaptureAccess() {
		a.setPermission(false)
		return &Error{Code: "PERMISSION_DENIED", Operation: "start", Detail: "Screen Recording permission is not granted"}
	}
	a.setPermission(true)

	ctx, cancel := context.WithTimeout(context.Background(), darwinOperationTimeout)
	defer cancel()
	content, err := screencapturekit.GetSCShareableContentClass().GetShareableContentExcludingDesktopWindowsOnScreenWindowsOnly(ctx, false, true)
	if err != nil || content == nil || content.GetID() == 0 {
		return &Error{
			Code: "CAPTURE_INITIALIZATION_FAILED", Operation: "start", Retryable: true,
			Detail: formatDarwinError("get ScreenCaptureKit shareable content", err),
		}
	}
	content.Retain()

	a.mu.Lock()
	previousContent := a.content
	a.content = content
	a.mu.Unlock()
	if previousContent != nil {
		previousContent.Release()
	}

	var rebuildError error
	dispatch.MainQueue().AsyncAndWait(func() {
		rebuildError = a.rebuildUnits()
	})
	if rebuildError != nil {
		return &Error{Code: "CAPTURE_INITIALIZATION_FAILED", Operation: "start", Retryable: true, Detail: rebuildError.Error()}
	}

	a.mu.RLock()
	units := copyDarwinUnits(a.units)
	excluded := a.excludedApplications()
	a.mu.RUnlock()
	if len(units) == 0 {
		return &Error{Code: "CAPTURE_INITIALIZATION_FAILED", Operation: "start", Retryable: true, Detail: "no configured display is available"}
	}
	started := make([]*darwinCaptureUnit, 0, len(units))
	for _, unit := range units {
		if err := unit.start(excluded); err != nil {
			for _, active := range started {
				active.stopCapture()
			}
			return &Error{Code: "CAPTURE_INITIALIZATION_FAILED", Operation: "start", Retryable: true, Detail: err.Error()}
		}
		started = append(started, unit)
	}

	a.mu.Lock()
	a.running = true
	a.status.State = "running"
	a.mu.Unlock()
	return nil
}

func (a *darwinAdapter) Stop() *Error {
	a.mu.RLock()
	units := copyDarwinUnits(a.units)
	a.mu.RUnlock()
	var firstError error
	for _, unit := range units {
		if err := unit.stopCapture(); err != nil && firstError == nil {
			firstError = err
		}
	}
	dispatch.MainQueue().AsyncAndWait(func() {
		for _, unit := range units {
			unit.hide()
		}
	})

	a.mu.Lock()
	a.running = false
	a.status.State = "stopped"
	a.mu.Unlock()
	if firstError != nil {
		return &Error{Code: "CAPTURE_STOPPED", Operation: "stop", Retryable: true, Detail: firstError.Error()}
	}
	return nil
}

func (a *darwinAdapter) Suspend() *Error {
	if err := a.Stop(); err != nil {
		return err
	}
	a.mu.Lock()
	a.status.State = "suspended"
	a.mu.Unlock()
	return nil
}

func (a *darwinAdapter) Resume() *Error {
	return a.Start()
}

func (a *darwinAdapter) SetDisplay(display api.Display) *Error {
	a.mu.Lock()
	a.display = display
	a.mu.Unlock()
	return nil
}

func (a *darwinAdapter) SetRegion(region api.Region) *Error {
	if region.LogicalBounds.Width <= 0 || region.LogicalBounds.Height <= 0 || len(region.Regions) == 0 {
		return &Error{Code: "INVALID_ARGUMENT", Operation: "setRegion", Detail: "capture region is empty"}
	}
	a.mu.Lock()
	a.region = region
	a.hasRegion = true
	contentAvailable := a.content != nil
	a.mu.Unlock()
	if !contentAvailable {
		return nil
	}

	var rebuildError error
	dispatch.MainQueue().AsyncAndWait(func() {
		rebuildError = a.rebuildUnits()
	})
	if rebuildError != nil {
		return &Error{Code: "CAPTURE_INITIALIZATION_FAILED", Operation: "setRegion", Retryable: true, Detail: rebuildError.Error()}
	}
	a.mu.RLock()
	running := a.running
	units := copyDarwinUnits(a.units)
	excluded := a.excludedApplications()
	a.mu.RUnlock()
	if running {
		for _, unit := range units {
			if err := unit.start(excluded); err != nil {
				return &Error{Code: "CAPTURE_INITIALIZATION_FAILED", Operation: "setRegion", Retryable: true, Detail: err.Error()}
			}
		}
	}
	return nil
}

func (a *darwinAdapter) SetUniforms(value api.SimulationUniforms) *Error {
	a.mu.Lock()
	a.uniforms = value
	units := copyDarwinUnits(a.units)
	a.mu.Unlock()
	for _, unit := range units {
		unit.setBaseUniforms(value)
	}
	return nil
}

func (a *darwinAdapter) Status() api.Status {
	a.mu.RLock()
	status := a.status
	units := copyDarwinUnits(a.units)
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

func (a *darwinAdapter) Shutdown() *Error {
	stopError := a.Stop()
	a.mu.Lock()
	units := copyDarwinUnits(a.units)
	a.units = make(map[string]*darwinCaptureUnit)
	content := a.content
	a.content = nil
	pipeline := a.pipeline
	a.pipeline = nil
	sampler := a.sampler
	a.sampler = nil
	device := a.device
	a.device = metal.MTLDeviceObject{}
	a.status.State = "stopped"
	a.mu.Unlock()

	dispatch.MainQueue().AsyncAndWait(func() {
		for _, unit := range units {
			unit.close()
		}
	})
	if content != nil {
		content.Release()
	}
	releaseDarwinObject(pipeline)
	releaseDarwinObject(sampler)
	if device.GetID() != 0 {
		device.BaseObject().Release()
	}
	return stopError
}

func (a *darwinAdapter) rebuildUnits() error {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.content == nil || !a.hasRegion {
		return nil
	}

	displays := make(map[string]screencapturekit.SCDisplay)
	for _, display := range a.content.Displays() {
		displays[fmt.Sprint(display.DisplayID())] = display
	}
	wanted := make(map[string]struct{}, len(a.region.Regions))
	for _, region := range a.region.Regions {
		display, ok := displays[region.DisplayID]
		if !ok {
			continue
		}
		wanted[region.DisplayID] = struct{}{}
		unit := a.units[region.DisplayID]
		if unit == nil {
			var err error
			unit, err = newDarwinCaptureUnit(display, a.device, a.pipeline, a.sampler)
			if err != nil {
				return err
			}
			a.units[region.DisplayID] = unit
		}
		unit.configure(region, a.region.LogicalBounds, a.uniforms)
	}
	for displayID, unit := range a.units {
		if _, ok := wanted[displayID]; ok {
			continue
		}
		unit.retire()
		delete(a.units, displayID)
	}
	return nil
}

func (a *darwinAdapter) excludedApplications() []screencapturekit.SCRunningApplication {
	if a.content == nil {
		return nil
	}
	pid := int32(os.Getpid())
	excluded := make([]screencapturekit.SCRunningApplication, 0, 2)
	for _, application := range a.content.Applications() {
		if application.ProcessID() == pid || application.ProcessID() == a.electronPID {
			excluded = append(excluded, application)
		}
	}
	return excluded
}

func (a *darwinAdapter) setPermission(granted bool) {
	a.mu.Lock()
	a.status.PermissionGranted = &granted
	a.mu.Unlock()
}

func (a *darwinAdapter) waitForMainLoop() *Error {
	select {
	case <-a.mainReady:
		return nil
	case <-time.After(darwinOperationTimeout):
		return &Error{Code: "CAPTURE_INITIALIZATION_FAILED", Operation: "initialize", Retryable: true, Detail: "AppKit main loop did not start"}
	}
}

func RunMainLoop(done <-chan struct{}) {
	appkit.RunApp(func(app appkit.NSApplication, _ appkit.NSApplicationDelegateObject) {
		app.SetActivationPolicy(appkit.NSApplicationActivationPolicyAccessory)
		close(darwinApplicationReady)
		go func() {
			<-done
			dispatch.MainQueue().Async(func() {
				app.Stop(objectivec.Object{})
				event := appkit.GetNSEventClass().OtherEventWithTypeLocationModifierFlagsTimestampWindowNumberContextSubtypeData1Data2(
					appkit.NSEventTypeApplicationDefined,
					corefoundation.CGPoint{},
					0,
					0,
					0,
					nil,
					0,
					0,
					0,
				)
				app.PostEventAtStart(event, false)
			})
		}()
	})
}

func darwinCapabilities() api.Capabilities {
	return api.Capabilities{
		ProtocolVersion: api.ProtocolVersion,
		NativeVersion:   api.NativeVersion,
		OS:              runtime.GOOS,
		Architecture:    runtime.GOARCH,
		CaptureAPI:      "ScreenCaptureKit",
		GPUAPI:          "Metal",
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

func loadDarwinShaderSource() (string, error) {
	executable, executableError := os.Executable()
	candidates := []string{
		filepath.Join(filepath.Dir(executable), "shaders", "accessibility_lens.metal"),
		filepath.Join(filepath.Dir(executable), "..", "..", "shaders", "accessibility_lens.metal"),
		filepath.Join("native", "shaders", "accessibility_lens.metal"),
		filepath.Join("shaders", "accessibility_lens.metal"),
	}
	for _, candidate := range candidates {
		data, err := os.ReadFile(candidate)
		if err == nil && len(data) > 0 {
			return string(data), nil
		}
	}
	if executableError != nil {
		return "", fmt.Errorf("locate executable for Metal shader: %w", executableError)
	}
	return "", fmt.Errorf("Metal shader source was not found")
}

func copyDarwinUnits(source map[string]*darwinCaptureUnit) []*darwinCaptureUnit {
	units := make([]*darwinCaptureUnit, 0, len(source))
	for _, unit := range source {
		units = append(units, unit)
	}
	return units
}

func releaseDarwinObject(object objectivec.IObject) {
	if object != nil && object.GetID() != 0 {
		objectivec.ObjectFromID(object.GetID()).Release()
	}
}

func formatDarwinError(operation string, err error) string {
	if err == nil {
		return operation + " returned no content"
	}
	return operation + ": " + err.Error()
}
