//go:build windows

package platform

import (
	"fmt"
	"math"
	"os"
	"path/filepath"
	"sync"
	"syscall"
	"time"
	"unsafe"

	runtimewin32 "github.com/deploymenttheory/go-bindings-win32/bindings/runtime/win32"
	"github.com/deploymenttheory/go-bindings-win32/bindings/win32/foundation"
	graphicsdirect3d "github.com/deploymenttheory/go-bindings-win32/bindings/win32/graphics/direct3d"
	graphicsfxc "github.com/deploymenttheory/go-bindings-win32/bindings/win32/graphics/direct3d/fxc"
	graphicsdirect3d11 "github.com/deploymenttheory/go-bindings-win32/bindings/win32/graphics/direct3d11"
	graphicsdxgi "github.com/deploymenttheory/go-bindings-win32/bindings/win32/graphics/dxgi"
	graphicsdxgicommon "github.com/deploymenttheory/go-bindings-win32/bindings/win32/graphics/dxgi/common"
	graphicsgdi "github.com/deploymenttheory/go-bindings-win32/bindings/win32/graphics/gdi"
	systemcom "github.com/deploymenttheory/go-bindings-win32/bindings/win32/system/com"
	systemlibraryloader "github.com/deploymenttheory/go-bindings-win32/bindings/win32/system/libraryloader"
	systemwinrt "github.com/deploymenttheory/go-bindings-win32/bindings/win32/system/winrt"
	systemwinrtdirect3d11 "github.com/deploymenttheory/go-bindings-win32/bindings/win32/system/winrt/direct3d11"
	systemwinrtcapture "github.com/deploymenttheory/go-bindings-win32/bindings/win32/system/winrt/graphics/capture"
	uiwindows "github.com/deploymenttheory/go-bindings-win32/bindings/win32/ui/windowsandmessaging"
	runtimewinrt "github.com/deploymenttheory/go-bindings-winrt/bindings/runtime/winrt"
	winrtfoundation "github.com/deploymenttheory/go-bindings-winrt/bindings/winrt/foundation"
	winrtcapture "github.com/deploymenttheory/go-bindings-winrt/bindings/winrt/graphics/capture"
	winrtdirectx "github.com/deploymenttheory/go-bindings-winrt/bindings/winrt/graphics/directx"
	winrtdirect3d11 "github.com/deploymenttheory/go-bindings-winrt/bindings/winrt/graphics/directx/direct3d11"

	"github.com/kakehashi-inc/accessibility_lens/native/internal/api"
)

const (
	windowsPresentationClass   = "AccessibilityLensPresentation"
	windowsPresentationExStyle = uiwindows.WS_EX_TOPMOST |
		uiwindows.WS_EX_LAYERED |
		uiwindows.WS_EX_TRANSPARENT |
		uiwindows.WS_EX_NOACTIVATE |
		uiwindows.WS_EX_TOOLWINDOW
)

type windowsShaderUniforms struct {
	MatrixRows [12]float32

	ColorMode int32
	FieldMode int32

	Strength            float32
	BlurRadius          float32
	ContrastReduction   float32
	BrightnessReduction float32
	SaturationReduction float32
	Glare               float32
	Cataract            float32
	FieldSize           float32
	FieldOpacity        float32
	FieldFeather        float32
	FieldCenterX        float32
	FieldCenterY        float32
	SourceWidth         float32
	SourceHeight        float32
	GlobalOffsetX       float32
	GlobalOffsetY       float32
	GlobalScaleX        float32
	GlobalScaleY        float32
	GlobalAspect        float32

	Padding [3]float32

	SourceOffsetX float32
	SourceOffsetY float32
	SourceScaleX  float32
	SourceScaleY  float32
}

const windowsShaderUniformSize = int(unsafe.Sizeof(windowsShaderUniforms{}))

var (
	_ [windowsShaderUniformSize - 160]byte
	_ [160 - windowsShaderUniformSize]byte
)

type windowsMetrics struct {
	captureFPS      float64
	presentationFPS float64
	latencyMS       float64
	droppedFrames   uint64
}

type windowsCaptureUnit struct {
	mu sync.RWMutex

	device        *graphicsdirect3d11.ID3D11Device
	context       *graphicsdirect3d11.ID3D11DeviceContext
	contextMu     *sync.Mutex
	monitor       graphicsgdi.HMONITOR
	controlWindow foundation.HWND

	window     foundation.HWND
	windowRect foundation.RECT
	swapChain  *graphicsdxgi.IDXGISwapChain1

	vertexShader   *graphicsdirect3d11.ID3D11VertexShader
	pixelShader    *graphicsdirect3d11.ID3D11PixelShader
	constantBuffer *graphicsdirect3d11.ID3D11Buffer
	sampler        *graphicsdirect3d11.ID3D11SamplerState

	direct3DDevice *winrtdirect3d11.IDirect3DDevice
	item           *winrtcapture.IGraphicsCaptureItem
	framePool      *winrtcapture.IDirect3D11CaptureFramePool
	session        *winrtcapture.IGraphicsCaptureSession
	frameHandler   *winrtcapture.TypedEventHandlerOfDirect3D11CaptureFramePoolAndObject
	frameToken     systemwinrt.EventRegistrationToken
	hasFrameToken  bool
	running        bool
	closed         bool

	region       api.DisplayRegion
	globalBounds api.Bounds
	uniforms     windowsShaderUniforms

	metricsStart    time.Time
	captureFrames   uint64
	presentedFrames uint64
	droppedFrames   uint64
	latencyTotalMS  float64
}

var (
	windowsClassOnce     sync.Once
	windowsClassError    error
	windowsClassInstance foundation.HINSTANCE
	windowsWindowProc    = uiwindows.WNDPROC(syscall.NewCallback(windowsPresentationWindowProc))
)

func newWindowsCaptureUnit(
	device *graphicsdirect3d11.ID3D11Device,
	context *graphicsdirect3d11.ID3D11DeviceContext,
	contextMu *sync.Mutex,
	monitor graphicsgdi.HMONITOR,
	controlWindow foundation.HWND,
) *windowsCaptureUnit {
	return &windowsCaptureUnit{
		device: device, context: context, contextMu: contextMu, monitor: monitor, controlWindow: controlWindow,
		metricsStart: time.Now(),
	}
}

func windowsMonitorForRegion(bounds api.Bounds) graphicsgdi.HMONITOR {
	rect := foundation.RECT{
		Left:   int32(math.Floor(bounds.X)),
		Top:    int32(math.Floor(bounds.Y)),
		Right:  int32(math.Ceil(bounds.X + bounds.Width)),
		Bottom: int32(math.Ceil(bounds.Y + bounds.Height)),
	}
	return graphicsgdi.MonitorFromRect(&rect, graphicsgdi.MONITOR_DEFAULTTONEAREST)
}

func (u *windowsCaptureUnit) configure(region api.DisplayRegion, globalBounds api.Bounds, base api.SimulationUniforms) error {
	u.mu.Lock()
	defer u.mu.Unlock()
	if u.closed {
		return fmt.Errorf("capture unit is closed")
	}

	var monitorInfo graphicsgdi.MONITORINFO
	monitorInfo.CbSize = uint32(unsafe.Sizeof(monitorInfo))
	if !graphicsgdi.GetMonitorInfo(u.monitor, &monitorInfo) {
		return fmt.Errorf("read monitor bounds")
	}

	localX := int32(math.Round(region.PhysicalBounds.X))
	localY := int32(math.Round(region.PhysicalBounds.Y))
	width := maxInt32(1, int32(math.Round(region.PhysicalBounds.Width)))
	height := maxInt32(1, int32(math.Round(region.PhysicalBounds.Height)))
	u.windowRect = foundation.RECT{
		Left:   int32(math.Round(region.PhysicalScreenBounds.X)),
		Top:    int32(math.Round(region.PhysicalScreenBounds.Y)),
		Right:  int32(math.Round(region.PhysicalScreenBounds.X)) + width,
		Bottom: int32(math.Round(region.PhysicalScreenBounds.Y)) + height,
	}
	u.region = region
	u.globalBounds = globalBounds
	u.applyBaseUniforms(base)

	sourceWidth := maxFloat32(1, float32(monitorInfo.RcMonitor.Right-monitorInfo.RcMonitor.Left))
	sourceHeight := maxFloat32(1, float32(monitorInfo.RcMonitor.Bottom-monitorInfo.RcMonitor.Top))
	if u.item != nil {
		if size, err := u.item.Size(); err == nil {
			sourceWidth = maxFloat32(1, float32(size.Width))
			sourceHeight = maxFloat32(1, float32(size.Height))
		}
	}
	globalWidth := maxFloat64(1, globalBounds.Width)
	globalHeight := maxFloat64(1, globalBounds.Height)
	u.uniforms.SourceWidth = sourceWidth
	u.uniforms.SourceHeight = sourceHeight
	u.uniforms.SourceOffsetX = float32(localX) / sourceWidth
	u.uniforms.SourceOffsetY = float32(localY) / sourceHeight
	u.uniforms.SourceScaleX = float32(width) / sourceWidth
	u.uniforms.SourceScaleY = float32(height) / sourceHeight
	u.uniforms.GlobalOffsetX = float32((region.LogicalBounds.X - globalBounds.X) / globalWidth)
	u.uniforms.GlobalOffsetY = float32((region.LogicalBounds.Y - globalBounds.Y) / globalHeight)
	u.uniforms.GlobalScaleX = float32(region.LogicalBounds.Width / globalWidth)
	u.uniforms.GlobalScaleY = float32(region.LogicalBounds.Height / globalHeight)
	u.uniforms.GlobalAspect = float32(globalWidth / globalHeight)

	if u.window == 0 {
		if err := u.initializePipelineLocked(); err != nil {
			return err
		}
	} else {
		insertAfter := uiwindows.HWND_TOPMOST
		if uiwindows.IsWindow(u.controlWindow) {
			insertAfter = u.controlWindow
		}
		if err := uiwindows.SetWindowPos(
			u.window,
			insertAfter,
			u.windowRect.Left,
			u.windowRect.Top,
			width,
			height,
			uiwindows.SWP_NOACTIVATE|uiwindows.SWP_SHOWWINDOW,
		); err != nil {
			return fmt.Errorf("position native presentation window: %w", err)
		}
		u.contextMu.Lock()
		u.context.OMSetRenderTargets(nil, nil)
		err := u.swapChain.ResizeBuffers(0, uint32(width), uint32(height), graphicsdxgicommon.DXGI_FORMAT_UNKNOWN, 0)
		u.contextMu.Unlock()
		if err != nil {
			return fmt.Errorf("resize native presentation swap chain: %w", err)
		}
	}
	return nil
}

func (u *windowsCaptureUnit) initializePipelineLocked() error {
	if err := registerWindowsPresentationClass(); err != nil {
		return err
	}
	width := maxInt32(1, u.windowRect.Right-u.windowRect.Left)
	height := maxInt32(1, u.windowRect.Bottom-u.windowRect.Top)
	window, err := uiwindows.CreateWindowEx(
		windowsPresentationExStyle,
		windowsPresentationClass,
		"Accessibility Lens Native Surface",
		uiwindows.WS_POPUP,
		u.windowRect.Left,
		u.windowRect.Top,
		width,
		height,
		0,
		0,
		windowsClassInstance,
		nil,
	)
	if err != nil {
		return fmt.Errorf("create native presentation window: %w", err)
	}
	u.window = window
	if err := uiwindows.SetWindowDisplayAffinity(window, uiwindows.WDA_EXCLUDEFROMCAPTURE); err != nil {
		u.destroyWindowLocked()
		return fmt.Errorf("exclude native presentation window from capture: %w", err)
	}
	uiwindows.ShowWindow(window, uiwindows.SW_SHOWNOACTIVATE)
	insertAfter := uiwindows.HWND_TOPMOST
	if uiwindows.IsWindow(u.controlWindow) {
		insertAfter = u.controlWindow
	}
	if err := uiwindows.SetWindowPos(
		window,
		insertAfter,
		0,
		0,
		0,
		0,
		uiwindows.SWP_NOMOVE|uiwindows.SWP_NOSIZE|uiwindows.SWP_NOACTIVATE|uiwindows.SWP_SHOWWINDOW,
	); err != nil {
		u.destroyWindowLocked()
		return fmt.Errorf("order native presentation window: %w", err)
	}

	if err := u.createSwapChainLocked(uint32(width), uint32(height)); err != nil {
		u.releasePipelineLocked()
		return err
	}
	if err := u.createShadersLocked(); err != nil {
		u.releasePipelineLocked()
		return err
	}
	return nil
}

func (u *windowsCaptureUnit) createSwapChainLocked(width, height uint32) error {
	dxgiDevice, err := runtimewinrt.QueryInterface[graphicsdxgi.IDXGIDevice](unsafe.Pointer(u.device), &graphicsdxgi.IID_IDXGIDevice)
	if err != nil {
		return fmt.Errorf("query IDXGIDevice: %w", err)
	}
	defer dxgiDevice.Release()
	var adapter *graphicsdxgi.IDXGIAdapter
	if err := dxgiDevice.GetAdapter(&adapter); err != nil {
		return fmt.Errorf("get DXGI adapter: %w", err)
	}
	defer adapter.Release()
	var factoryUnknown *runtimewin32.IUnknown
	if err := adapter.GetParent(&graphicsdxgi.IID_IDXGIFactory2, &factoryUnknown); err != nil {
		return fmt.Errorf("get DXGI factory: %w", err)
	}
	factory := (*graphicsdxgi.IDXGIFactory2)(unsafe.Pointer(factoryUnknown))
	defer factory.Release()
	description := graphicsdxgi.DXGI_SWAP_CHAIN_DESC1{
		Width:       width,
		Height:      height,
		Format:      graphicsdxgicommon.DXGI_FORMAT_B8G8R8A8_UNORM,
		SampleDesc:  graphicsdxgicommon.DXGI_SAMPLE_DESC{Count: 1},
		BufferUsage: graphicsdxgi.DXGI_USAGE_RENDER_TARGET_OUTPUT,
		BufferCount: 2,
		SwapEffect:  graphicsdxgi.DXGI_SWAP_EFFECT_FLIP_SEQUENTIAL,
	}
	if err := factory.CreateSwapChainForHwnd(
		(*systemcom.IUnknown)(unsafe.Pointer(u.device)),
		u.window,
		&description,
		nil,
		nil,
		&u.swapChain,
	); err != nil {
		return fmt.Errorf("create DXGI swap chain: %w", err)
	}
	return nil
}

func (u *windowsCaptureUnit) createShadersLocked() error {
	shaderPath, err := windowsShaderPath()
	if err != nil {
		return err
	}
	vertexEntry, _ := syscall.BytePtrFromString("vertexMain")
	vertexTarget, _ := syscall.BytePtrFromString("vs_5_0")
	pixelEntry, _ := syscall.BytePtrFromString("fragmentMain")
	pixelTarget, _ := syscall.BytePtrFromString("ps_5_0")
	var vertexBlob *graphicsdirect3d.ID3DBlob
	var pixelBlob *graphicsdirect3d.ID3DBlob
	var errorBlob *graphicsdirect3d.ID3DBlob
	if err := graphicsfxc.D3DCompileFromFile(
		shaderPath, nil, nil, vertexEntry, vertexTarget, graphicsfxc.D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &vertexBlob, &errorBlob,
	); err != nil {
		return fmt.Errorf("compile HLSL vertex shader: %w%s", err, windowsShaderError(errorBlob))
	}
	defer vertexBlob.Release()
	if errorBlob != nil {
		errorBlob.Release()
		errorBlob = nil
	}
	if err := graphicsfxc.D3DCompileFromFile(
		shaderPath, nil, nil, pixelEntry, pixelTarget, graphicsfxc.D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &pixelBlob, &errorBlob,
	); err != nil {
		return fmt.Errorf("compile HLSL pixel shader: %w%s", err, windowsShaderError(errorBlob))
	}
	defer pixelBlob.Release()
	if errorBlob != nil {
		errorBlob.Release()
	}
	if err := u.device.CreateVertexShader(vertexBlob.GetBufferPointer(), vertexBlob.GetBufferSize(), nil, &u.vertexShader); err != nil {
		return fmt.Errorf("create D3D11 vertex shader: %w", err)
	}
	if err := u.device.CreatePixelShader(pixelBlob.GetBufferPointer(), pixelBlob.GetBufferSize(), nil, &u.pixelShader); err != nil {
		return fmt.Errorf("create D3D11 pixel shader: %w", err)
	}
	constantDescription := graphicsdirect3d11.D3D11_BUFFER_DESC{
		ByteWidth:      uint32(unsafe.Sizeof(windowsShaderUniforms{})),
		Usage:          graphicsdirect3d11.D3D11_USAGE_DYNAMIC,
		BindFlags:      uint32(graphicsdirect3d11.D3D11_BIND_CONSTANT_BUFFER),
		CPUAccessFlags: uint32(graphicsdirect3d11.D3D11_CPU_ACCESS_WRITE),
	}
	if err := u.device.CreateBuffer(&constantDescription, nil, &u.constantBuffer); err != nil {
		return fmt.Errorf("create D3D11 constant buffer: %w", err)
	}
	samplerDescription := graphicsdirect3d11.D3D11_SAMPLER_DESC{
		Filter:   graphicsdirect3d11.D3D11_FILTER_MIN_MAG_MIP_LINEAR,
		AddressU: graphicsdirect3d11.D3D11_TEXTURE_ADDRESS_CLAMP,
		AddressV: graphicsdirect3d11.D3D11_TEXTURE_ADDRESS_CLAMP,
		AddressW: graphicsdirect3d11.D3D11_TEXTURE_ADDRESS_CLAMP,
		MaxLOD:   graphicsdirect3d11.D3D11_FLOAT32_MAX,
	}
	if err := u.device.CreateSamplerState(&samplerDescription, &u.sampler); err != nil {
		return fmt.Errorf("create D3D11 sampler: %w", err)
	}
	return nil
}

func (u *windowsCaptureUnit) start() error {
	u.mu.Lock()
	defer u.mu.Unlock()
	if u.closed {
		return fmt.Errorf("capture unit is closed")
	}
	if u.running {
		return nil
	}
	if u.window == 0 {
		if err := u.initializePipelineLocked(); err != nil {
			return err
		}
	}
	item, err := createWindowsCaptureItem(u.monitor)
	if err != nil {
		return err
	}
	direct3DDevice, err := createWindowsDirect3DDevice(u.device)
	if err != nil {
		item.Release()
		return err
	}
	size, err := item.Size()
	if err != nil {
		_ = closeWindowsWinRT(direct3DDevice)
		item.Release()
		return fmt.Errorf("read capture item size: %w", err)
	}
	factory, err := winrtcapture.Direct3D11CaptureFramePoolStatics2()
	if err != nil {
		_ = closeWindowsWinRT(direct3DDevice)
		item.Release()
		return fmt.Errorf("get free-threaded capture frame pool factory: %w", err)
	}
	framePool, err := factory.CreateFreeThreaded(
		direct3DDevice,
		winrtdirectx.DirectXPixelFormatB8G8R8A8UIntNormalized,
		3,
		size,
	)
	factory.Release()
	if err != nil {
		_ = closeWindowsWinRT(direct3DDevice)
		item.Release()
		return fmt.Errorf("create free-threaded capture frame pool: %w", err)
	}
	session, err := framePool.CreateCaptureSession(item)
	if err != nil {
		closeWindowsWinRT(framePool)
		_ = closeWindowsWinRT(direct3DDevice)
		item.Release()
		return fmt.Errorf("create graphics capture session: %w", err)
	}
	if session2, queryErr := runtimewinrt.QueryInterface[winrtcapture.IGraphicsCaptureSession2](
		unsafe.Pointer(session), &winrtcapture.IID_IGraphicsCaptureSession2,
	); queryErr == nil {
		_ = session2.SetIsCursorCaptureEnabled(false)
		session2.Release()
	}
	handler, err := winrtcapture.NewTypedEventHandlerOfDirect3D11CaptureFramePoolAndObject(
		func(sender *winrtcapture.IDirect3D11CaptureFramePool, _ *systemwinrt.IInspectable) {
			u.renderFrame(sender)
		},
	)
	if err != nil {
		closeWindowsWinRT(session)
		closeWindowsWinRT(framePool)
		_ = closeWindowsWinRT(direct3DDevice)
		item.Release()
		return fmt.Errorf("create capture frame callback: %w", err)
	}
	token, err := framePool.AddFrameArrived(handler)
	if err != nil {
		handler.Close()
		closeWindowsWinRT(session)
		closeWindowsWinRT(framePool)
		_ = closeWindowsWinRT(direct3DDevice)
		item.Release()
		return fmt.Errorf("register capture frame callback: %w", err)
	}
	if err := session.StartCapture(); err != nil {
		_ = framePool.RemoveFrameArrived(token)
		handler.Close()
		closeWindowsWinRT(session)
		closeWindowsWinRT(framePool)
		_ = closeWindowsWinRT(direct3DDevice)
		item.Release()
		return fmt.Errorf("start Windows Graphics Capture: %w", err)
	}

	u.item = item
	u.direct3DDevice = direct3DDevice
	u.framePool = framePool
	u.session = session
	u.frameHandler = handler
	u.frameToken = token
	u.hasFrameToken = true
	u.running = true
	u.metricsStart = time.Now()
	u.captureFrames = 0
	u.presentedFrames = 0
	u.droppedFrames = 0
	u.latencyTotalMS = 0
	uiwindows.ShowWindow(u.window, uiwindows.SW_SHOWNOACTIVATE)
	return nil
}

func (u *windowsCaptureUnit) stop() error {
	u.mu.Lock()
	if !u.running && u.framePool == nil {
		if u.window != 0 {
			uiwindows.ShowWindow(u.window, uiwindows.SW_HIDE)
		}
		u.mu.Unlock()
		return nil
	}
	u.running = false
	framePool := u.framePool
	session := u.session
	item := u.item
	direct3DDevice := u.direct3DDevice
	handler := u.frameHandler
	token := u.frameToken
	hasToken := u.hasFrameToken
	u.framePool = nil
	u.session = nil
	u.item = nil
	u.direct3DDevice = nil
	u.frameHandler = nil
	u.hasFrameToken = false
	if u.window != 0 {
		uiwindows.ShowWindow(u.window, uiwindows.SW_HIDE)
	}
	u.mu.Unlock()

	var stopError error
	if framePool != nil && hasToken {
		if err := framePool.RemoveFrameArrived(token); err != nil {
			stopError = fmt.Errorf("remove capture frame callback: %w", err)
		}
	}
	if session != nil {
		if err := closeWindowsWinRT(session); err != nil && stopError == nil {
			stopError = fmt.Errorf("close graphics capture session: %w", err)
		}
	}
	if framePool != nil {
		if err := closeWindowsWinRT(framePool); err != nil && stopError == nil {
			stopError = fmt.Errorf("close capture frame pool: %w", err)
		}
	}
	if handler != nil {
		handler.Close()
	}
	if direct3DDevice != nil {
		_ = closeWindowsWinRT(direct3DDevice)
	}
	if item != nil {
		item.Release()
	}
	return stopError
}

func (u *windowsCaptureUnit) close() error {
	stopError := u.stop()
	u.mu.Lock()
	if !u.closed {
		u.closed = true
		u.releasePipelineLocked()
	}
	u.mu.Unlock()
	return stopError
}

func (u *windowsCaptureUnit) setBaseUniforms(base api.SimulationUniforms) {
	u.mu.Lock()
	u.applyBaseUniforms(base)
	u.mu.Unlock()
}

func (u *windowsCaptureUnit) applyBaseUniforms(base api.SimulationUniforms) {
	u.uniforms.MatrixRows = base.MatrixRows
	u.uniforms.ColorMode = base.ColorMode
	u.uniforms.FieldMode = base.FieldMode
	u.uniforms.Strength = base.Strength
	u.uniforms.BlurRadius = base.BlurRadius
	u.uniforms.ContrastReduction = base.ContrastReduction
	u.uniforms.BrightnessReduction = base.BrightnessReduction
	u.uniforms.SaturationReduction = base.SaturationReduction
	u.uniforms.Glare = base.Glare
	u.uniforms.Cataract = base.Cataract
	u.uniforms.FieldSize = base.FieldSize
	u.uniforms.FieldOpacity = base.FieldOpacity
	u.uniforms.FieldFeather = base.FieldFeather
	u.uniforms.FieldCenterX = base.FieldCenterX
	u.uniforms.FieldCenterY = base.FieldCenterY
}

func (u *windowsCaptureUnit) renderFrame(sender *winrtcapture.IDirect3D11CaptureFramePool) {
	u.mu.Lock()
	defer u.mu.Unlock()
	if !u.running || u.closed || u.window == 0 || u.swapChain == nil {
		return
	}
	frame, err := sender.TryGetNextFrame()
	if err != nil || frame == nil {
		u.droppedFrames++
		return
	}
	defer closeWindowsWinRT(frame)
	arrival := time.Now()
	u.captureFrames++

	surface, err := frame.Surface()
	if err != nil || surface == nil {
		u.droppedFrames++
		return
	}
	defer surface.Release()
	access, err := runtimewinrt.QueryInterface[systemwinrtdirect3d11.IDirect3DDxgiInterfaceAccess](
		unsafe.Pointer(surface), &systemwinrtdirect3d11.IID_IDirect3DDxgiInterfaceAccess,
	)
	if err != nil {
		u.droppedFrames++
		return
	}
	defer access.Release()
	var sourceUnknown *runtimewin32.IUnknown
	if err := access.GetInterface(&graphicsdirect3d11.IID_ID3D11Texture2D, &sourceUnknown); err != nil {
		u.droppedFrames++
		return
	}
	sourceTexture := (*graphicsdirect3d11.ID3D11Texture2D)(unsafe.Pointer(sourceUnknown))
	defer sourceTexture.Release()
	var sourceView *graphicsdirect3d11.ID3D11ShaderResourceView
	if err := u.device.CreateShaderResourceView((*graphicsdirect3d11.ID3D11Resource)(unsafe.Pointer(sourceTexture)), nil, &sourceView); err != nil {
		u.droppedFrames++
		return
	}
	defer sourceView.Release()

	var targetUnknown *runtimewin32.IUnknown
	if err := u.swapChain.GetBuffer(0, &graphicsdirect3d11.IID_ID3D11Texture2D, &targetUnknown); err != nil {
		u.droppedFrames++
		return
	}
	targetTexture := (*graphicsdirect3d11.ID3D11Texture2D)(unsafe.Pointer(targetUnknown))
	defer targetTexture.Release()
	var targetView *graphicsdirect3d11.ID3D11RenderTargetView
	if err := u.device.CreateRenderTargetView((*graphicsdirect3d11.ID3D11Resource)(unsafe.Pointer(targetTexture)), nil, &targetView); err != nil {
		u.droppedFrames++
		return
	}
	defer targetView.Release()

	u.contextMu.Lock()
	defer u.contextMu.Unlock()
	var mapped graphicsdirect3d11.D3D11_MAPPED_SUBRESOURCE
	constantResource := (*graphicsdirect3d11.ID3D11Resource)(unsafe.Pointer(u.constantBuffer))
	if err := u.context.Map(constantResource, 0, graphicsdirect3d11.D3D11_MAP_WRITE_DISCARD, 0, &mapped); err != nil {
		u.droppedFrames++
		return
	}
	copy(
		unsafe.Slice((*byte)(mapped.PData), int(unsafe.Sizeof(u.uniforms))),
		unsafe.Slice((*byte)(unsafe.Pointer(&u.uniforms)), int(unsafe.Sizeof(u.uniforms))),
	)
	u.context.Unmap(constantResource, 0)
	width := float32(maxInt32(1, u.windowRect.Right-u.windowRect.Left))
	height := float32(maxInt32(1, u.windowRect.Bottom-u.windowRect.Top))
	u.context.OMSetRenderTargets([]*graphicsdirect3d11.ID3D11RenderTargetView{targetView}, nil)
	u.context.RSSetViewports([]graphicsdirect3d11.D3D11_VIEWPORT{{Width: width, Height: height, MaxDepth: 1}})
	u.context.IASetPrimitiveTopology(graphicsdirect3d.D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST)
	u.context.VSSetShader(u.vertexShader, nil)
	u.context.PSSetShader(u.pixelShader, nil)
	u.context.PSSetShaderResources(0, []*graphicsdirect3d11.ID3D11ShaderResourceView{sourceView})
	u.context.PSSetSamplers(0, []*graphicsdirect3d11.ID3D11SamplerState{u.sampler})
	u.context.PSSetConstantBuffers(0, []*graphicsdirect3d11.ID3D11Buffer{u.constantBuffer})
	u.context.Draw(3, 0)
	u.context.PSSetShaderResources(0, []*graphicsdirect3d11.ID3D11ShaderResourceView{nil})
	if err := u.swapChain.Present(0, graphicsdxgi.DXGI_PRESENT_DO_NOT_WAIT); err != nil {
		u.droppedFrames++
		return
	}
	u.presentedFrames++
	u.latencyTotalMS += float64(time.Since(arrival)) / float64(time.Millisecond)
}

func (u *windowsCaptureUnit) metricsSnapshot() windowsMetrics {
	u.mu.RLock()
	defer u.mu.RUnlock()
	elapsed := math.Max(time.Since(u.metricsStart).Seconds(), 0.001)
	latency := 0.0
	if u.presentedFrames > 0 {
		latency = u.latencyTotalMS / float64(u.presentedFrames)
	}
	return windowsMetrics{
		captureFPS:      float64(u.captureFrames) / elapsed,
		presentationFPS: float64(u.presentedFrames) / elapsed,
		latencyMS:       latency,
		droppedFrames:   u.droppedFrames,
	}
}

func (u *windowsCaptureUnit) releasePipelineLocked() {
	if u.sampler != nil {
		u.sampler.Release()
		u.sampler = nil
	}
	if u.constantBuffer != nil {
		u.constantBuffer.Release()
		u.constantBuffer = nil
	}
	if u.pixelShader != nil {
		u.pixelShader.Release()
		u.pixelShader = nil
	}
	if u.vertexShader != nil {
		u.vertexShader.Release()
		u.vertexShader = nil
	}
	if u.swapChain != nil {
		u.swapChain.Release()
		u.swapChain = nil
	}
	u.destroyWindowLocked()
}

func (u *windowsCaptureUnit) destroyWindowLocked() {
	if u.window != 0 {
		_ = uiwindows.DestroyWindow(u.window)
		u.window = 0
	}
}

func createWindowsCaptureItem(monitor graphicsgdi.HMONITOR) (*winrtcapture.IGraphicsCaptureItem, error) {
	factoryUnknown, err := runtimewinrt.GetActivationFactory(
		"Windows.Graphics.Capture.GraphicsCaptureItem",
		&systemwinrtcapture.IID_IGraphicsCaptureItemInterop,
	)
	if err != nil {
		return nil, fmt.Errorf("get graphics capture item factory: %w", err)
	}
	interop := (*systemwinrtcapture.IGraphicsCaptureItemInterop)(unsafe.Pointer(factoryUnknown))
	defer interop.Release()
	var itemUnknown *runtimewin32.IUnknown
	if err := interop.CreateForMonitor(monitor, &winrtcapture.IID_IGraphicsCaptureItem, &itemUnknown); err != nil {
		return nil, fmt.Errorf("create graphics capture item for monitor: %w", err)
	}
	return (*winrtcapture.IGraphicsCaptureItem)(unsafe.Pointer(itemUnknown)), nil
}

func createWindowsDirect3DDevice(device *graphicsdirect3d11.ID3D11Device) (*winrtdirect3d11.IDirect3DDevice, error) {
	dxgiDevice, err := runtimewinrt.QueryInterface[graphicsdxgi.IDXGIDevice](unsafe.Pointer(device), &graphicsdxgi.IID_IDXGIDevice)
	if err != nil {
		return nil, fmt.Errorf("query capture IDXGIDevice: %w", err)
	}
	defer dxgiDevice.Release()
	var inspectable *systemwinrt.IInspectable
	if err := systemwinrtdirect3d11.CreateDirect3D11DeviceFromDXGIDevice(dxgiDevice, &inspectable); err != nil {
		return nil, fmt.Errorf("create WinRT Direct3D device: %w", err)
	}
	defer inspectable.Release()
	direct3DDevice, err := runtimewinrt.QueryInterface[winrtdirect3d11.IDirect3DDevice](
		unsafe.Pointer(inspectable), &winrtdirect3d11.IID_IDirect3DDevice,
	)
	if err != nil {
		return nil, fmt.Errorf("query WinRT Direct3D device interface: %w", err)
	}
	return direct3DDevice, nil
}

func closeWindowsWinRT[T any](object *T) error {
	if object == nil {
		return nil
	}
	pointer := unsafe.Pointer(object)
	closable, err := runtimewinrt.QueryInterface[winrtfoundation.IClosable](pointer, &winrtfoundation.IID_IClosable)
	if err == nil {
		err = closable.Close()
		closable.Release()
	}
	(*runtimewin32.IUnknown)(pointer).Release()
	return err
}

func registerWindowsPresentationClass() error {
	windowsClassOnce.Do(func() {
		executable, err := os.Executable()
		if err != nil {
			windowsClassError = fmt.Errorf("resolve executable for window class: %w", err)
			return
		}
		module, err := systemlibraryloader.GetModuleHandle(filepath.Base(executable))
		if err != nil {
			windowsClassError = fmt.Errorf("resolve executable module handle: %w", err)
			return
		}
		windowsClassInstance = foundation.HINSTANCE(module)
		class := uiwindows.WNDCLASSW{
			LpfnWndProc:   windowsWindowProc,
			HInstance:     windowsClassInstance,
			LpszClassName: runtimewin32.UTF16Ptr(windowsPresentationClass),
		}
		if _, err := uiwindows.RegisterClass(&class); err != nil {
			windowsClassError = fmt.Errorf("register native presentation window class: %w", err)
		}
	})
	return windowsClassError
}

func windowsPresentationWindowProc(
	window foundation.HWND,
	message uint32,
	wParam foundation.WPARAM,
	lParam foundation.LPARAM,
) foundation.LRESULT {
	return uiwindows.DefWindowProc(window, message, wParam, lParam)
}

func windowsShaderPath() (string, error) {
	executable, err := os.Executable()
	if err != nil {
		return "", fmt.Errorf("resolve executable for HLSL: %w", err)
	}
	candidates := []string{
		filepath.Join(filepath.Dir(executable), "shaders", "accessibility_lens.hlsl"),
		filepath.Join(filepath.Dir(executable), "..", "..", "shaders", "accessibility_lens.hlsl"),
		filepath.Join("native", "shaders", "accessibility_lens.hlsl"),
		filepath.Join("shaders", "accessibility_lens.hlsl"),
	}
	for _, candidate := range candidates {
		if info, statErr := os.Stat(candidate); statErr == nil && !info.IsDir() {
			return candidate, nil
		}
	}
	return "", fmt.Errorf("accessibility_lens.hlsl was not found")
}

func windowsShaderError(blob *graphicsdirect3d.ID3DBlob) string {
	if blob == nil || blob.GetBufferPointer() == nil || blob.GetBufferSize() == 0 {
		return ""
	}
	defer blob.Release()
	message := string(unsafe.Slice((*byte)(blob.GetBufferPointer()), int(blob.GetBufferSize())))
	return ": " + message
}

func maxInt32(left, right int32) int32 {
	if left > right {
		return left
	}
	return right
}

func maxFloat32(left, right float32) float32 {
	if left > right {
		return left
	}
	return right
}

func maxFloat64(left, right float64) float64 {
	if left > right {
		return left
	}
	return right
}
