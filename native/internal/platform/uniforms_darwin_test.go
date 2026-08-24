//go:build darwin

package platform

import (
	"testing"
	"unsafe"
)

func TestDarwinMetalUniformLayoutMatchesShader(t *testing.T) {
	var uniforms darwinMetalUniforms
	if size := unsafe.Sizeof(uniforms); size != 176 {
		t.Fatalf("darwinMetalUniforms size = %d, want 176", size)
	}
	if offset := unsafe.Offsetof(uniforms.Padding); offset != 144 {
		t.Fatalf("Padding offset = %d, want 144", offset)
	}
	if offset := unsafe.Offsetof(uniforms.SourceOffsetX); offset != 160 {
		t.Fatalf("SourceOffsetX offset = %d, want 160", offset)
	}
}
