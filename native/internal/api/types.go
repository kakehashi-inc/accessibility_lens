package api

import "encoding/json"

const ProtocolVersion = 1
const NativeVersion = "0.1.0"

type Command struct {
	ProtocolVersion int             `json:"protocolVersion"`
	RequestID       uint64          `json:"requestId"`
	Method          string          `json:"method"`
	Params          json.RawMessage `json:"params,omitempty"`
}

type Failure struct {
	Code      string `json:"code"`
	Operation string `json:"operation"`
	Retryable bool   `json:"retryable"`
	Detail    string `json:"detail,omitempty"`
}

type Response struct {
	ProtocolVersion int      `json:"protocolVersion"`
	RequestID       uint64   `json:"requestId"`
	OK              bool     `json:"ok"`
	Result          any      `json:"result,omitempty"`
	Error           *Failure `json:"error,omitempty"`
}

type Event struct {
	ProtocolVersion int    `json:"protocolVersion"`
	Event           string `json:"event"`
	Payload         any    `json:"payload"`
}

type Bounds struct {
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Width  float64 `json:"width"`
	Height float64 `json:"height"`
}

type Display struct {
	ID          string  `json:"id"`
	Bounds      Bounds  `json:"bounds"`
	WorkArea    Bounds  `json:"workArea"`
	ScaleFactor float64 `json:"scaleFactor"`
	Rotation    int     `json:"rotation"`
	Internal    bool    `json:"internal"`
}

type DisplayRegion struct {
	DisplayID            string  `json:"displayId"`
	ScaleFactor          float64 `json:"scaleFactor"`
	LogicalBounds        Bounds  `json:"logicalBounds"`
	PhysicalBounds       Bounds  `json:"physicalBounds"`
	PhysicalScreenBounds Bounds  `json:"physicalScreenBounds"`
	OutputBounds         Bounds  `json:"outputBounds"`
}

type Region struct {
	LogicalBounds Bounds          `json:"logicalBounds"`
	Regions       []DisplayRegion `json:"regions"`
}

type InitializeParams struct {
	ElectronVersion        string          `json:"electronVersion"`
	AppVersion             string          `json:"appVersion"`
	Platform               string          `json:"platform"`
	Architecture           string          `json:"architecture"`
	ElectronPID            int             `json:"electronPid"`
	SimulationWindowHandle string          `json:"simulationWindowHandle"`
	Settings               json.RawMessage `json:"settings"`
}

type VisualField struct {
	Mode    string  `json:"mode"`
	Size    float32 `json:"size"`
	Opacity float32 `json:"opacity"`
	Feather float32 `json:"feather"`
	CenterX float32 `json:"centerX"`
	CenterY float32 `json:"centerY"`
}

type VisualParameters struct {
	BlurRadius          float32     `json:"blurRadius"`
	ContrastReduction   float32     `json:"contrastReduction"`
	BrightnessReduction float32     `json:"brightnessReduction"`
	SaturationReduction float32     `json:"saturationReduction"`
	Glare               float32     `json:"glare"`
	Cataract            float32     `json:"cataract"`
	VisualField         VisualField `json:"visualField"`
}

type SimulationUniforms struct {
	MatrixRows          [12]float32
	ColorMode           int32
	FieldMode           int32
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
}

type Status struct {
	State             string  `json:"state"`
	Version           string  `json:"version,omitempty"`
	CaptureAPI        string  `json:"captureApi,omitempty"`
	GPUAPI            string  `json:"gpuApi,omitempty"`
	PermissionGranted *bool   `json:"permissionGranted,omitempty"`
	ErrorCode         string  `json:"errorCode,omitempty"`
	CaptureFPS        float64 `json:"captureFps,omitempty"`
	PresentationFPS   float64 `json:"presentationFps,omitempty"`
	LatencyMS         float64 `json:"latencyMs,omitempty"`
	DroppedFrames     uint64  `json:"droppedFrames,omitempty"`
}

type Capabilities struct {
	ProtocolVersion int      `json:"protocolVersion"`
	NativeVersion   string   `json:"nativeVersion"`
	OS              string   `json:"os"`
	Architecture    string   `json:"architecture"`
	CaptureAPI      string   `json:"captureApi"`
	GPUAPI          string   `json:"gpuApi"`
	SelfExclusion   bool     `json:"selfExclusion"`
	CrossDisplay    bool     `json:"crossDisplayComposition"`
	ColorModels     []string `json:"colorModels"`
	VisualEffects   []string `json:"visualEffects"`
	MaximumFPS      int      `json:"maximumFps"`
}
