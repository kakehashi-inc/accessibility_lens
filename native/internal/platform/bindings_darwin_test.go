//go:build darwin

package platform

import (
	"testing"

	"github.com/tmc/apple/metal"
	"github.com/tmc/apple/screencapturekit"
)

func TestDarwinGoBindingsExposeCaptureAndGPU(t *testing.T) {
	if screencapturekit.GetSCShareableContentClass().Class() == 0 {
		t.Fatal("ScreenCaptureKit SCShareableContent class is unavailable")
	}

	device := metal.MTLCreateSystemDefaultDevice()
	if device.ID == 0 {
		t.Skip("Metal system-default device is unavailable in this test environment")
	}
}
