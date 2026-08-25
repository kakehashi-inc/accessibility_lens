//go:build windows

package platform

import (
	"testing"

	uiwindows "github.com/deploymenttheory/go-bindings-win32/bindings/win32/ui/windowsandmessaging"
)

func TestPresentationWindowUsesCrossProcessMousePassthrough(t *testing.T) {
	required := []uiwindows.WINDOW_EX_STYLE{
		uiwindows.WS_EX_LAYERED,
		uiwindows.WS_EX_TRANSPARENT,
		uiwindows.WS_EX_NOACTIVATE,
	}
	for _, style := range required {
		if windowsPresentationExStyle&style == 0 {
			t.Fatalf("presentation window style %v is missing", style)
		}
	}
}
