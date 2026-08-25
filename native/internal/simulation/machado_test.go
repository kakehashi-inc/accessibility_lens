package simulation

import "testing"

func TestPublishedDeutanMatrix(t *testing.T) {
	matrix := Machado("deutan", 0.5)
	want := Matrix{0.547494, 0.607765, -0.155259, 0.181692, 0.781742, 0.036566, -0.010410, 0.027275, 0.983136}
	for index := range matrix {
		if matrix[index] != want[index] {
			t.Fatalf("matrix[%d]=%f, want %f", index, matrix[index], want[index])
		}
	}
}

func TestAdjacentInterpolation(t *testing.T) {
	matrix := Machado("deutan", 0.531)
	want := float32(0.547494*0.69 + 0.498864*0.31)
	if difference := matrix[0] - want; difference < -0.000001 || difference > 0.000001 {
		t.Fatalf("matrix[0]=%f, want %f", matrix[0], want)
	}
}

func TestCompleteTypesForceFullSeverity(t *testing.T) {
	matrix, mode := Uniforms("protanopia", 0.1)
	if mode != 0 || matrix[0] != 0.152286 {
		t.Fatalf("protanopia should use full published matrix: mode=%d matrix=%v", mode, matrix)
	}
}

func TestEffectiveStrengthForEverySimulation(t *testing.T) {
	tests := map[string]float32{
		"none":                   0,
		"protanomaly":            0.37,
		"protanopia":             1,
		"deuteranomaly":          0.37,
		"deuteranopia":           1,
		"tritanomaly":            0.37,
		"tritanopia":             1,
		"achromatopsia":          1,
		"rod-monochromacy":       1,
		"cone-monochromacy":      1,
		"blue-cone-monochromacy": 1,
	}
	for simulationID, want := range tests {
		if got := EffectiveStrength(simulationID, 0.37); got != want {
			t.Errorf("EffectiveStrength(%q, 0.37) = %f, want %f", simulationID, got, want)
		}
	}
}
