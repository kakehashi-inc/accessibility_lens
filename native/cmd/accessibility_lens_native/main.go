package main

import (
	"os"
	"runtime"

	"github.com/kakehashi-inc/accessibility_lens/native/internal/engine"
	"github.com/kakehashi-inc/accessibility_lens/native/internal/platform"
	"github.com/kakehashi-inc/accessibility_lens/native/internal/server"
)

func main() {
	runtime.LockOSThread()
	done := make(chan struct{})
	service := server.New(engine.New(platform.NewAdapter()), os.Stdin, os.Stdout)
	go func() {
		defer close(done)
		service.Run()
	}()
	platform.RunMainLoop(done)
}
