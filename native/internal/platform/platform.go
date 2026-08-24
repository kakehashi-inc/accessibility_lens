package platform

import "github.com/kakehashi-inc/accessibility_lens/native/internal/api"

type Error struct {
	Code      string
	Operation string
	Retryable bool
	Detail    string
}

func (e *Error) Error() string {
	return e.Code + ": " + e.Detail
}

type Adapter interface {
	Initialize(api.InitializeParams) (api.Capabilities, bool, *Error)
	Start() *Error
	Stop() *Error
	Suspend() *Error
	Resume() *Error
	SetDisplay(api.Display) *Error
	SetRegion(api.Region) *Error
	SetUniforms(api.SimulationUniforms) *Error
	Status() api.Status
	Shutdown() *Error
}
