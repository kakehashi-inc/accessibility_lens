//go:build darwin

package platform

import (
	"context"
	"fmt"
	"sync"
	"time"
	"unsafe"

	"github.com/kakehashi-inc/accessibility_lens/native/internal/api"
	"github.com/tmc/apple/appkit"
	"github.com/tmc/apple/corefoundation"
	"github.com/tmc/apple/coremedia"
	"github.com/tmc/apple/corevideo"
	"github.com/tmc/apple/dispatch"
	"github.com/tmc/apple/metal"
	"github.com/tmc/apple/objc"
	"github.com/tmc/apple/quartzcore"
	"github.com/tmc/apple/screencapturekit"
)

type darwinMetalUniforms struct {
	MatrixRow0 [4]float32
	MatrixRow1 [4]float32
	MatrixRow2 [4]float32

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

	Alignment [3]float32
	Padding   [4]float32

	SourceOffsetX float32
	SourceOffsetY float32
	SourceScaleX  float32
	SourceScaleY  float32
}

type darwinMetrics struct {
	captureFPS      float64
	presentationFPS float64
	latencyMS       float64
	droppedFrames   uint64
}

type darwinCaptureUnit struct {
	mu sync.RWMutex

	display      screencapturekit.SCDisplay
	device       metal.MTLDeviceObject
	pipeline     metal.MTLRenderPipelineState
	sampler      metal.MTLSamplerState
	commandQueue metal.MTLCommandQueue
	textureCache corevideo.CVMetalTextureCacheRef

	window appkit.NSWindow
	layer  quartzcore.CAMetalLayer

	region        api.DisplayRegion
	globalBounds  api.Bounds
	metalUniforms darwinMetalUniforms

	stream       screencapturekit.SCStream
	streamOutput screencapturekit.SCStreamOutputObject
	captureQueue dispatch.Queue
	running      bool
	retired      bool

	metricsStart    time.Time
	captureFrames   uint64
	presentedFrames uint64
	droppedFrames   uint64
	latencyTotalMS  float64
}

func newDarwinCaptureUnit(
	display screencapturekit.SCDisplay,
	device metal.MTLDeviceObject,
	pipeline metal.MTLRenderPipelineState,
	sampler metal.MTLSamplerState,
) (*darwinCaptureUnit, error) {
	commandQueue := device.NewCommandQueue()
	if commandQueue.GetID() == 0 {
		return nil, fmt.Errorf("create Metal command queue")
	}

	var textureCache corevideo.CVMetalTextureCacheRef
	if result := corevideo.CVMetalTextureCacheCreate(0, 0, device, 0, &textureCache); result != 0 || textureCache == 0 {
		releaseDarwinObject(commandQueue)
		return nil, fmt.Errorf("create CVMetalTextureCache: %d", result)
	}

	display.Retain()
	unit := &darwinCaptureUnit{
		display:      display,
		device:       device,
		pipeline:     pipeline,
		sampler:      sampler,
		commandQueue: commandQueue,
		textureCache: textureCache,
	}
	return unit, nil
}

func (u *darwinCaptureUnit) configure(region api.DisplayRegion, globalBounds api.Bounds, base api.SimulationUniforms) {
	u.mu.Lock()
	u.region = region
	u.globalBounds = globalBounds
	u.applyUniforms(base)
	frame := darwinWindowRect(region.LogicalBounds)
	if u.window.GetID() == 0 {
		u.window = appkit.NewWindowWithContentRectStyleMaskBackingDefer(
			frame,
			appkit.NSWindowStyleMaskBorderless,
			appkit.NSBackingStoreBuffered,
			false,
		)
		u.window.SetOpaque(true)
		u.window.SetBackgroundColor(appkit.GetNSColorClass().BlackColor())
		u.window.SetHasShadow(false)
		u.window.SetIgnoresMouseEvents(true)
		// NSFloatingWindowLevel is 3. One level lower keeps Electron's handles above this surface.
		u.window.SetLevel(2)
		u.window.SetSharingType(appkit.NSWindowSharingNone)
		u.window.SetCollectionBehavior(
			appkit.NSWindowCollectionBehaviorCanJoinAllSpaces |
				appkit.NSWindowCollectionBehaviorFullScreenAuxiliary,
		)
		u.layer = quartzcore.NewCAMetalLayer()
		u.layer.SetDevice(u.device)
		u.layer.SetPixelFormat(metal.MTLPixelFormatBGRA8Unorm)
		u.layer.SetFramebufferOnly(true)
		u.layer.SetAllowsNextDrawableTimeout(true)
		contentView := u.window.ContentView()
		contentView.SetWantsLayer(true)
		contentView.SetLayer(u.layer.CALayer)
	} else {
		u.window.SetFrameDisplay(frame, false)
	}
	physicalWidth := maxFloat64(1, region.PhysicalBounds.Width)
	physicalHeight := maxFloat64(1, region.PhysicalBounds.Height)
	u.layer.SetDrawableSize(corefoundation.CGSize{Width: physicalWidth, Height: physicalHeight})
	u.window.OrderFrontRegardless()
	stream := u.stream
	u.mu.Unlock()

	if stream.GetID() != 0 {
		configuration := u.streamConfiguration()
		stream.UpdateConfigurationCompletionHandler(configuration, func(error) {})
		configuration.Release()
	}
}

func (u *darwinCaptureUnit) start(excluded []screencapturekit.SCRunningApplication) error {
	u.mu.Lock()
	if u.running {
		u.mu.Unlock()
		return nil
	}
	u.captureFrames = 0
	u.presentedFrames = 0
	u.droppedFrames = 0
	u.latencyTotalMS = 0
	u.metricsStart = time.Now()
	u.retired = false
	display := u.display
	u.mu.Unlock()

	filter := screencapturekit.NewContentFilterWithDisplayExcludingApplicationsExceptingWindows(
		display,
		excluded,
		nil,
	)
	defer filter.Release()
	configuration := u.streamConfiguration()
	defer configuration.Release()
	output := screencapturekit.NewSCStreamOutput(screencapturekit.SCStreamOutputConfig{
		StreamDidOutputSampleBufferOfType: func(_ screencapturekit.SCStream, sampleBuffer coremedia.CMSampleBufferRef, outputType screencapturekit.SCStreamOutputType) {
			objc.AutoreleasePool(func() {
				u.render(sampleBuffer, outputType)
			})
		},
	})
	stream := screencapturekit.NewStreamWithFilterConfigurationDelegate(filter, configuration, nil)
	if stream.GetID() == 0 {
		output.Release()
		return fmt.Errorf("create ScreenCaptureKit stream")
	}
	captureQueue := dispatch.QueueCreate("com.accessibility-lens.capture")
	if _, err := stream.AddStreamOutputTypeSampleHandlerQueueError(output, screencapturekit.SCStreamOutputTypeScreen, captureQueue); err != nil {
		stream.Release()
		output.Release()
		return fmt.Errorf("add ScreenCaptureKit stream output: %w", err)
	}

	u.mu.Lock()
	u.stream = stream
	u.streamOutput = output
	u.captureQueue = captureQueue
	u.mu.Unlock()

	ctx, cancel := context.WithTimeout(context.Background(), darwinOperationTimeout)
	defer cancel()
	if err := stream.StartCapture(ctx); err != nil {
		u.releaseStream(stream, output)
		return fmt.Errorf("start ScreenCaptureKit stream: %w", err)
	}
	u.mu.Lock()
	u.running = true
	u.mu.Unlock()
	return nil
}

func (u *darwinCaptureUnit) stopCapture() error {
	u.mu.RLock()
	stream := u.stream
	output := u.streamOutput
	running := u.running
	u.mu.RUnlock()
	if !running || stream.GetID() == 0 {
		return nil
	}
	done := make(chan error, 1)
	stream.StopCaptureWithCompletionHandler(func(err error) {
		u.releaseStream(stream, output)
		done <- err
	})
	select {
	case err := <-done:
		return err
	case <-time.After(darwinOperationTimeout):
		return context.DeadlineExceeded
	}
}

func (u *darwinCaptureUnit) stopCaptureAsync() {
	u.mu.RLock()
	stream := u.stream
	output := u.streamOutput
	running := u.running
	u.mu.RUnlock()
	if !running || stream.GetID() == 0 {
		return
	}
	stream.StopCaptureWithCompletionHandler(func(error) {
		u.releaseStream(stream, output)
	})
}

func (u *darwinCaptureUnit) releaseStream(stream screencapturekit.SCStream, output screencapturekit.SCStreamOutputObject) {
	u.mu.Lock()
	if u.stream.GetID() != stream.GetID() {
		u.mu.Unlock()
		return
	}
	u.stream = screencapturekit.SCStream{}
	u.streamOutput = screencapturekit.SCStreamOutputObject{}
	u.captureQueue = dispatch.Queue{}
	u.running = false
	retired := u.retired
	u.mu.Unlock()
	stream.RemoveStreamOutputTypeError(output, screencapturekit.SCStreamOutputTypeScreen)
	stream.Release()
	output.Release()
	if retired {
		dispatch.MainQueue().Async(func() {
			u.close()
		})
	}
}

func (u *darwinCaptureUnit) retire() {
	u.mu.Lock()
	u.retired = true
	running := u.running
	u.mu.Unlock()
	u.hide()
	if running {
		u.stopCaptureAsync()
		return
	}
	u.close()
}

func (u *darwinCaptureUnit) hide() {
	u.mu.RLock()
	window := u.window
	u.mu.RUnlock()
	if window.GetID() != 0 {
		window.OrderOut(nil)
	}
}

func (u *darwinCaptureUnit) close() {
	u.mu.Lock()
	if u.running {
		u.retired = true
		u.mu.Unlock()
		return
	}
	window := u.window
	layer := u.layer
	textureCache := u.textureCache
	commandQueue := u.commandQueue
	display := u.display
	u.window = appkit.NSWindow{}
	u.layer = quartzcore.CAMetalLayer{}
	u.textureCache = 0
	u.commandQueue = nil
	u.display = screencapturekit.SCDisplay{}
	u.mu.Unlock()

	if window.GetID() != 0 {
		window.OrderOut(nil)
		window.Close()
		window.Release()
	}
	if layer.GetID() != 0 {
		layer.Release()
	}
	if textureCache != 0 {
		corefoundation.CFRelease(darwinCFType(uintptr(textureCache)))
	}
	releaseDarwinObject(commandQueue)
	if display.GetID() != 0 {
		display.Release()
	}
}

func (u *darwinCaptureUnit) streamConfiguration() screencapturekit.SCStreamConfiguration {
	u.mu.RLock()
	region := u.region
	displayFrame := u.display.Frame()
	u.mu.RUnlock()
	physicalWidth := uintptr(maxFloat64(1, region.PhysicalBounds.Width))
	physicalHeight := uintptr(maxFloat64(1, region.PhysicalBounds.Height))
	configuration := screencapturekit.NewSCStreamConfiguration()
	configuration.SetWidth(physicalWidth)
	configuration.SetHeight(physicalHeight)
	configuration.SetPixelFormat(uint32(corevideo.KCVPixelFormatType_32BGRA))
	configuration.SetQueueDepth(3)
	configuration.SetMinimumFrameInterval(coremedia.CMTimeMake(1, 60))
	configuration.SetShowsCursor(false)
	configuration.SetSourceRect(corefoundation.CGRect{
		Origin: corefoundation.CGPoint{
			X: region.LogicalBounds.X - displayFrame.Origin.X,
			Y: region.LogicalBounds.Y - displayFrame.Origin.Y,
		},
		Size: corefoundation.CGSize{
			Width:  region.LogicalBounds.Width,
			Height: region.LogicalBounds.Height,
		},
	})
	return configuration
}

func (u *darwinCaptureUnit) setBaseUniforms(value api.SimulationUniforms) {
	u.mu.Lock()
	u.applyUniforms(value)
	u.mu.Unlock()
}

func (u *darwinCaptureUnit) applyUniforms(value api.SimulationUniforms) {
	u.metalUniforms.MatrixRow0 = [4]float32{value.MatrixRows[0], value.MatrixRows[1], value.MatrixRows[2], 0}
	u.metalUniforms.MatrixRow1 = [4]float32{value.MatrixRows[4], value.MatrixRows[5], value.MatrixRows[6], 0}
	u.metalUniforms.MatrixRow2 = [4]float32{value.MatrixRows[8], value.MatrixRows[9], value.MatrixRows[10], 0}
	u.metalUniforms.ColorMode = value.ColorMode
	u.metalUniforms.FieldMode = value.FieldMode
	u.metalUniforms.Strength = value.Strength
	u.metalUniforms.BlurRadius = value.BlurRadius
	u.metalUniforms.ContrastReduction = value.ContrastReduction
	u.metalUniforms.BrightnessReduction = value.BrightnessReduction
	u.metalUniforms.SaturationReduction = value.SaturationReduction
	u.metalUniforms.Glare = value.Glare
	u.metalUniforms.Cataract = value.Cataract
	u.metalUniforms.FieldSize = value.FieldSize
	u.metalUniforms.FieldOpacity = value.FieldOpacity
	u.metalUniforms.FieldFeather = value.FieldFeather
	u.metalUniforms.FieldCenterX = value.FieldCenterX
	u.metalUniforms.FieldCenterY = value.FieldCenterY
	u.metalUniforms.SourceWidth = float32(maxFloat64(1, u.region.PhysicalBounds.Width))
	u.metalUniforms.SourceHeight = float32(maxFloat64(1, u.region.PhysicalBounds.Height))
	globalWidth := maxFloat64(1, u.globalBounds.Width)
	globalHeight := maxFloat64(1, u.globalBounds.Height)
	u.metalUniforms.GlobalOffsetX = float32((u.region.LogicalBounds.X - u.globalBounds.X) / globalWidth)
	u.metalUniforms.GlobalOffsetY = float32((u.region.LogicalBounds.Y - u.globalBounds.Y) / globalHeight)
	u.metalUniforms.GlobalScaleX = float32(u.region.LogicalBounds.Width / globalWidth)
	u.metalUniforms.GlobalScaleY = float32(u.region.LogicalBounds.Height / globalHeight)
	u.metalUniforms.GlobalAspect = float32(globalWidth / globalHeight)
	u.metalUniforms.SourceOffsetX = 0
	u.metalUniforms.SourceOffsetY = 0
	u.metalUniforms.SourceScaleX = 1
	u.metalUniforms.SourceScaleY = 1
}

func (u *darwinCaptureUnit) render(sampleBuffer coremedia.CMSampleBufferRef, outputType screencapturekit.SCStreamOutputType) {
	if outputType != screencapturekit.SCStreamOutputTypeScreen || !coremedia.CMSampleBufferIsValid(sampleBuffer) {
		return
	}
	arrival := time.Now()
	u.mu.Lock()
	u.captureFrames++
	textureCache := u.textureCache
	layer := u.layer
	commandQueue := u.commandQueue
	pipeline := u.pipeline
	sampler := u.sampler
	uniforms := u.metalUniforms
	u.mu.Unlock()

	imageBuffer := coremedia.CMSampleBufferGetImageBuffer(sampleBuffer)
	if imageBuffer == 0 {
		u.recordDroppedFrame()
		return
	}
	pixelBuffer := corevideo.CVPixelBufferRef(imageBuffer)
	width := corevideo.CVPixelBufferGetWidth(pixelBuffer)
	height := corevideo.CVPixelBufferGetHeight(pixelBuffer)
	var textureReference corevideo.CVMetalTextureRef
	result := corevideo.CVMetalTextureCacheCreateTextureFromImage(
		0,
		textureCache,
		imageBuffer,
		0,
		metal.MTLPixelFormatBGRA8Unorm,
		width,
		height,
		0,
		&textureReference,
	)
	if result != 0 || textureReference == 0 {
		u.recordDroppedFrame()
		return
	}
	defer corefoundation.CFRelease(darwinCFType(uintptr(textureReference)))

	sourceTexture := corevideo.CVMetalTextureGetTexture(textureReference)
	drawable := layer.NextDrawable()
	if sourceTexture.GetID() == 0 || drawable == nil || drawable.GetID() == 0 {
		u.recordDroppedFrame()
		return
	}
	commandBuffer := commandQueue.CommandBuffer()
	if commandBuffer == nil || commandBuffer.GetID() == 0 {
		u.recordDroppedFrame()
		return
	}
	pass := metal.NewMTLRenderPassDescriptor()
	defer pass.Release()
	attachment := pass.ColorAttachments().ObjectAtIndexedSubscript(0)
	attachment.SetTexture(drawable.Texture())
	attachment.SetLoadAction(metal.MTLLoadActionDontCare)
	attachment.SetStoreAction(metal.MTLStoreActionStore)
	encoder := commandBuffer.RenderCommandEncoderWithDescriptor(pass)
	if encoder == nil || encoder.GetID() == 0 {
		u.recordDroppedFrame()
		return
	}
	encoder.SetRenderPipelineState(pipeline)
	encoder.SetFragmentTextureAtIndex(sourceTexture, 0)
	encoder.SetFragmentSamplerStateAtIndex(sampler, 0)
	uniformBytes := unsafe.Slice((*byte)(unsafe.Pointer(&uniforms)), int(unsafe.Sizeof(uniforms)))
	encoder.SetFragmentBytesLengthAtIndex(uniformBytes, 0)
	encoder.DrawPrimitivesVertexStartVertexCount(metal.MTLPrimitiveTypeTriangle, 0, 3)
	encoder.EndEncoding()
	commandBuffer.PresentDrawable(drawable)
	commandBuffer.AddCompletedHandler(func(completed metal.MTLCommandBuffer) {
		u.mu.Lock()
		if completed.Status() == metal.MTLCommandBufferStatusError {
			u.droppedFrames++
		} else {
			u.presentedFrames++
			u.latencyTotalMS += float64(time.Since(arrival).Microseconds()) / 1000
		}
		u.mu.Unlock()
	})
	commandBuffer.Commit()
}

func (u *darwinCaptureUnit) recordDroppedFrame() {
	u.mu.Lock()
	u.droppedFrames++
	u.mu.Unlock()
}

func (u *darwinCaptureUnit) metricsSnapshot() darwinMetrics {
	u.mu.RLock()
	defer u.mu.RUnlock()
	if u.metricsStart.IsZero() {
		return darwinMetrics{}
	}
	elapsed := maxFloat64(time.Since(u.metricsStart).Seconds(), 0.001)
	metrics := darwinMetrics{
		captureFPS:      float64(u.captureFrames) / elapsed,
		presentationFPS: float64(u.presentedFrames) / elapsed,
		droppedFrames:   u.droppedFrames,
	}
	if u.presentedFrames > 0 {
		metrics.latencyMS = u.latencyTotalMS / float64(u.presentedFrames)
	}
	return metrics
}

func darwinWindowRect(bounds api.Bounds) corefoundation.CGRect {
	screens := appkit.GetNSScreenClass().Screens()
	primaryHeight := float64(0)
	if len(screens) > 0 {
		primaryHeight = screens[0].Frame().Size.Height
	}
	return corefoundation.CGRect{
		Origin: corefoundation.CGPoint{X: bounds.X, Y: primaryHeight - bounds.Y - bounds.Height},
		Size:   corefoundation.CGSize{Width: bounds.Width, Height: bounds.Height},
	}
}

func maxFloat64(left float64, right float64) float64 {
	if left > right {
		return left
	}
	return right
}

func darwinCFType(reference uintptr) corefoundation.CFTypeRef {
	return *(*unsafe.Pointer)(unsafe.Pointer(&reference))
}
